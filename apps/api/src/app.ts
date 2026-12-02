
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";
import apiRoutes from "./routes/index.js";
import { AppError } from "./utils/AppError.js";
import { errorHandler } from "./middlewares/error.middleware.js";

const app = express();

// Security middleware
app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// Request parsers
app.use(express.json({ limit: "100kb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "100kb",
  })
);

app.use(cookieParser());

// Request logger
if (env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// Root route
app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Welcome to Pickwell API",
  });
});

// API routes
app.use("/api/v1", apiRoutes);

// 404 handler
app.use((_req, _res, next) => {
  next(new AppError(404, "Route not found"));
});

// Global error handler
app.use(errorHandler);

export default app;
