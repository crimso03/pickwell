
import type { Response, CookieOptions } from "express";
import { env } from "../config/env.js";

export const REFRESH_TOKEN_COOKIE =
  "pickwell_refresh_token";

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/v1/auth",
};

export function setRefreshTokenCookie(
  res: Response,
  token: string,
  expiresAt: Date
): void {
  res.cookie(REFRESH_TOKEN_COOKIE, token, {
    ...cookieOptions,
    expires: expiresAt,
  });
}

export function clearRefreshTokenCookie(
  res: Response
): void {
  res.clearCookie(
    REFRESH_TOKEN_COOKIE,
    cookieOptions
  );
}
