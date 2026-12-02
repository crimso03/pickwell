
import { Router } from "express";

import healthRoutes from "./health.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import userRoutes from "../modules/user/user.routes.js";

import {
  categoryRouter,
  adminCategoryRouter,
} from "../modules/category/category.routes.js";

import {
  brandRouter,
  adminBrandRouter,
} from "../modules/brand/brand.routes.js";

import {
  sellerRouter,
  adminSellerRouter,
} from "../modules/seller/seller.routes.js";

import {
  productRouter,
  sellerProductRouter,
  adminProductRouter,
} from "../modules/product/product.routes.js";
import { productAssetsRouter } from "../modules/product/product-assets.routes.js";
import { inventoryRouter } from "../modules/inventory/inventory.routes.js";

const router = Router();

// System
router.use("/health", healthRoutes);

// Authentication and users
router.use("/auth", authRoutes);
router.use("/users", userRoutes);

// Public catalog
router.use("/categories", categoryRouter);
router.use("/brands", brandRouter);
router.use("/products", productRouter);

// Seller marketplace
router.use("/sellers", sellerRouter);
router.use("/seller/products", sellerProductRouter);

// Admin management
router.use("/admin/categories", adminCategoryRouter);
router.use("/admin/brands", adminBrandRouter);
router.use("/admin/sellers", adminSellerRouter);
router.use("/admin/products", adminProductRouter);
router.use("/seller/products", productAssetsRouter);
router.use("/seller/inventory", inventoryRouter);
export default router;
