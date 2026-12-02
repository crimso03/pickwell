
import type { RequestHandler } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";

declare global {
  namespace Express {
    interface Request {
      sellerId?: string;
    }
  }
}

export const requireApprovedSeller: RequestHandler =
  async (req, _res, next) => {
    if (!req.auth) {
      throw new AppError(401, "Authentication required");
    }

    if (req.auth.role !== "SELLER") {
      throw new AppError(403, "Seller access required");
    }

    const seller = await prisma.sellerProfile.findUnique({
      where: {
        userId: req.auth.userId,
      },
      select: {
        id: true,
        status: true,
        user: {
          select: {
            isActive: true,
          },
        },
      },
    });

    if (
      !seller ||
      seller.status !== "APPROVED" ||
      !seller.user.isActive
    ) {
      throw new AppError(
        403,
        "An approved seller account is required"
      );
    }

    req.sellerId = seller.id;

    next();
  };
