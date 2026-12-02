
import { Router } from "express";

import healthRoutes from "./health.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";

const router = Router();

// System routes
router.use("/health", healthRoutes);

// Authentication routes
router.use("/auth", authRoutes);

export default router;
