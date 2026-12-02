
import type { z } from "zod";

import type {
  registerSchema,
  loginSchema,
} from "./auth.validation.js";

export type RegisterInput = z.infer<
  typeof registerSchema
>;

export type LoginInput = z.infer<
  typeof loginSchema
>;

export interface SessionMetadata {
  userAgent?: string;
  ipAddress?: string;
}
