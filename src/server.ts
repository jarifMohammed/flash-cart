import { connectDB } from "./config/db";
import { redis } from "./config/redis";
import { ENV } from "./config/env";
import app from "./app";

const startServer = async () => {
  try {
    await connectDB();
    await redis.ping();

    app.listen(ENV.PORT, () =>
      console.log(`FlashCart API running on port ${ENV.PORT}`)
    );
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
