import express, { NextFunction, Request, Response } from "express";
import cors from "cors";

import authRouter from "./routes/auth.routes";
import productRouter from "./routes/product.routes";
import orderRouter from "./routes/order.routes";
import saleRouter from "./routes/sale.routes";

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (_, res) => {
  res.status(200).json({ status: "OK", service: "FlashCart API" });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/sales", saleRouter);

app.use(
  (err: ErrorCallback, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({ message: "Internal Server Error" });
  }
);

export default app;
