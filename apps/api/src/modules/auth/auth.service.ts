

import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { Prisma } from "../../generated/prisma/client.js";

import {
  hashPassword,
  comparePassword,
} from "../../utils/password.js";

import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpiry,
} from "../../utils/token.js";

import type {
  RegisterInput,
  LoginInput,
  SessionMetadata,
} from "./auth.types.js";


export async function registerUser(data: RegisterInput) {
  const { name, email, password } = data;

  // Check whether email already exists
  const existingUser = await prisma.user.findUnique({
    where: {
      email,
    },
    select: {
      id: true,
    },
  });

  if (existingUser) {
    throw new AppError(
      409,
      "An account with this email already exists"
    );
  }

  // Hash password before storing
  const passwordHash = await hashPassword(password);

  try {
    // Create the customer account
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "CUSTOMER",
      },

      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isVerified: true,
        isActive: true,
        createdAt: true,
      },
    });

    return user;
  } catch (error) {
    // Handle concurrent duplicate registrations
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError(
        409,
        "An account with this email already exists"
      );
    }

    throw error;
  }
}

export async function loginUser(
  data: LoginInput,
  metadata: SessionMetadata
) {
  const { email, password } = data;

  // Find the user
  const user = await prisma.user.findUnique({
    where: { email },
  });

  // Verify credentials
  if (!user || !user.passwordHash) {
    throw new AppError(401, "Invalid email or password");
  }

  const isPasswordValid = await comparePassword(
    password,
    user.passwordHash
  );

  if (!isPasswordValid) {
    throw new AppError(401, "Invalid email or password");
  }

  // Check account status
  if (!user.isActive) {
    throw new AppError(403, "Your account is inactive");
  }

  // Generate refresh token
  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAt = getRefreshTokenExpiry();

  // Create session and update login history
  const session = await prisma.$transaction(
    async (tx) => {
      const newSession = await tx.session.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
          userAgent: metadata.userAgent,
          ipAddress: metadata.ipAddress,
        },
      });

      await tx.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: new Date(),
        },
      });

      return newSession;
    }
  );

  // Generate access token
  const accessToken = generateAccessToken({
    userId: user.id,
    sessionId: session.id,
    role: user.role,
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      isVerified: user.isVerified,
      isActive: user.isActive,
    },

    accessToken,
    refreshToken,
    expiresAt,
  };
}

export async function refreshUserSession(token: string) {
  // Hash the incoming refresh token
  const tokenHash = hashRefreshToken(token);

  // Find the existing session
  const session = await prisma.session.findUnique({
    where: {
      tokenHash,
    },
    include: {
      user: true,
    },
  });

  // Validate session
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date()
  ) {
    throw new AppError(
      401,
      "Invalid or expired session"
    );
  }

  // Check account status
  if (!session.user.isActive) {
    throw new AppError(
      403,
      "Your account is inactive"
    );
  }

  // Generate a new refresh token
  const refreshToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(refreshToken);

  // Preserve the original session expiration
  const expiresAt = session.expiresAt;

  // Atomically rotate the refresh token
  const updatedSession = await prisma.session.updateMany({
    where: {
      id: session.id,
      tokenHash,
      revokedAt: null,
      expiresAt: {
        gt: new Date(),
      },
      user: {
        isActive: true,
      },
    },
    data: {
      tokenHash: newTokenHash,
    },
  });

  // Reject concurrent or repeated refresh attempts
  if (updatedSession.count !== 1) {
    throw new AppError(
      401,
      "Session is no longer valid"
    );
  }

  // Generate a new access token
  const accessToken = generateAccessToken({
    userId: session.user.id,
    sessionId: session.id,
    role: session.user.role,
  });

  return {
    accessToken,
    refreshToken,
    expiresAt,
  };
}

// Logout current session
export async function logoutUser(token: string) {
  const tokenHash = hashRefreshToken(token);

  await prisma.session.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

// Logout from all devices
export async function logoutAllSessions(userId: string) {
  await prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

// Retrieve authenticated user
export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      avatar: true,
      role: true,
      isVerified: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
      sellerProfile: {
        select: {
          id: true,
          storeName: true,
          slug: true,
          status: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError(404, "User not found");
  }

  return user;
}

