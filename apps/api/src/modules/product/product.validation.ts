
import { z } from "zod";

const idSchema = z.string().uuid();

const imageUrl = z.string()
  .url()
  .max(2048)
  .refine(
    (url) => /^https?:\/\//i.test(url),
    "Only HTTP and HTTPS URLs are allowed"
  );

const priceSchema = z.number()
  .positive()
  .max(9999999999.99)
  .refine(
    (value) =>
      /^\d+(\.\d{1,2})?$/.test(String(value)),
    "Price can have at most two decimal places"
  );

const variantSchema = z.object({
  name: z.string().trim().min(1).max(150),
  sku: z.string().trim().min(2).max(100),
  barcode: z.string().trim().max(100).optional(),

  price: priceSchema,
  compareAtPrice: priceSchema.optional(),

  options: z.record(
    z.string(),
    z.string()
  ).default({}),

  image: imageUrl.optional(),

  weight: z.number()
    .positive()
    .max(9999999)
    .optional(),

  quantity: z.number()
    .int()
    .min(0)
    .max(1000000)
    .default(0),

  lowStockThreshold: z.number()
    .int()
    .min(0)
    .max(100000)
    .default(5),
}).strict().refine(
  (data) =>
    data.compareAtPrice === undefined ||
    data.compareAtPrice > data.price,
  {
    message: "Compare price must exceed selling price",
    path: ["compareAtPrice"],
  }
);

const imageSchema = z.object({
  url: imageUrl,
  alt: z.string().trim().max(250).optional(),
  sortOrder: z.number().int().min(0).default(0),
  isPrimary: z.boolean().default(false),
}).strict();

const attributeSchema = z.object({
  name: z.string().trim().min(1).max(100),
  value: z.string().trim().min(1).max(500),
}).strict();

const productFields = z.object({
  name: z.string().trim().min(3).max(200),
  slug: z.string().trim().min(3).max(220).optional(),

  categoryId: idSchema,
  brandId: idSchema.nullable().optional(),

  shortDescription: z.string()
    .trim()
    .max(500)
    .nullable()
    .optional(),

  description: z.string()
    .trim()
    .min(10)
    .max(30000),

  metaTitle: z.string()
    .trim()
    .max(150)
    .nullable()
    .optional(),

  metaDescription: z.string()
    .trim()
    .max(300)
    .nullable()
    .optional(),
}).strict();

export const createProductSchema = productFields.extend({
  variants: z.array(variantSchema).min(1).max(50),

  images: z.array(imageSchema).min(1).max(15),

  attributes: z.array(attributeSchema)
    .max(50)
    .default([]),
}).refine(
  (data) =>
    new Set(data.variants.map((v) => v.sku)).size ===
    data.variants.length,
  {
    message: "Duplicate SKUs are not allowed",
    path: ["variants"],
  }
).refine(
  (data) =>
    data.images.filter((image) => image.isPrimary)
      .length <= 1,
  {
    message: "Only one primary image is allowed",
    path: ["images"],
  }
).refine(
  (data) =>
    new Set(data.attributes.map((a) => a.name)).size ===
    data.attributes.length,
  {
    message: "Duplicate attributes are not allowed",
    path: ["attributes"],
  }
);

export const updateProductSchema = productFields
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const productStatusSchema = z.enum([
  "DRAFT",
  "PENDING",
  "ACTIVE",
  "REJECTED",
  "ARCHIVED",
]);

export const updateProductStatusSchema = z.object({
  status: z.enum([
    "ACTIVE",
    "REJECTED",
    "ARCHIVED",
  ]),

  rejectionReason: z.string()
    .trim()
    .min(3)
    .max(1000)
    .optional(),
}).strict().refine(
  (data) =>
    data.status !== "REJECTED" ||
    Boolean(data.rejectionReason),
  {
    message: "Rejection reason is required",
    path: ["rejectionReason"],
  }
);

const paginationFields = {
  page: z.coerce.number().int().min(1)
    .max(10000).default(1),

  limit: z.coerce.number().int().min(1)
    .max(100).default(20),
};

export const productQuerySchema = z.object({
  ...paginationFields,

  search: z.string().trim().min(1).max(200).optional(),

  category: z.string().trim().min(1).max(120).optional(),
  brand: z.string().trim().min(1).max(120).optional(),
  seller: z.string().trim().min(1).max(120).optional(),

  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),

  sort: z.enum([
    "newest",
    "oldest",
    "name_asc",
    "name_desc",
  ]).default("newest"),
}).strict().refine(
  (data) =>
    data.minPrice === undefined ||
    data.maxPrice === undefined ||
    data.minPrice <= data.maxPrice,
  "Minimum price cannot exceed maximum price"
);

export const managementQuerySchema = z.object({
  ...paginationFields,

  search: z.string().trim().max(200).optional(),
  status: productStatusSchema.optional(),
}).strict();

export const productIdSchema = idSchema;

export type CreateProductInput =
  z.infer<typeof createProductSchema>;

export type UpdateProductInput =
  z.infer<typeof updateProductSchema>;

export type UpdateProductStatusInput =
  z.infer<typeof updateProductStatusSchema>;

export type ProductQueryInput =
  z.infer<typeof productQuerySchema>;

export type ManagementQueryInput =
  z.infer<typeof managementQuerySchema>;
