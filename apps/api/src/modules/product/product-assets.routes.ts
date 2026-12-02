import { Router } from "express";
import type { Request } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireApprovedSeller } from "../../middlewares/seller.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { AppError } from "../../utils/AppError.js";
import { idSchema, addVariantSchema, editVariantSchema, addImageSchema, attributesSchema } from "./product-assets.validation.js";
import * as service from "./product-assets.service.js";

export const productAssetsRouter = Router();
productAssetsRouter.use(authenticate, requireApprovedSeller);
productAssetsRouter.use((_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
function seller(req: Request): string {
  if (!req.sellerId) throw new AppError(403, "Seller access required");
  return req.sellerId;
}
productAssetsRouter.post("/:id/variants", validateBody(addVariantSchema), async (req, res) => {
  const variant = await service.addVariant(seller(req), idSchema.parse(req.params.id), req.body);
  res.status(201).json({success: true, data: {variant}});
});
productAssetsRouter.patch("/:id/variants/:variantId", validateBody(editVariantSchema), async (req, res) => {
  const variant = await service.editVariant(seller(req), idSchema.parse(req.params.id), idSchema.parse(req.params.variantId), req.body);
  res.json({success: true, data: {variant}});
});
productAssetsRouter.delete("/:id/variants/:variantId", async (req, res) => {
  await service.editVariant(seller(req), idSchema.parse(req.params.id), idSchema.parse(req.params.variantId), {isActive: false});
  res.json({success: true, message: "Variant deactivated"});
});
productAssetsRouter.post("/:id/images", validateBody(addImageSchema), async (req, res) => {
  const image = await service.addImage(seller(req), idSchema.parse(req.params.id), req.body);
  res.status(201).json({success: true, data: {image}});
});
productAssetsRouter.delete("/:id/images/:imageId", async (req, res) => {
  await service.removeImage(seller(req), idSchema.parse(req.params.id), idSchema.parse(req.params.imageId));
  res.json({success: true, message: "Image removed"});
});
productAssetsRouter.patch("/:id/images/:imageId/primary", async (req, res) => {
  const image = await service.primaryImage(seller(req), idSchema.parse(req.params.id), idSchema.parse(req.params.imageId));
  res.json({success: true, data: {image}});
});
productAssetsRouter.put("/:id/attributes", validateBody(attributesSchema), async (req, res) => {
  const attributes = await service.replaceAttributes(seller(req), idSchema.parse(req.params.id), req.body);
  res.json({success: true, data: {attributes}});
});
