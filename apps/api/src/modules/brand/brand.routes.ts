
import { Router } from "express";

import {
  authenticate,
  authorize,
} from "../../middlewares/auth.middleware.js";

import { validateBody } from "../../middlewares/validate.middleware.js";

import {
  createBrandSchema,
  updateBrandSchema,
} from "./brand.validation.js";

import {
  getBrandsController,
  getBrandController,
  getAdminBrandsController,
  createBrandController,
  updateBrandController,
  deleteBrandController,
} from "./brand.controller.js";

export const brandRouter = Router();
export const adminBrandRouter = Router();

// Public endpoints
brandRouter.get("/", getBrandsController);
brandRouter.get("/:slug", getBrandController);

// Admin endpoints
adminBrandRouter.use(
  authenticate,
  authorize("ADMIN")
);

adminBrandRouter.get(
  "/",
  getAdminBrandsController
);

adminBrandRouter.post(
  "/",
  validateBody(createBrandSchema),
  createBrandController
);

adminBrandRouter.patch(
  "/:id",
  validateBody(updateBrandSchema),
  updateBrandController
);

adminBrandRouter.delete(
  "/:id",
  deleteBrandController
);
