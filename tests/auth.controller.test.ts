import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { asReq, asRes, createMockResponse, setTestEnv } from "./helpers";

setTestEnv();

import User from "../src/models/user.model";
import { ENV } from "../src/config/env";
import { register, login } from "../src/controllers/auth.controller";

describe("auth.controller", () => {
  const originalFindOne = User.findOne;
  const originalCreate = User.create;

  afterEach(() => {
    User.findOne = originalFindOne;
    User.create = originalCreate;
  });

  it("register rejects missing email or password", async () => {
    const req = asReq({ body: { email: "a@b.com" } });
    const res = createMockResponse();

    await register(req, asRes(res));

    assert.equal(res.statusCode, 400);
  });

  it("register returns 400 and does not call User.create when email already exists", async () => {
    let createCalled = false;
    User.findOne = (async () => ({ _id: "existing", email: "dup@example.com" })) as typeof User.findOne;
    User.create = (async () => {
      createCalled = true;
      return {};
    }) as unknown as typeof User.create;

    const req = asReq({ body: { email: "dup@example.com", password: "secret" } });
    const res = createMockResponse();

    await register(req, asRes(res));

    assert.equal(res.statusCode, 400);
    assert.equal(createCalled, false);
    assert.deepEqual(res.body, { status: false, message: "User already exist" });
  });

  it("register hashes password and omits password hash from response", async () => {
    let storedPassword = "";
    User.findOne = (async () => null) as typeof User.findOne;
    User.create = (async (doc: { email: string; password: string }) => {
      storedPassword = doc.password;
      return { _id: "u-123", email: doc.email, role: "user", password: doc.password };
    }) as unknown as typeof User.create;

    const req = asReq({ body: { email: "new@example.com", password: "strong-password" } });
    const res = createMockResponse();

    await register(req, asRes(res));

    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.body, { id: "u-123", email: "new@example.com", role: "user" });
    assert.notEqual(storedPassword, "strong-password");
    assert.equal(await bcrypt.compare("strong-password", storedPassword), true);
  });

  it("login returns 401 when user does not exist or password mismatches", async () => {
    User.findOne = (async () => null) as typeof User.findOne;
    const missingRes = createMockResponse();
    await login(asReq({ body: { email: "none@example.com", password: "pw" } }), asRes(missingRes));
    assert.equal(missingRes.statusCode, 401);

    const hashed = await bcrypt.hash("correct", 4);
    User.findOne = (async () => ({ _id: "u-1", role: "user", password: hashed })) as typeof User.findOne;
    const wrongRes = createMockResponse();
    await login(asReq({ body: { email: "u@example.com", password: "wrong" } }), asRes(wrongRes));
    assert.equal(wrongRes.statusCode, 401);
  });

  it("login returns a signed JWT containing user id, role, and exp claim", async () => {
    const hashed = await bcrypt.hash("correct", 4);
    User.findOne = (async () => ({ _id: "u-42", role: "admin", password: hashed })) as typeof User.findOne;

    const res = createMockResponse();
    await login(asReq({ body: { email: "admin@example.com", password: "correct" } }), asRes(res));

    assert.equal(res.statusCode, 200);
    const { token } = res.body as { token: string };
    const decoded = jwt.verify(token, ENV.JWT_SECRET) as {
      id: string;
      role: string;
      exp?: number;
      iat?: number;
    };
    assert.equal(decoded.id, "u-42");
    assert.equal(decoded.role, "admin");
    assert.ok(decoded.exp && decoded.iat && decoded.exp - decoded.iat === 3600);
  });
});
