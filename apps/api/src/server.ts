
import app from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";

async function startServer() {
  try {
    await prisma.$connect();

    console.log("PostgreSQL database connected");

    const server = app.listen(env.PORT, () => {
      console.log(
        `Pickwell API running on http://localhost:${env.PORT}`
      );
    });

    server.on("error", async (error) => {
      console.error("Server error:", error);
      await prisma.$disconnect();
      process.exit(1);
    });

    function shutdown() {
      console.log("Shutting down Pickwell API...");

      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    }

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    console.error("Failed to start Pickwell API:", error);

    await prisma.$disconnect();

    process.exit(1);
  }
}

startServer();
