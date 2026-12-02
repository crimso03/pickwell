
import type { Request, Response } from "express";
import { z } from "zod";
import * as brandService from "./brand.service.js";

const idSchema = z.string().uuid();

const slugSchema = z.string().min(1).max(120);

export async function getBrandsController(
  _req: Request,
  res: Response
) {
  const brands = await brandService.getBrands();

  res.status(200).json({
    success: true,
    data: { brands },
  });
}

export async function getBrandController(
  req: Request,
  res: Response
) {
  const slug = slugSchema.parse(req.params.slug);

  const brand = await brandService.getBrandBySlug(slug);

  res.status(200).json({
    success: true,
    data: { brand },
  });
}

export async function getAdminBrandsController(
  _req: Request,
  res: Response
) {
  const brands = await brandService.getAdminBrands();

  res.status(200).json({
    success: true,
    data: { brands },
  });
}

export async function createBrandController(
  req: Request,
  res: Response
) {
  const brand = await brandService.createBrand(req.body);

  res.status(201).json({
    success: true,
    message: "Brand created successfully",
    data: { brand },
  });
}

export async function updateBrandController(
  req: Request,
  res: Response
) {
  const id = idSchema.parse(req.params.id);

  const brand = await brandService.updateBrand(
    id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Brand updated successfully",
    data: { brand },
  });
}

export async function deleteBrandController(
  req: Request,
  res: Response
) {
  const id = idSchema.parse(req.params.id);

  await brandService.deleteBrand(id);

  res.status(200).json({
    success: true,
    message: "Brand deactivated successfully",
  });
}
