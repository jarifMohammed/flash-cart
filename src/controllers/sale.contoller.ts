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

// reserve item
export const reserveStock = async (req: Request, res: Response) => {
  const key = `stock:${req.params.id}`;
  const stock = await redis.decr(key);

  if (stock < 0) {
    await redis.incr(key);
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
