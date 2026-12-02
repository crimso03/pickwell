

import type { Request, Response } from "express";

import {
  registerUser,
  loginUser,
  refreshUserSession,
  logoutUser,
  logoutAllSessions,
  getCurrentUser,
} from "./auth.service.js";

import type {
  RegisterInput,
  LoginInput,
} from "./auth.types.js";

import {
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
  REFRESH_TOKEN_COOKIE,
} from "../../utils/cookie.js";

import { AppError } from "../../utils/AppError.js";
import { env } from "../../config/env.js";



// Register controller
export async function registerController(
  req: Request,
  res: Response
): Promise<void> {
  const data: RegisterInput = req.body;

  const user = await registerUser(data);

  res.status(201).json({
    success: true,
    message: "Account registered successfully",
    data: {
      user,
    },
  });
}

// Login controller
export async function loginController(
  req: Request,
  res: Response
): Promise<void> {
  const data: LoginInput = req.body;

  const result = await loginUser(data, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });

  setRefreshTokenCookie(
    res,
    result.refreshToken,
    result.expiresAt
  );

  res.setHeader("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    message: "Login successful",

    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
}

export async function refreshController(
  req: Request,
  res: Response
): Promise<void> {
  // Reject requests from untrusted browser origins
  const origin = req.get("origin");

  if (origin && origin !== env.CLIENT_URL) {
    throw new AppError(403, "Invalid request origin");
  }

  // Read refresh token from HttpOnly cookie
  const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];

  if (
    typeof refreshToken !== "string" ||
    !/^[a-f0-9]{96}$/.test(refreshToken)
  ) {
    throw new AppError(
      401,
      "Refresh token is missing or invalid"
    );
  }

  // Rotate the session token
  const result = await refreshUserSession(refreshToken);

  // Replace the existing cookie
  setRefreshTokenCookie(
    res,
    result.refreshToken,
    result.expiresAt
  );

  res.setHeader("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    message: "Token refreshed successfully",
    data: {
      accessToken: result.accessToken,
    },
  });
}


// Logout current session
export async function logoutController(
  req: Request,
  res: Response
): Promise<void> {
  const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];

  if (
    typeof refreshToken === "string" &&
    /^[a-f0-9]{96}$/.test(refreshToken)
  ) {
    await logoutUser(refreshToken);
  }

  clearRefreshTokenCookie(res);

  res.setHeader("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    message: "Logout successful",
  });
}

// Logout from all devices
export async function logoutAllController(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.auth) {
    throw new AppError(401, "Authentication required");
  }

  await logoutAllSessions(req.auth.userId);

  clearRefreshTokenCookie(res);

  res.setHeader("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    message: "Logged out from all devices",
  });
}

// Current authenticated user
export async function meController(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.auth) {
    throw new AppError(401, "Authentication required");
  }

  const user = await getCurrentUser(req.auth.userId);

  res.setHeader("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    message: "User retrieved successfully",
    data: {
      user,
    },
  });
}

