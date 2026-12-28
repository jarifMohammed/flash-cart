import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { asReq, asRes, createMockResponse, setTestEnv } from "./helpers";

setTestEnv();

import { authMiddleware } from "../src/middlewares/auth.middleware";
import { isAdmin } from "../src/middlewares/admin.middleware";
import { ENV } from "../src/config/env";

describe("authMiddleware", () => {
  beforeEach(() => setTestEnv());

  it("returns 401 when authorization header is missing", () => {
    const req = asReq({ headers: {} });
    const res = createMockResponse();
    let nextCalled = false;

    authMiddleware(req, asRes(res), () => {
      nextCalled = true;
    });

    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { message: "Unauthorized" });
    assert.equal(nextCalled, false);
  });

  it("returns 401 when token is invalid", () => {
    const req = asReq({ headers: { authorization: "Bearer invalid.token.value" } });
    const res = createMockResponse();
    let nextCalled = false;

    authMiddleware(req, asRes(res), () => {
      nextCalled = true;
    });

    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { message: "Invalid token" });
    assert.equal(nextCalled, false);
  });

  it("attaches decoded user and calls next for a valid token", () => {
    const token = jwt.sign({ id: "u1", role: "admin" }, ENV.JWT_SECRET);
    const req = asReq({ headers: { authorization: `Bearer ${token}` } });
    const res = createMockResponse();
    let nextCalled = false;

    authMiddleware(req, asRes(res), () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.user?.id, "u1");
    assert.equal(req.user?.role, "admin");
  });
});

describe("isAdmin", () => {
  it("returns 403 when user is missing or not an admin", () => {
    const req = asReq({ user: { id: "u1", role: "user" } });
    const res = createMockResponse();
    let nextCalled = false;

    isAdmin(req, asRes(res), () => {
      nextCalled = true;
    });

    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.body, { message: "Admin access required" });
    assert.equal(nextCalled, false);
  });

  it("calls next when user role is admin", () => {
    const req = asReq({ user: { id: "u1", role: "admin" } });
    const res = createMockResponse();
    let nextCalled = false;

    isAdmin(req, asRes(res), () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
  });
});
