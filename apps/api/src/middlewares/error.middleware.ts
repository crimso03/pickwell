
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError.js";

export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  next
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  // Zod validation errors
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });

    return;
  }

  // Custom application errors
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });

    return;
  }

  // Invalid JSON request
  if (error?.type === "entity.parse.failed") {
    res.status(400).json({
      success: false,
      message: "Invalid JSON request body",
    });

    return;
  }

  // Request body too large
  if (error?.type === "entity.too.large") {
    res.status(413).json({
      success: false,
      message: "Request body too large",
    });

    return;
  }

  // Unexpected server errors
  console.error(
    "Unhandled error:",
    error?.name || "UnknownError"
  );

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};
