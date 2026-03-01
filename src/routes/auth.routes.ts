import { Router } from "express";
import { login, register } from "../controllers/auth.controller";

const router = Router();

router.route("/signup").post(register);

router.route("/login").post(login);

export default router;
