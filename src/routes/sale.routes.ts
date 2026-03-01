import { Router } from "express";
import {
  getStock,
  reserveStock,
  startSale,
} from "../controllers/sale.contoller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { isAdmin } from "../middlewares/admin.middleware";

const router = Router();

router.route("/start/:id").post(authMiddleware, isAdmin, startSale);

router.route("/stock/:id").get(getStock);

router.route("/reserve/:id").post(authMiddleware, reserveStock);

export default router;
