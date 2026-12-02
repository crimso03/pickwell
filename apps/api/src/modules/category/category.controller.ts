
import type { Request, Response } from "express";
import { z } from "zod";
import * as categoryService from "./category.service.js";

const idSchema = z.string().uuid();

const slugSchema = z.string().min(1).max(120);

export async function getCategoriesController(
  _req: Request,
  res: Response
) {
  const categories = await categoryService.getCategories();

  res.status(200).json({
    success: true,
    data: { categories },
  });
}

export async function getCategoryController(
  req: Request,
  res: Response
) {
  const slug = slugSchema.parse(req.params.slug);

  const category = await categoryService.getCategoryBySlug(slug);

  res.status(200).json({
    success: true,
    data: { category },
  });
}

export async function getAdminCategoriesController(
  _req: Request,
  res: Response
) {
  const categories =
    await categoryService.getAdminCategories();

  res.status(200).json({
    success: true,
    data: { categories },
  });
}

export async function createCategoryController(
  req: Request,
  res: Response
) {
  const category = await categoryService.createCategory(
    req.body
  );

  res.status(201).json({
    success: true,
    message: "Category created successfully",
    data: { category },
  });
}

export async function updateCategoryController(
  req: Request,
  res: Response
) {
  const id = idSchema.parse(req.params.id);

  const category = await categoryService.updateCategory(
    id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Category updated successfully",
    data: { category },
  });
}

export async function deleteCategoryController(
  req: Request,
  res: Response
) {
  const id = idSchema.parse(req.params.id);

  await categoryService.deleteCategory(id);

  res.status(200).json({
    success: true,
    message: "Category deactivated successfully",
  });
}
