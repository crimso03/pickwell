
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";

import {
  hashPassword,
  comparePassword,
} from "../../utils/password.js";

import type { Prisma } from "../../generated/prisma/client.js";

import type {
  UpdateProfileInput,
  ChangePasswordInput,
  CreateAddressInput,
  UpdateAddressInput,
} from "./user.validation.js";

const profileSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  avatar: true,
  role: true,
  isVerified: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

// ==============================
// USER PROFILE
// ==============================

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: profileSelect,
  });

  if (!user) {
    throw new AppError(404, "User not found");
  }

  return user;
}

export async function updateProfile(
  userId: string,
  data: UpdateProfileInput
) {
  return prisma.user.update({
    where: { id: userId },
    data,
    select: profileSelect,
  });
}

// ==============================
// CHANGE PASSWORD
// ==============================

export async function changePassword(
  userId: string,
  data: ChangePasswordInput
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      passwordHash: true,
    },
  });

  if (!user?.passwordHash) {
    throw new AppError(400, "Password change unavailable");
  }

  const valid = await comparePassword(
    data.currentPassword,
    user.passwordHash
  );

  if (!valid) {
    throw new AppError(400, "Current password is incorrect");
  }

  const passwordHash = await hashPassword(data.newPassword);

  await prisma.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: {
        id: userId,
        passwordHash: user.passwordHash,
      },
      data: { passwordHash },
    });

    if (updated.count !== 1) {
      throw new AppError(409, "Password has already changed");
    }

    await tx.session.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  });
}

// ==============================
// ADDRESS MANAGEMENT
// ==============================

async function lockUser(
  tx: Prisma.TransactionClient,
  userId: string
) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM users
    WHERE id = ${userId}
    FOR UPDATE
  `;

  if (rows.length === 0) {
    throw new AppError(404, "User not found");
  }
}

// Get all addresses
export async function getAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId },
    orderBy: [
      { isDefault: "desc" },
      { createdAt: "desc" },
    ],
  });
}

// Create address
export async function createAddress(
  userId: string,
  data: CreateAddressInput
) {
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);

    const count = await tx.address.count({
      where: { userId },
    });

    if (count >= 10) {
      throw new AppError(400, "Maximum 10 addresses allowed");
    }

    const isDefault = count === 0 || data.isDefault;

    if (isDefault) {
      await tx.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    }

    return tx.address.create({
      data: {
        ...data,
        userId,
        isDefault,
      },
    });
  });
}

// Update address
export async function updateAddress(
  userId: string,
  addressId: string,
  data: UpdateAddressInput
) {
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);

    const address = await tx.address.findFirst({
      where: {
        id: addressId,
        userId,
      },
    });

    if (!address) {
      throw new AppError(404, "Address not found");
    }

    return tx.address.update({
      where: { id: address.id },
      data,
    });
  });
}

// Delete address
export async function deleteAddress(
  userId: string,
  addressId: string
) {
  await prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);

    const address = await tx.address.findFirst({
      where: {
        id: addressId,
        userId,
      },
    });

    if (!address) {
      throw new AppError(404, "Address not found");
    }

    await tx.address.delete({
      where: { id: addressId },
    });

    if (address.isDefault) {
      const replacement = await tx.address.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
      });

      if (replacement) {
        await tx.address.update({
          where: { id: replacement.id },
          data: { isDefault: true },
        });
      }
    }
  });
}

// Set default address
export async function setDefaultAddress(
  userId: string,
  addressId: string
) {
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);

    const address = await tx.address.findFirst({
      where: {
        id: addressId,
        userId,
      },
    });

    if (!address) {
      throw new AppError(404, "Address not found");
    }

    await tx.address.updateMany({
      where: { userId },
      data: { isDefault: false },
    });

    return tx.address.update({
      where: { id: addressId },
      data: { isDefault: true },
    });
  });
}
