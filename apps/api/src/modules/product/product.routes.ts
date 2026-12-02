
import { Router } from "express";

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
  createProductSchema,
  updateProductSchema,
  updateProductStatusSchema,
} from "./product.validation.js";

import {
  getProductsController,
  getProductController,
  createProductController,
  getSellerProductsController,
  getSellerProductController,
  updateProductController,
  submitProductController,
  archiveProductController,
  getAdminProductsController,
  getAdminProductController,
  updateProductStatusController,
} from "./product.controller.js";

export const productRouter = Router();
export const sellerProductRouter = Router();
export const adminProductRouter = Router();

// ==============================
// PUBLIC PRODUCT ROUTES
// ==============================

productRouter.get(
  "/",
  getProductsController
);

productRouter.get(
  "/:slug",
  getProductController
);

// ==============================
// SELLER PRODUCT ROUTES
// ==============================

sellerProductRouter.use(
  authenticate,
  requireApprovedSeller
);

sellerProductRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

sellerProductRouter.get(
  "/",
  getSellerProductsController
);

sellerProductRouter.get(
  "/:id",
  getSellerProductController
);

sellerProductRouter.post(
  "/",
  validateBody(createProductSchema),
  createProductController
);

sellerProductRouter.patch(
  "/:id",
  validateBody(updateProductSchema),
  updateProductController
);

sellerProductRouter.patch(
  "/:id/submit",
  submitProductController
);

sellerProductRouter.delete(
  "/:id",
  archiveProductController
);

// ==============================
// ADMIN PRODUCT ROUTES
// ==============================

adminProductRouter.use(
  authenticate,
  authorize("ADMIN")
);

adminProductRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

adminProductRouter.get(
  "/",
  getAdminProductsController
);

adminProductRouter.get(
  "/:id",
  getAdminProductController
);

adminProductRouter.patch(
  "/:id/status",
  validateBody(updateProductStatusSchema),
  updateProductStatusController
);
