
import { z } from "zod";

const imageUrl = z.string()
  .url()
  .max(2048)
  .refine(
    (url) => /^https?:\/\//i.test(url),
    "Only HTTP and HTTPS URLs are allowed"
  );

const sellerFields = z.object({
  storeName: z.string().trim().min(3).max(100),
  description: z.string().trim().max(2000).optional(),
  logo: imageUrl.nullable().optional(),
  banner: imageUrl.nullable().optional(),

  businessEmail: z.string()
    .trim()
    .toLowerCase()
    .email()
    .max(254),

  businessPhone: z.string()
    .trim()
    .min(7)
    .max(20),
}).strict();

export const applySellerSchema = sellerFields;

export const updateSellerSchema = sellerFields
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const updateSellerStatusSchema = z.object({
  status: z.enum([
    "APPROVED",
    "REJECTED",
    "SUSPENDED",
  ]),
}).strict();

export const sellerQuerySchema = z.object({
  status: z.enum([
    "PENDING",
    "APPROVED",
    "REJECTED",
    "SUSPENDED",
  ]).optional(),

  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export const sellerIdSchema = z.string().uuid();

export type ApplySellerInput = z.infer<
  typeof applySellerSchema
>;

export type UpdateSellerInput = z.infer<
  typeof updateSellerSchema
>;

export type UpdateSellerStatusInput = z.infer<
  typeof updateSellerStatusSchema
>;

export type SellerQueryInput = z.infer<
  typeof sellerQuerySchema
>;
