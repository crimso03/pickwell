
import { Router } from "express";

import {
  authenticate,
  authorize,
} from "../../middlewares/auth.middleware.js";

import { validateBody } from "../../middlewares/validate.middleware.js";

import {
  createCategorySchema,
  updateCategorySchema,
} from "./category.validation.js";

import {
  getCategoriesController,
  getCategoryController,
  getAdminCategoriesController,
  createCategoryController,
  updateCategoryController,
  deleteCategoryController,
} from "./category.controller.js";

export const categoryRouter = Router();
export const adminCategoryRouter = Router();

// Public endpoints
categoryRouter.get("/", getCategoriesController);
categoryRouter.get("/:slug", getCategoryController);

// Admin endpoints
adminCategoryRouter.use(
  authenticate,
  authorize("ADMIN")
);

adminCategoryRouter.get(
  "/",
  getAdminCategoriesController
);

adminCategoryRouter.post(
  "/",
  validateBody(createCategorySchema),
  createCategoryController
);

adminCategoryRouter.patch(
  "/:id",
  validateBody(updateCategorySchema),
  updateCategoryController
);

adminCategoryRouter.delete(
  "/:id",
  deleteCategoryController
);
