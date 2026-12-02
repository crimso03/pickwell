
import type { RequestHandler } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import { verifyAccessToken } from "../utils/token.js";

type Role = "CUSTOMER" | "SELLER" | "ADMIN";

export interface AuthUser {
  userId: string;
  sessionId: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthUser;
    }
  }
}

export const authenticate: RequestHandler = async (
  req,
  _res,
  next
) => {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    throw new AppError(401, "Authentication required");
  }

  const token = authorization.slice(7);

  let payload;

  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new AppError(401, "Invalid or expired access token");
  }

  const session = await prisma.session.findFirst({
    where: {
      id: payload.sessionId,
      userId: payload.userId,
      revokedAt: null,
      expiresAt: {
        gt: new Date(),
      },
    },
    include: {
      user: true,
    },
  });

  if (!session) {
    throw new AppError(401, "Invalid or expired session");
  }

  if (!session.user.isActive) {
    throw new AppError(403, "Your account is inactive");
  }

  req.auth = {
    userId: session.user.id,
    sessionId: session.id,
    role: session.user.role,
  };

  next();
};

export const authorize = (
  ...allowedRoles: Role[]
): RequestHandler => {
  return (req, _res, next) => {
    if (!req.auth) {
      throw new AppError(401, "Authentication required");
    }

    if (!allowedRoles.includes(req.auth.role)) {
      throw new AppError(403, "Access denied");
    }

    next();
  };
};
