import { Router } from "express";
import type { Request } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireApprovedSeller } from "../../middlewares/seller.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { AppError } from "../../utils/AppError.js";
import { idSchema, inventoryQuerySchema, stockSchema } from "../product/product-assets.validation.js";
import { listInventory, updateStock } from "../product/product-assets.service.js";

export const inventoryRouter = Router();
inventoryRouter.use(authenticate, requireApprovedSeller);
inventoryRouter.use((_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
function seller(req: Request): string {
  if (!req.sellerId) throw new AppError(403, "Seller access required");
  return req.sellerId;
}
inventoryRouter.get("/", async (req, res) => {
  const {page, limit} = inventoryQuerySchema.parse(req.query);
  res.json({success: true, data: await listInventory(seller(req), page, limit)});
});
inventoryRouter.patch("/:variantId", validateBody(stockSchema), async (req, res) => {
  const inventory = await updateStock(seller(req), idSchema.parse(req.params.variantId), req.body);
  res.json({success: true, data: {inventory}});
});
