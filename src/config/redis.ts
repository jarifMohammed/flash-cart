import Redis from "ioredis";
import { ENV } from "./env";

export const redis = new Redis(ENV.REDIS_URL, {
  lazyConnect: true,
});

redis.on("connect", () => console.log("Redis connected"));
redis.on("error", (err) => {
  if (process.env.NODE_ENV !== "test") {
    console.error("Redis error:", err.message);
  }
});
