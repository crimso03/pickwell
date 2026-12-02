
import type { Request, Response } from "express";
import { z } from "zod";

import * as productService from "./product.service.js";
import { AppError } from "../../utils/AppError.js";

import {
  productIdSchema,
  productQuerySchema,
  managementQuerySchema,
} from "./product.validation.js";

function getSellerId(req: Request): string {
  if (!req.sellerId) {
    throw new AppError(403, "Seller access required");
  }

  return req.sellerId;
}

// ==============================
// PUBLIC CONTROLLERS
// ==============================

export async function getProductsController(
  req: Request,
  res: Response
) {
  const query = productQuerySchema.parse(req.query);

  const result =
    await productService.getProducts(query);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getProductController(
  req: Request,
  res: Response
) {
  const slug = z.string()
    .min(1)
    .max(220)
    .parse(req.params.slug);

  const product =
    await productService.getProductBySlug(slug);

  res.status(200).json({
    success: true,
    data: { product },
  });
}

// ==============================
// SELLER CONTROLLERS
// ==============================

export async function createProductController(
  req: Request,
  res: Response
) {
  const product = await productService.createProduct(
    getSellerId(req),
    req.body
  );

  res.status(201).json({
    success: true,
    message: "Product created successfully",
    data: { product },
  });
}

export async function getSellerProductsController(
  req: Request,
  res: Response
) {
  const query = managementQuerySchema.parse(req.query);

  const result =
    await productService.getSellerProducts(
      getSellerId(req),
      query
    );

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getSellerProductController(
  req: Request,
  res: Response
) {
  const id = productIdSchema.parse(req.params.id);

  const product =
    await productService.getSellerProduct(
      getSellerId(req),
      id
    );

  res.status(200).json({
    success: true,
    data: { product },
  });
}

export async function updateProductController(
  req: Request,
  res: Response
) {
  const id = productIdSchema.parse(req.params.id);

  const product = await productService.updateProduct(
    getSellerId(req),
    id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Product updated successfully",
    data: { product },
  });
}

export async function submitProductController(
  req: Request,
  res: Response
) {
  const id = productIdSchema.parse(req.params.id);

  const product = await productService.submitProduct(
    getSellerId(req),
    id
  );

  res.status(200).json({
    success: true,
    message: "Product submitted for approval",
    data: { product },
  });
}

export async function archiveProductController(
  req: Request,
  res: Response
) {
  const id = productIdSchema.parse(req.params.id);

  await productService.archiveProduct(
    getSellerId(req),
    id
  );

  res.status(200).json({
    success: true,
    message: "Product archived successfully",
  });
}

// ==============================
// ADMIN CONTROLLERS
// ==============================

export async function getAdminProductsController(
  req: Request,
  res: Response
) {
  const query = managementQuerySchema.parse(req.query);

  const result =
    await productService.getAdminProducts(query);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getAdminProductController(
  req: Request,
  res: Response
) {
  const id = productIdSchema.parse(req.params.id);

  const product =
    await productService.getAdminProduct(id);

  res.status(200).json({
    success: true,
    data: { product },
  });
}

export async function updateProductStatusController(
  req: Request,
  res: Response
) {
  const id = productIdSchema.parse(req.params.id);

  const product =
    await productService.updateProductStatus(
      id,
      req.body
    );

  res.status(200).json({
    success: true,
    message: "Product status updated",
    data: { product },
  });
}
