
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  authenticate,
  authorize,
} from "../../middlewares/auth.middleware.js";

import {
  requireApprovedSeller,
} from "../../middlewares/seller.middleware.js";

import {
  validateBody,
} from "../../middlewares/validate.middleware.js";

import {
  applySellerSchema,
  updateSellerSchema,
  updateSellerStatusSchema,
} from "./seller.validation.js";

import {
  applySellerController,
  getMySellerController,
  updateMySellerController,
  getPublicStoreController,
  getSellerDashboardController,
  getAdminSellersController,
  getAdminSellerController,
  updateSellerStatusController,
} from "./seller.controller.js";

export const sellerRouter = Router();
export const adminSellerRouter = Router();

const applicationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many seller applications",
  },
});

// ==============================
// PUBLIC ROUTES
// ==============================

sellerRouter.get(
  "/store/:slug",
  getPublicStoreController
);

// ==============================
// PRIVATE ROUTES
// ==============================

sellerRouter.use(authenticate);

sellerRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

sellerRouter.post(
  "/apply",
  authorize("CUSTOMER"),
  applicationLimiter,
  validateBody(applySellerSchema),
  applySellerController
);

sellerRouter.get(
  "/me",
  getMySellerController
);

sellerRouter.patch(
  "/me",
  validateBody(updateSellerSchema),
  updateMySellerController
);

sellerRouter.get(
  "/dashboard",
  requireApprovedSeller,
  getSellerDashboardController
);

// ==============================
// ADMIN ROUTES
// ==============================

adminSellerRouter.use(
  authenticate,
  authorize("ADMIN")
);

adminSellerRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

adminSellerRouter.get(
  "/",
  getAdminSellersController
);

adminSellerRouter.get(
  "/:id",
  getAdminSellerController
);

adminSellerRouter.patch(
  "/:id/status",
  validateBody(updateSellerStatusSchema),
  updateSellerStatusController
);
