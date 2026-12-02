
import { prisma } from "../../lib/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { generateSlug } from "../../utils/slug.js";

import type {
  ApplySellerInput,
  UpdateSellerInput,
  UpdateSellerStatusInput,
  SellerQueryInput,
} from "./seller.validation.js";

// ==============================
// ERROR HANDLING
// ==============================

function handleWriteError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError
  ) {
    if (error.code === "P2002") {
      throw new AppError(
        409,
        "Store slug or seller profile already exists"
      );
    }

    if (error.code === "P2025") {
      throw new AppError(404, "Seller not found");
    }

    if (error.code === "P2034") {
      throw new AppError(
        409,
        "Concurrent update. Please retry"
      );
    }
  }

  throw error;
}

// ==============================
// SELLER APPLICATION
// ==============================

export async function applySeller(
  userId: string,
  data: ApplySellerInput
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: userId },
          include: {
            sellerProfile: true,
          },
        });

        if (!user || !user.isActive) {
          throw new AppError(403, "Account unavailable");
        }

        if (user.role !== "CUSTOMER") {
          throw new AppError(
            403,
            "Only customers can apply"
          );
        }

        const existing = user.sellerProfile;

        if (existing) {
          if (existing.status !== "REJECTED") {
            throw new AppError(
              409,
              "A seller application already exists"
            );
          }

          return tx.sellerProfile.update({
            where: { id: existing.id },
            data: {
              ...data,
              status: "PENDING",
            },
          });
        }

        return tx.sellerProfile.create({
          data: {
            ...data,
            userId,
            slug: generateSlug(data.storeName),
            status: "PENDING",
          },
        });
      },
      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
    handleWriteError(error);
  }
}

// ==============================
// GET OWN SELLER PROFILE
// ==============================

export async function getMySellerProfile(
  userId: string
) {
  const seller = await prisma.sellerProfile.findUnique({
    where: { userId },
  });

  if (!seller) {
    throw new AppError(
      404,
      "Seller profile not found"
    );
  }

  return seller;
}

// ==============================
// UPDATE SELLER PROFILE
// ==============================

export async function updateMySellerProfile(
  userId: string,
  data: UpdateSellerInput
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const seller = await tx.sellerProfile.findUnique({
          where: { userId },
        });

        if (!seller) {
          throw new AppError(
            404,
            "Seller profile not found"
          );
        }

        if (
          seller.status !== "APPROVED" &&
          seller.status !== "PENDING"
        ) {
          throw new AppError(
            403,
            "Store profile cannot be updated"
          );
        }

        return tx.sellerProfile.update({
          where: { id: seller.id },
          data,
        });
      },
      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
    handleWriteError(error);
  }
}

// ==============================
// PUBLIC STOREFRONT
// ==============================

export async function getPublicStore(slug: string) {
  const seller = await prisma.sellerProfile.findFirst({
    where: {
      slug,
      status: "APPROVED",
      user: {
        isActive: true,
        role: "SELLER",
      },
    },

    select: {
      id: true,
      storeName: true,
      slug: true,
      description: true,
      logo: true,
      banner: true,
      createdAt: true,
    },
  });

  if (!seller) {
    throw new AppError(404, "Store not found");
  }

  return seller;
}

// ==============================
// ADMIN: GET ALL SELLERS
// ==============================

export async function getAdminSellers(
  query: SellerQueryInput
) {
  const where: Prisma.SellerProfileWhereInput = {
    status: query.status,
  };

  const [sellers, total] = await prisma.$transaction([
    prisma.sellerProfile.findMany({
      where,

      skip: (query.page - 1) * query.limit,
      take: query.limit,

      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],

      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
            isVerified: true,
          },
        },
      },
    }),

    prisma.sellerProfile.count({
      where,
    }),
  ]);

  return {
    sellers,

    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

// ==============================
// ADMIN: GET SINGLE SELLER
// ==============================

export async function getAdminSellerById(
  id: string
) {
  const seller = await prisma.sellerProfile.findUnique({
    where: { id },

    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          isVerified: true,
          createdAt: true,
        },
      },

      _count: {
        select: {
          products: true,
        },
      },
    },
  });

  if (!seller) {
    throw new AppError(404, "Seller not found");
  }

  return seller;
}

// ==============================
// ADMIN: UPDATE SELLER STATUS
// ==============================

export async function updateSellerStatus(
  id: string,
  data: UpdateSellerStatusInput
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const seller = await tx.sellerProfile.findUnique({
          where: { id },

          include: {
            user: true,
          },
        });

        if (!seller) {
          throw new AppError(404, "Seller not found");
        }

        if (seller.user.role === "ADMIN") {
          throw new AppError(
            403,
            "Administrator roles cannot be modified here"
          );
        }

        const current = seller.status;
        const target = data.status;

        // Return existing profile if status is unchanged
        if (current === target) {
          return tx.sellerProfile.findUniqueOrThrow({
            where: { id },
          });
        }

        // Validate status transition
        const validTransition =
          (
            current === "PENDING" &&
            (
              target === "APPROVED" ||
              target === "REJECTED"
            )
          ) ||
          (
            current === "APPROVED" &&
            target === "SUSPENDED"
          ) ||
          (
            current === "SUSPENDED" &&
            target === "APPROVED"
          );

        if (!validTransition) {
          throw new AppError(
            400,
            `Cannot change status from ${current} to ${target}`
          );
        }

        // Prevent approval of inactive accounts
        if (
          target === "APPROVED" &&
          !seller.user.isActive
        ) {
          throw new AppError(
            400,
            "Cannot approve an inactive account"
          );
        }

        // Update seller status
        const updated = await tx.sellerProfile.update({
          where: { id },
          data: {
            status: target,
          },
        });

        // Synchronize user role
        await tx.user.update({
          where: {
            id: seller.userId,
          },

          data: {
            role:
              target === "APPROVED"
                ? "SELLER"
                : "CUSTOMER",
          },
        });

        return updated;
      },
      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
    handleWriteError(error);
  }
}

// ==============================
// SELLER DASHBOARD STATISTICS
// ==============================

export async function getSellerDashboard(
  sellerId: string
) {
  const [
    total,
    active,
    pending,
    draft,
    rejected,
    archived,
  ] = await prisma.$transaction([
    prisma.product.count({
      where: { sellerId },
    }),

    prisma.product.count({
      where: {
        sellerId,
        status: "ACTIVE",
      },
    }),

    prisma.product.count({
      where: {
        sellerId,
        status: "PENDING",
      },
    }),

    prisma.product.count({
      where: {
        sellerId,
        status: "DRAFT",
      },
    }),

    prisma.product.count({
      where: {
        sellerId,
        status: "REJECTED",
      },
    }),

    prisma.product.count({
      where: {
        sellerId,
        status: "ARCHIVED",
      },
    }),
  ]);

  return {
    products: {
      total,
      active,
      pending,
      draft,
      rejected,
      archived,
    },
  };
}
