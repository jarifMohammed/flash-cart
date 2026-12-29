import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { asReq, asRes, createMockResponse, setTestEnv } from "./helpers";

setTestEnv();

import Product from "../src/models/product.model";
import { redis } from "../src/config/redis";
import { startSale, getStock, reserveStock } from "../src/controllers/sale.contoller";

describe("sale.controller", () => {
  const originalFindById = Product.findById;
  const originalSet = redis.set;
  const originalGet = redis.get;
  const originalEval = redis.eval;

  afterEach(() => {
    Product.findById = originalFindById;
    redis.set = originalSet;
    redis.get = originalGet;
    redis.eval = originalEval;
  });

  it("startSale returns 404 when product is missing", async () => {
    Product.findById = (async () => null) as typeof Product.findById;
    const res = createMockResponse();
    await startSale(asReq({ params: { id: "p-missing" } }), asRes(res));
    assert.equal(res.statusCode, 404);
  });

  it("startSale seeds Redis stock from MongoDB product", async () => {
    let capturedKey = "";
    let capturedVal: unknown = undefined;
    Product.findById = (async () => ({ id: "p-1", totalStock: 25 })) as typeof Product.findById;
    redis.set = (async (k: string, v: unknown) => {
      capturedKey = k;
      capturedVal = v;
      return "OK";
    }) as unknown as typeof redis.set;

    const res = createMockResponse();
    await startSale(asReq({ params: { id: "p-1" } }), asRes(res));

    assert.equal(res.statusCode, 200);
    assert.equal(capturedKey, "stock:p-1");
    assert.equal(capturedVal, 25);
  });

  it("getStock returns numeric stock and defaults missing keys to 0", async () => {
    redis.get = (async () => null) as typeof redis.get;
    const emptyRes = createMockResponse();
    await getStock(asReq({ params: { id: "p-1" } }), asRes(emptyRes));
    assert.deepEqual(emptyRes.body, { stock: 0 });

    redis.get = (async () => "17") as typeof redis.get;
    const stockedRes = createMockResponse();
    await getStock(asReq({ params: { id: "p-1" } }), asRes(stockedRes));
    assert.deepEqual(stockedRes.body, { stock: 17 });
  });

  it("reserveStock atomically decrements stock, issues per-user TTL token, and handles duplicate/out-of-stock", async () => {
    let capturedArgs: unknown[] = [];
    redis.eval = (async (_script: string, numKeys: number, ...args: unknown[]) => {
      assert.equal(numKeys, 2);
      capturedArgs = args;
      return 1;
    }) as unknown as typeof redis.eval;

    const okRes = createMockResponse();
    await reserveStock(asReq({ params: { id: "p-9" }, user: { id: "u-5", role: "user" } }), asRes(okRes));
    assert.equal(okRes.statusCode, 200);
    assert.deepEqual(capturedArgs, ["stock:p-9", "reservation:p-9:u-5", 300]);
    assert.deepEqual(okRes.body, { message: "Stock reserved", expiresInSeconds: 300 });

    redis.eval = (async () => 2) as unknown as typeof redis.eval;
    const dupRes = createMockResponse();
    await reserveStock(asReq({ params: { id: "p-9" }, user: { id: "u-5", role: "user" } }), asRes(dupRes));
    assert.equal(dupRes.statusCode, 409);

    redis.eval = (async () => 0) as unknown as typeof redis.eval;
    const outRes = createMockResponse();
    await reserveStock(asReq({ params: { id: "p-9" }, user: { id: "u-5", role: "user" } }), asRes(outRes));
    assert.equal(outRes.statusCode, 400);
    assert.deepEqual(outRes.body, { message: "Out of stock" });
  });
});
