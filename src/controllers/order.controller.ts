import { Request, Response } from "express";
import Order from "../models/order.model";
import { redis } from "../config/redis";

// create order
export const createOrder = async (req: Request, res: Response) => {
  const { productId } = req.body;

  const order = await Order.create({ userId: req.user!.id, productId });
  res
    .status(201)
    .json({ status: true, message: "Order created successfully", order });
};

// get all orders
export const getAllOrders = async (req: Request, res: Response) => {
  const orders = await Order.find({ userId: req.user!.id }).populate(
    "productId userId"
  );
  res.json(orders);
};

// cancel order
export const cancelOrder = async (req: Request, res: Response) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });

  await redis.incr(`stock:${order.productId}`);
  order.status = "CANCELLED";
  await order.save();

  res.json({ message: "Order cancelled" });
};
