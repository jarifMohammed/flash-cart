import { Request, Response } from "express";
import Order from "../models/order.model";
import { redis } from "../config/redis";

// Atomically verify and consume a user's reservation token in a single round-trip.
const CONSUME_RESERVATION_LUA = `
if redis.call("GET", KEYS[1]) then
  redis.call("DEL", KEYS[1])
  return 1
end
return 0
`;

// create order
export const createOrder = async (req: Request, res: Response) => {
  const { productId } = req.body;
  if (!productId) {
    return res.status(400).json({ message: "productId is required" });
  }

  const reservationKey = `reservation:${productId}:${req.user!.id}`;
  const consumed = Number(
    await redis.eval(CONSUME_RESERVATION_LUA, 1, reservationKey)
  );
  if (consumed !== 1) {
    return res
      .status(409)
      .json({ message: "No active stock reservation found for this product" });
  }

  try {
    const order = await Order.create({ userId: req.user!.id, productId });
    return res
      .status(201)
      .json({ status: true, message: "Order created successfully", order });
  } catch (err) {
    // Restore reservation if MongoDB persistence fails so the user doesn't lose held stock.
    await redis.set(reservationKey, "1", "EX", 300);
    throw err;
  }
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

  if (order.userId?.toString() !== req.user!.id) {
    return res.status(403).json({ message: "Forbidden" });
  }

  if (order.status === "CANCELLED") {
    return res.status(400).json({ message: "Order already cancelled" });
  }

  order.status = "CANCELLED";
  await order.save();
  await redis.incr(`stock:${order.productId}`);

  return res.json({ message: "Order cancelled" });
};
