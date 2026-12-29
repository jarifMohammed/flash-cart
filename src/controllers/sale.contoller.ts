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

export const RESERVATION_TTL_SECONDS = 300;

// Atomically checks stock, decrements it, and records a per-user reservation token
// so checkout can prove stock was actually held without crashing mid-flight.
const RESERVE_STOCK_LUA = `
if redis.call("EXISTS", KEYS[2]) == 1 then
  return 2
end
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
if current <= 0 then
  return 0
end
redis.call("DECR", KEYS[1])
redis.call("SET", KEYS[2], "1", "EX", ARGV[1])
return 1
`;

// reserve item
export const reserveStock = async (req: Request, res: Response) => {
  const productId = req.params.id;
  const userId = req.user!.id;
  const stockKey = `stock:${productId}`;
  const reservationKey = `reservation:${productId}:${userId}`;

  const result = Number(
    await redis.eval(
      RESERVE_STOCK_LUA,
      2,
      stockKey,
      reservationKey,
      RESERVATION_TTL_SECONDS
    )
  );

  if (result === 2) {
    return res
      .status(409)
      .json({ message: "Stock already reserved for this user" });
  }
  if (result !== 1) {
    return res.status(400).json({ message: "Out of stock" });
  }

  return res.json({
    message: "Stock reserved",
    expiresInSeconds: RESERVATION_TTL_SECONDS,
  });
};

// tarck view
export const trackView = async (productId: string) => {
  await redis.zincrby("trending", 1, productId);
};
