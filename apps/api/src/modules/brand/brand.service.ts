
import { prisma } from "../../lib/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { generateSlug } from "../../utils/slug.js";

import type {
  CreateBrandInput,
  UpdateBrandInput,
} from "./brand.validation.js";

function handleWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      throw new AppError(409, "Brand name or slug already exists");
    }

    if (error.code === "P2025") {
      throw new AppError(404, "Brand not found");
    }
  }

  throw error;
}

// Public brands
export async function getBrands() {
  return prisma.brand.findMany({
    where: {
      isActive: true,
    },
    orderBy: {
      name: "asc",
    },
  });
}

// Public brand details
export async function getBrandBySlug(slug: string) {
  const brand = await prisma.brand.findFirst({
    where: {
      slug,
      isActive: true,
    },
  });

  if (!brand) {
    throw new AppError(404, "Brand not found");
  }

  return brand;
}

// Admin: list all brands
export async function getAdminBrands() {
  return prisma.brand.findMany({
    orderBy: {
      createdAt: "desc",
    },
    include: {
      _count: {
        select: {
          products: true,
        },
      },
    },
  });
}

// Admin: create brand
export async function createBrand(
  data: CreateBrandInput
) {
  try {
    return await prisma.brand.create({
      data: {
        ...data,
        slug: generateSlug(data.slug ?? data.name),
      },
    });
  } catch (error) {
    handleWriteError(error);
  }
}

// Admin: update brand
export async function updateBrand(
  id: string,
  data: UpdateBrandInput
) {
  try {
    return await prisma.brand.update({
      where: { id },
      data: {
        ...data,
        slug: data.slug
          ? generateSlug(data.slug)
          : undefined,
      },
    });
  } catch (error) {
    handleWriteError(error);
  }
}

// Admin: deactivate brand
export async function deleteBrand(id: string) {
  const result = await prisma.brand.updateMany({
    where: { id },
    data: {
      isActive: false,
    },
  });

  if (result.count === 0) {
    throw new AppError(404, "Brand not found");
  }
}
