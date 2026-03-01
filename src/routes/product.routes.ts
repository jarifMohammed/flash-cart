import { Router } from "express";
import {
  createProduct,
  getProduct,
  getProducts,
  trendingProducts,
} from "../controllers/product.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { isAdmin } from "../middlewares/admin.middleware";

const router = Router();

router.get("/trending", authMiddleware, isAdmin, trendingProducts);

router.route("/").get(getProducts).post(authMiddleware, isAdmin, createProduct);

router.route("/:id").get(getProduct);

export default router;
