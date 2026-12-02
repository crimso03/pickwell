
import { z } from "zod";

export const createBrandSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  logo: z.string().url().nullable().optional(),
  website: z.string().url().nullable().optional(),
  isActive: z.boolean().optional(),
}).strict();

export const updateBrandSchema = createBrandSchema
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export type CreateBrandInput = z.infer<
  typeof createBrandSchema
>;

export type UpdateBrandInput = z.infer<
  typeof updateBrandSchema
>;
