import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { setTestEnv } from "./helpers";

setTestEnv();

import app from "../src/app";

describe("HTTP contract", () => {
  let server: http.Server;
  let baseUrl = "";

  before(async () => {
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  });

  it("GET / returns service health payload", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { status: "OK", service: "FlashCart API" });
  });

  it("protects write endpoints with JWT authentication", async () => {
    for (const path of ["/api/v1/orders", "/api/v1/products", "/api/v1/sales/reserve/abc"]) {
      const res = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.equal(res.status, 401, `expected 401 for POST ${path}`);
    }
  });
});
