import { Request, Response } from "express";
import { redis } from "../config/redis";
import Product from "../models/product.model";

// get all products
export const getProducts = async (req: Request, res: Response) => {
  const cached = await redis.get("products");
  if (cached) return res.json(JSON.parse(cached));

  const products = await Product.find();
  await redis.setex("products", 60, JSON.stringify(products));
  res.json(products);
};

// get single product
export const getProduct = async (req: Request, res: Response) => {
  const key = `product:${req.params.id}`;
  const cached = await redis.get(key);
  if (cached) return res.json(JSON.parse(cached));

  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });

  await redis.setex(key, 60, JSON.stringify(product));
  return res.json(product);
};

// create product
export const createProduct = async (req: Request, res: Response) => {
  const { name, price, totalStock, description } = req.body;

  if (!name || !price || !totalStock) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  const product = await Product.create({
    name,
    price,
    totalStock,
    description,
  });

  await redis.del("products");

  res.status(201).json({
    message: "Product created successfully",
    product,
  });
};

// trending product
export const trendingProducts = async (req: Request, res: Response) => {
  const trending = await redis.zrevrange("trending", 0, 2, "WITHSCORES");
  res.json(trending);
};
