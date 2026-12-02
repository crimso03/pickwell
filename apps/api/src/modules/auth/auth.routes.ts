
import { Router } from "express";
import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";

import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";

import {
  validateBody,
} from "../../middlewares/validate.middleware.js";

import {
  authenticate,
} from "../../middlewares/auth.middleware.js";

import {
  registerSchema,
  loginSchema,
} from "./auth.validation.js";

import {
  registerController,
  loginController,
  refreshController,
  logoutController,
  logoutAllController,
  meController,
} from "./auth.controller.js";

const router = Router();

// Reject untrusted browser origins
const validateOrigin: RequestHandler = (
  req,
  _res,
  next
) => {
  const origin = req.get("origin");

  if (origin && origin !== env.CLIENT_URL) {
    throw new AppError(403, "Invalid request origin");
  }

  next();
};

// Registration rate limiter
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts",
  },
});

// Login rate limiter
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts",
  },
});

// Refresh rate limiter
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many refresh attempts",
  },
});

// Public routes
router.post(
  "/register",
  validateOrigin,
  registerLimiter,
  validateBody(registerSchema),
  registerController
);

router.post(
  "/login",
  validateOrigin,
  loginLimiter,
  validateBody(loginSchema),
  loginController
);

router.post(
  "/refresh",
  validateOrigin,
  refreshLimiter,
  refreshController
);

router.post(
  "/logout",
  validateOrigin,
  logoutController
);

// Protected routes
router.get(
  "/me",
  authenticate,
  meController
);

router.post(
  "/logout-all",
  validateOrigin,
  authenticate,
  logoutAllController
);

export default router;
