import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { asReq, asRes, createMockResponse, setTestEnv } from "./helpers";

setTestEnv();

import Product from "../src/models/product.model";
import { redis } from "../src/config/redis";
import { getProducts, getProduct, createProduct } from "../src/controllers/product.controller";

describe("product.controller", () => {
  const originalFind = Product.find;
  const originalFindById = Product.findById;
  const originalCreate = Product.create;
  const originalGet = redis.get;
  const originalSetex = redis.setex;
  const originalDel = redis.del;

  afterEach(() => {
    Product.find = originalFind;
    Product.findById = originalFindById;
    Product.create = originalCreate;
    redis.get = originalGet;
    redis.setex = originalSetex;
    redis.del = originalDel;
  });

  it("getProducts serves cached payload without querying MongoDB", async () => {
    let mongoCalled = false;
    redis.get = (async () => JSON.stringify([{ name: "Cached Drop" }])) as typeof redis.get;
    Product.find = (async () => {
      mongoCalled = true;
      return [];
    }) as unknown as typeof Product.find;

    const res = createMockResponse();
    await getProducts(asReq({}), asRes(res));

    assert.equal(mongoCalled, false);
    assert.deepEqual(res.body, [{ name: "Cached Drop" }]);
  });

  it("getProduct returns 404 without caching null on cache miss", async () => {
    let setexCalled = false;
    redis.get = (async () => null) as typeof redis.get;
    redis.setex = (async () => {
      setexCalled = true;
      return "OK";
    }) as unknown as typeof redis.setex;
    Product.findById = (async () => null) as typeof Product.findById;

    const res = createMockResponse();
    await getProduct(asReq({ params: { id: "missing-id" } }), asRes(res));

    assert.equal(res.statusCode, 404);
    assert.equal(setexCalled, false);
  });

  it("createProduct validates required fields and invalidates products cache", async () => {
    const badRes = createMockResponse();
    await createProduct(asReq({ body: { name: "Drop" } }), asRes(badRes));
    assert.equal(badRes.statusCode, 400);

    let deletedKey = "";
    Product.create = (async (doc: Record<string, unknown>) => ({ _id: "p1", ...doc })) as unknown as typeof Product.create;
    redis.del = (async (key: string) => {
      deletedKey = key;
      return 1;
    }) as unknown as typeof redis.del;

    const okRes = createMockResponse();
    await createProduct(
      asReq({ body: { name: "Sneaker", price: 199, totalStock: 50, description: "Limited" } }),
      asRes(okRes)
    );

    assert.equal(okRes.statusCode, 201);
    assert.equal(deletedKey, "products");
  });
});
