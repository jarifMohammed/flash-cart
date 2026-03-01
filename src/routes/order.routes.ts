import { Router } from "express";
import {
  cancelOrder,
  createOrder,
  getAllOrders,
} from "../controllers/order.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router
  .route("/")
  .post(authMiddleware, createOrder)
  .get(authMiddleware, getAllOrders);

router.route("/:id").delete(authMiddleware, cancelOrder);

export default router;
