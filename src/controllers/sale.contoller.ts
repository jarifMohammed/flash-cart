import { Request, Response } from "express";
import Product from "../models/product.model";
import { redis } from "../config/redis";

// start sale
export const startSale = async (req: Request, res: Response) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });

  await redis.set(`stock:${product.id}`, product.totalStock);
  return res.json({ message: "Flash sale started", product });
};

// get stock
export const getStock = async (req: Request, res: Response) => {
  const stock = await redis.get(`stock:${req.params.id}`);
  return res.json({ stock: Number(stock ?? 0) });
};

// Atomic check-and-decrement prevents negative stock and crash leaks between DECR/INCR.
const RESERVE_STOCK_LUA = `
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
if current <= 0 then
  return 0
end
redis.call("DECR", KEYS[1])
return 1
`;

// reserve item
export const reserveStock = async (req: Request, res: Response) => {
  const key = `stock:${req.params.id}`;
  const reserved = await redis.eval(RESERVE_STOCK_LUA, 1, key);

  if (Number(reserved) !== 1) {
    return res.status(400).json({ message: "Out of stock" });
  }

  return res.json({ message: "Stock reserved" });
};

// tarck view
export const trackView = async (productId: string) => {
  await redis.zincrby("trending", 1, productId);
};

// trending product
export const trending = async (_: Request, res: Response) => {
  const data = await redis.zrevrange("trending", 0, 2, "WITHSCORES");
  res.json(data);
};
