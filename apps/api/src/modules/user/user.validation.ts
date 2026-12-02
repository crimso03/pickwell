
import { z } from "zod";

// Update profile
export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).nullable().optional(),
  avatar: z.string().url().max(2048).nullable().optional(),
})
.strict()
.refine(
  (data) => Object.keys(data).length > 0,
  "At least one field is required"
);

// Password validation
const passwordSchema = z.string()
  .min(8)
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password cannot exceed 72 bytes"
  );

// Change password
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
  confirmPassword: z.string(),
})
.strict()
.refine(
  (data) => data.newPassword === data.confirmPassword,
  {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  }
)
.refine(
  (data) => data.currentPassword !== data.newPassword,
  {
    message: "New password must be different",
    path: ["newPassword"],
  }
);

// Shared address fields
const addressFields = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(20),
  street: z.string().trim().min(3).max(250),
  apartment: z.string().trim().max(100).nullable().optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100).nullable().optional(),
  postalCode: z.string().trim().max(20).nullable().optional(),
  country: z.string().trim().min(2).max(100),
}).strict();

// Create address
export const createAddressSchema = addressFields.extend({
  country: z.string().trim().min(2).max(100).default("Bangladesh"),
  isDefault: z.boolean().default(false),
});

// Update address
export const updateAddressSchema = addressFields
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const addressIdSchema = z.string().uuid();

// Types
export type UpdateProfileInput = z.infer<
  typeof updateProfileSchema
>;

export type ChangePasswordInput = z.infer<
  typeof changePasswordSchema
>;

export type CreateAddressInput = z.infer<
  typeof createAddressSchema
>;

export type UpdateAddressInput = z.infer<
  typeof updateAddressSchema
>;
