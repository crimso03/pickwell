
import type { Request, Response } from "express";
import { z } from "zod";

import * as sellerService from "./seller.service.js";

import { AppError } from "../../utils/AppError.js";

import {
  sellerIdSchema,
  sellerQuerySchema,
} from "./seller.validation.js";

function getUserId(req: Request): string {
  if (!req.auth) {
    throw new AppError(
      401,
      "Authentication required"
    );
  }

  return req.auth.userId;
}

// Apply to become a seller
export async function applySellerController(
  req: Request,
  res: Response
) {
  const seller = await sellerService.applySeller(
    getUserId(req),
    req.body
  );

  res.status(201).json({
    success: true,
    message: "Seller application submitted",
    data: { seller },
  });
}

// Get own seller profile
export async function getMySellerController(
  req: Request,
  res: Response
) {
  const seller =
    await sellerService.getMySellerProfile(
      getUserId(req)
    );

  res.status(200).json({
    success: true,
    data: { seller },
  });
}

// Update own store profile
export async function updateMySellerController(
  req: Request,
  res: Response
) {
  const seller =
    await sellerService.updateMySellerProfile(
      getUserId(req),
      req.body
    );

  res.status(200).json({
    success: true,
    message: "Store profile updated",
    data: { seller },
  });
}

// Public storefront
export async function getPublicStoreController(
  req: Request,
  res: Response
) {
  const slug = z.string()
    .min(1)
    .max(120)
    .parse(req.params.slug);

  const seller =
    await sellerService.getPublicStore(slug);

  res.status(200).json({
    success: true,
    data: { seller },
  });
}

// Seller dashboard
export async function getSellerDashboardController(
  req: Request,
  res: Response
) {
  if (!req.sellerId) {
    throw new AppError(
      403,
      "Seller access required"
    );
  }

  const dashboard =
    await sellerService.getSellerDashboard(
      req.sellerId
    );

  res.status(200).json({
    success: true,
    data: { dashboard },
  });
}

// Admin: list sellers
export async function getAdminSellersController(
  req: Request,
  res: Response
) {
  const query = sellerQuerySchema.parse(req.query);

  const result =
    await sellerService.getAdminSellers(query);

  res.status(200).json({
    success: true,
    data: result,
  });
}

// Admin: seller details
export async function getAdminSellerController(
  req: Request,
  res: Response
) {
  const id = sellerIdSchema.parse(req.params.id);

  const seller =
    await sellerService.getAdminSellerById(id);

  res.status(200).json({
    success: true,
    data: { seller },
  });
}

// Admin: update seller status
export async function updateSellerStatusController(
  req: Request,
  res: Response
) {
  const id = sellerIdSchema.parse(req.params.id);

  const seller =
    await sellerService.updateSellerStatus(
      id,
      req.body
    );

  res.status(200).json({
    success: true,
    message: "Seller status updated",
    data: { seller },
  });
}
