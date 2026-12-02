
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";

import {
  updateProfileSchema,
  changePasswordSchema,
  createAddressSchema,
  updateAddressSchema,
} from "./user.validation.js";

import {
  getProfileController,
  updateProfileController,
  changePasswordController,
  getAddressesController,
  createAddressController,
  updateAddressController,
  deleteAddressController,
  setDefaultAddressController,
} from "./user.controller.js";

const router = Router();

// Protect all user endpoints
router.use(authenticate);

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// Password change rate limiter
const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password change attempts",
  },
});

// ==============================
// PROFILE ROUTES
// ==============================

router.get(
  "/profile",
  getProfileController
);

router.patch(
  "/profile",
  validateBody(updateProfileSchema),
  updateProfileController
);

router.patch(
  "/change-password",
  passwordLimiter,
  validateBody(changePasswordSchema),
  changePasswordController
);

// ==============================
// ADDRESS ROUTES
// ==============================

router.get(
  "/addresses",
  getAddressesController
);

router.post(
  "/addresses",
  validateBody(createAddressSchema),
  createAddressController
);

router.patch(
  "/addresses/:id",
  validateBody(updateAddressSchema),
  updateAddressController
);

router.delete(
  "/addresses/:id",
  deleteAddressController
);

router.patch(
  "/addresses/:id/default",
  setDefaultAddressController
);

export default router;
