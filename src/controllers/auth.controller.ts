import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/user.model";
import { Request, Response } from "express";

// register user
export const register = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const hashed = await bcrypt.hash(password, 10);

  const userExist = await User.findOne({ email });
  if (userExist) {
    res.status(400).json({ status: false, message: "User already exist" });
  }

  const user = await User.create({ email: email, password: hashed });
  res.json(user);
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

  const token = jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET!
  );
  res.json({ token });
};
