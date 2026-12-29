import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Request, Response } from "express";
import User from "../models/user.model";
import { ENV } from "../config/env";

// register user
export const register = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res
      .status(400)
      .json({ status: false, message: "Email and password are required" });
  }

  const userExist = await User.findOne({ email });
  if (userExist) {
    return res
      .status(400)
      .json({ status: false, message: "User already exist" });
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = await User.create({ email, password: hashed });

  return res.status(201).json({
    id: user._id,
    email: user.email,
    role: user.role,
  });
};

// login user
export const login = async (req: Request, res: Response) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) return res.status(401).json({ msg: "Invalid" });

  const match = await bcrypt.compare(
    req.body.password,
    user.password as string
  );
  if (!match) return res.status(401).json({ msg: "Invalid" });

  const token = jwt.sign({ id: user._id, role: user.role }, ENV.JWT_SECRET, {
    expiresIn: "1h",
  });
  return res.json({ token });
};
