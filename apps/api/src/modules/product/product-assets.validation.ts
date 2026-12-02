import { z } from "zod";
const url = z.string().url().max(2048).refine(v => /^https?:\/\//i.test(v));
const price = z.number().positive().max(9999999999.99).refine(v => /^\d+(\.\d{1,2})?$/.test(String(v)));
const fields = z.object({
  name: z.string().trim().min(1).max(150), sku: z.string().trim().min(2).max(100),
  barcode: z.string().trim().max(100).nullable().optional(), price,
  compareAtPrice: price.nullable().optional(), options: z.record(z.string(), z.string()).optional(),
  image: url.nullable().optional(), weight: z.number().positive().max(9999999).nullable().optional(),
}).strict();
export const addVariantSchema = fields.extend({ quantity: z.number().int().min(0).max(1000000).default(0), lowStockThreshold: z.number().int().min(0).max(100000).default(5) });
export const editVariantSchema = fields.partial().extend({ isActive: z.boolean().optional() }).refine(v => Object.keys(v).length > 0);
export const addImageSchema = z.object({url, alt: z.string().trim().max(250).optional(), sortOrder: z.number().int().min(0).max(10000).default(0), isPrimary: z.boolean().default(false)}).strict();
export const attributesSchema = z.object({attributes: z.array(z.object({name: z.string().trim().min(1).max(100), value: z.string().trim().min(1).max(500)}).strict()).max(50)}).strict().refine(v => new Set(v.attributes.map(a => a.name)).size === v.attributes.length, "Duplicate attributes");
export const stockSchema = z.object({quantity: z.number().int().min(0).max(1000000).optional(), lowStockThreshold: z.number().int().min(0).max(100000).optional()}).strict().refine(v => Object.keys(v).length > 0);
export const inventoryQuerySchema = z.object({page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20)});
export const idSchema = z.string().uuid();
export type AddVariant = z.infer<typeof addVariantSchema>;
export type EditVariant = z.infer<typeof editVariantSchema>;
export type AddImage = z.infer<typeof addImageSchema>;
export type Attributes = z.infer<typeof attributesSchema>;
export type Stock = z.infer<typeof stockSchema>;
