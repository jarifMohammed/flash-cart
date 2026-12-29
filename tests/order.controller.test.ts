import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { asReq, asRes, createMockResponse, setTestEnv } from "./helpers";

setTestEnv();

import Order from "../src/models/order.model";
import { redis } from "../src/config/redis";
import { createOrder, cancelOrder } from "../src/controllers/order.controller";

describe("order.controller", () => {
  const originalCreate = Order.create;
  const originalFindById = Order.findById;
  const originalIncr = redis.incr;
  const originalEval = redis.eval;
  const originalSet = redis.set;

  afterEach(() => {
    Order.create = originalCreate;
    Order.findById = originalFindById;
    redis.incr = originalIncr;
    redis.eval = originalEval;
    redis.set = originalSet;
  });

  it("createOrder rejects missing productId and missing stock reservations", async () => {
    const missingRes = createMockResponse();
    await createOrder(asReq({ user: { id: "u-7", role: "user" }, body: {} }), asRes(missingRes));
    assert.equal(missingRes.statusCode, 400);

    let createCalled = false;
    redis.eval = (async () => 0) as unknown as typeof redis.eval;
    Order.create = (async () => {
      createCalled = true;
      return {};
    }) as unknown as typeof Order.create;

    const noResv = createMockResponse();
    await createOrder(asReq({ user: { id: "u-7", role: "user" }, body: { productId: "p-3" } }), asRes(noResv));
    assert.equal(noResv.statusCode, 409);
    assert.equal(createCalled, false);
  });

  it("createOrder atomically consumes reservation and binds order to authenticated user", async () => {
    let consumedKey = "";
    redis.eval = (async (_script: string, numKeys: number, key: string) => {
      assert.equal(numKeys, 1);
      consumedKey = key;
      return 1;
    }) as unknown as typeof redis.eval;

    let payload: Record<string, unknown> = {};
    Order.create = (async (doc: Record<string, unknown>) => {
      payload = doc;
      return { _id: "o-1", ...doc, status: "PLACED" };
    }) as unknown as typeof Order.create;

    const res = createMockResponse();
    await createOrder(asReq({ user: { id: "u-7", role: "user" }, body: { productId: "p-3" } }), asRes(res));

    assert.equal(res.statusCode, 201);
    assert.equal(consumedKey, "reservation:p-3:u-7");
    assert.deepEqual(payload, { userId: "u-7", productId: "p-3" });
  });

  it("createOrder restores reservation token when Order.create fails", async () => {
    let restoredKey = "";
    redis.eval = (async () => 1) as unknown as typeof redis.eval;
    redis.set = (async (key: string) => {
      restoredKey = key;
      return "OK";
    }) as unknown as typeof redis.set;
    Order.create = (async () => {
      throw new Error("mongo unavailable");
    }) as unknown as typeof Order.create;

    await assert.rejects(
      () => createOrder(asReq({ user: { id: "u-7", role: "user" }, body: { productId: "p-9" } }), asRes(createMockResponse())),
      /mongo unavailable/
    );
    assert.equal(restoredKey, "reservation:p-9:u-7");
  });

  it("cancelOrder rejects missing orders, non-owners, and double cancellations", async () => {
    let incrCalls = 0;
    redis.incr = (async () => {
      incrCalls++;
      return 1;
    }) as unknown as typeof redis.incr;

    Order.findById = (async () => null) as typeof Order.findById;
    const missingRes = createMockResponse();
    await cancelOrder(asReq({ params: { id: "missing" }, user: { id: "u-1", role: "user" } }), asRes(missingRes));
    assert.equal(missingRes.statusCode, 404);

    Order.findById = (async () => ({
      userId: "other-user",
      productId: "p-1",
      status: "PLACED",
      save: async () => {},
    })) as unknown as typeof Order.findById;
    const forbiddenRes = createMockResponse();
    await cancelOrder(asReq({ params: { id: "o-1" }, user: { id: "u-1", role: "user" } }), asRes(forbiddenRes));
    assert.equal(forbiddenRes.statusCode, 403);

    Order.findById = (async () => ({
      userId: "u-1",
      productId: "p-1",
      status: "CANCELLED",
      save: async () => {},
    })) as unknown as typeof Order.findById;
    const dupRes = createMockResponse();
    await cancelOrder(asReq({ params: { id: "o-1" }, user: { id: "u-1", role: "user" } }), asRes(dupRes));
    assert.equal(dupRes.statusCode, 400);
    assert.equal(incrCalls, 0);
  });

  it("cancelOrder persists status change before restoring Redis stock once", async () => {
    const events: string[] = [];
    Order.findById = (async () => ({
      userId: "u-1",
      productId: "p-55",
      status: "PLACED",
      save: async () => {
        events.push("save");
      },
    })) as unknown as typeof Order.findById;
    redis.incr = (async (key: string) => {
      assert.equal(key, "stock:p-55");
      events.push("incr");
      return 1;
    }) as unknown as typeof redis.incr;

    const res = createMockResponse();
    await cancelOrder(asReq({ params: { id: "o-2" }, user: { id: "u-1", role: "user" } }), asRes(res));

    assert.equal(res.statusCode, 200);
    assert.deepEqual(events, ["save", "incr"]);
  });
});
