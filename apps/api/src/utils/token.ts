
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import { env } from "../config/env.js";

type UserRole = "CUSTOMER" | "SELLER" | "ADMIN";

export interface AccessTokenPayload {
  userId: string;
  sessionId: string;
  role: UserRole;
}

// Generate JWT access token
export function generateAccessToken(
  payload: AccessTokenPayload
): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    issuer: "pickwell-api",
    audience: "pickwell-web",
  });
}

// Verify JWT access token
export function verifyAccessToken(
  token: string
): AccessTokenPayload {
  const payload = jwt.verify(
    token,
    env.JWT_ACCESS_SECRET,
    {
      algorithms: ["HS256"],
      issuer: "pickwell-api",
      audience: "pickwell-web",
    }
  );

  if (
    typeof payload === "string" ||
    typeof payload.userId !== "string" ||
    typeof payload.sessionId !== "string" ||
    !["CUSTOMER", "SELLER", "ADMIN"].includes(payload.role)
  ) {
    throw new Error("Invalid token payload");
  }

  return {
    userId: payload.userId,
    sessionId: payload.sessionId,
    role: payload.role,
  };
}

// Generate refresh token
export function generateRefreshToken(): string {
  return randomBytes(48).toString("hex");
}

// Hash refresh token before database storage
export function hashRefreshToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

// Calculate refresh token expiration
export function getRefreshTokenExpiry(): Date {
  return new Date(
    Date.now() +
      env.REFRESH_TOKEN_EXPIRES_DAYS *
      24 *
      60 *
      60 *
      1000
  );
}
