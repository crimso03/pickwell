
import { prisma } from "../../lib/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { generateSlug } from "../../utils/slug.js";

import type {
  CreateProductInput,
  UpdateProductInput,
  UpdateProductStatusInput,
  ProductQueryInput,
  ManagementQueryInput,
} from "./product.validation.js";

// ==============================
// SHARED CONFIGURATION
// ==============================

const managementInclude = {
  category: true,
  brand: true,

  seller: {
    select: {
      id: true,
      storeName: true,
      slug: true,
      status: true,
    },
  },

  variants: {
    include: {
      inventory: true,
    },
  },

  images: {
    orderBy: {
      sortOrder: "asc",
    },
  },

  attributes: true,
} satisfies Prisma.ProductInclude;

const publicSelect = {
  id: true,
  name: true,
  slug: true,
  shortDescription: true,
  description: true,
  isFeatured: true,
  publishedAt: true,

  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },

  brand: {
    select: {
      id: true,
      name: true,
      slug: true,
      logo: true,
    },
  },

  seller: {
    select: {
      id: true,
      storeName: true,
      slug: true,
      logo: true,
    },
  },

  variants: {
    where: {
      isActive: true,
    },

    orderBy: {
      price: "asc",
    },

    select: {
      id: true,
      name: true,
      sku: true,
      price: true,
      compareAtPrice: true,
      options: true,
      image: true,

      inventory: {
        select: {
          quantity: true,
          reservedQuantity: true,
        },
      },
    },
  },

  images: {
    orderBy: {
      sortOrder: "asc",
    },

    select: {
      id: true,
      url: true,
      alt: true,
      isPrimary: true,
    },
  },

  attributes: {
    select: {
      name: true,
      value: true,
    },
  },
} satisfies Prisma.ProductSelect;

type PublicProduct = Prisma.ProductGetPayload<{
  select: typeof publicSelect;
}>;

// Hide internal inventory quantities
function formatPublicProduct(product: PublicProduct) {
  return {
    ...product,

    currency: "BDT",

    variants: product.variants.map((variant) => {
      const { inventory, ...data } = variant;

      return {
        ...data,
        price: variant.price.toString(),
        compareAtPrice:
          variant.compareAtPrice?.toString() ?? null,

        inStock: inventory
          ? inventory.quantity >
            inventory.reservedQuantity
          : false,
      };
    }),
  };
}

function handleWriteError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError
  ) {
    if (error.code === "P2002") {
      throw new AppError(
        409,
        "Product slug, SKU or attribute already exists"
      );
    }

    if (error.code === "P2025") {
      throw new AppError(404, "Product not found");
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
// CATEGORY VISIBILITY
// ==============================

async function getVisibleCategoryIds(
  tx: Prisma.TransactionClient,
  rootSlug?: string
): Promise<string[]> {
  const categories = await tx.category.findMany({
    select: {
      id: true,
      slug: true,
      parentId: true,
      isActive: true,
    },
  });

  const visibleIds = new Set<string>();

  function visit(parentId: string | null) {
    for (const category of categories) {
      if (
        category.parentId === parentId &&
        category.isActive &&
        !visibleIds.has(category.id)
      ) {
        visibleIds.add(category.id);
        visit(category.id);
      }
    }
  }

  visit(null);

  if (!rootSlug) {
    return [...visibleIds];
  }

  const root = categories.find(
    (category) =>
      category.slug === rootSlug &&
      visibleIds.has(category.id)
  );

  if (!root) return [];

  const selected = new Set<string>([root.id]);

  function collect(parentId: string) {
    for (const category of categories) {
      if (
        category.parentId === parentId &&
        visibleIds.has(category.id) &&
        !selected.has(category.id)
      ) {
        selected.add(category.id);
        collect(category.id);
      }
    }
  }

  collect(root.id);

  return [...selected];
}

// ==============================
// SELLER AND CATALOG VALIDATION
// ==============================

async function ensureApprovedSeller(
  tx: Prisma.TransactionClient,
  sellerId: string
) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM seller_profiles
    WHERE id = ${sellerId}
    FOR UPDATE
  `;

  if (rows.length === 0) {
    throw new AppError(403, "Seller not found");
  }

  const seller = await tx.sellerProfile.findFirst({
    where: {
      id: sellerId,
      status: "APPROVED",

      user: {
        isActive: true,
        role: "SELLER",
      },
    },
    select: {
      id: true,
    },
  });

  if (!seller) {
    throw new AppError(
      403,
      "Approved seller account required"
    );
  }
}

async function validateCatalogReferences(
  tx: Prisma.TransactionClient,
  categoryId: string,
  brandId?: string | null
) {
  const visibleIds = await getVisibleCategoryIds(tx);

  if (!visibleIds.includes(categoryId)) {
    throw new AppError(
      400,
      "Category is unavailable or inactive"
    );
  }

  if (brandId) {
    const brand = await tx.brand.findFirst({
      where: {
        id: brandId,
        isActive: true,
      },
    });

    if (!brand) {
      throw new AppError(
        400,
        "Brand is unavailable or inactive"
      );
    }
  }
}

async function getOwnedProduct(
  tx: Prisma.TransactionClient,
  sellerId: string,
  productId: string
) {
  const product = await tx.product.findFirst({
    where: {
      id: productId,
      sellerId,
    },
  });

  if (!product) {
    throw new AppError(404, "Product not found");
  }

  return product;
}

// ==============================
// SELLER: CREATE PRODUCT
// ==============================

export async function createProduct(
  sellerId: string,
  data: CreateProductInput
) {
  try {
    return await prisma.$transaction(async (tx) => {
      await ensureApprovedSeller(tx, sellerId);

      await validateCatalogReferences(
        tx,
        data.categoryId,
        data.brandId
      );

      const {
        variants,
        images,
        attributes,
        slug,
        ...fields
      } = data;

      const hasPrimary = images.some(
        (image) => image.isPrimary
      );

      return tx.product.create({
        data: {
          ...fields,

          sellerId,

          slug: generateSlug(slug ?? data.name),

          status: "DRAFT",

          variants: {
            create: variants.map((variant) => {
              const {
                quantity,
                lowStockThreshold,
                ...variantData
              } = variant;

              return {
                ...variantData,

                inventory: {
                  create: {
                    quantity,
                    reservedQuantity: 0,
                    lowStockThreshold,
                  },
                },
              };
            }),
          },

          images: {
            create: images.map((image, index) => ({
              ...image,

              isPrimary: hasPrimary
                ? image.isPrimary
                : index === 0,
            })),
          },

          attributes: {
            create: attributes,
          },
        },

        include: managementInclude,
      });
    }, {
      isolationLevel: "Serializable",
    });
  } catch (error) {
    handleWriteError(error);
  }
}

// ==============================
// SELLER: UPDATE PRODUCT
// ==============================

export async function updateProduct(
  sellerId: string,
  productId: string,
  data: UpdateProductInput
) {
  try {
    return await prisma.$transaction(async (tx) => {
      await ensureApprovedSeller(tx, sellerId);

      const product = await getOwnedProduct(
        tx,
        sellerId,
        productId
      );

      if (product.status === "ARCHIVED") {
        throw new AppError(
          400,
          "Archived products cannot be edited"
        );
      }

      await validateCatalogReferences(
        tx,
        data.categoryId ?? product.categoryId,

        data.brandId === undefined
          ? product.brandId
          : data.brandId
      );

      return tx.product.update({
        where: {
          id: productId,
        },

        data: {
          ...data,

          slug: data.slug
            ? generateSlug(data.slug)
            : undefined,

          status: "DRAFT",
          rejectionReason: null,
          publishedAt: null,
        },

        include: managementInclude,
      });
    }, {
      isolationLevel: "Serializable",
    });
  } catch (error) {
    handleWriteError(error);
  }
}

// ==============================
// SELLER: SUBMIT FOR APPROVAL
// ==============================

export async function submitProduct(
  sellerId: string,
  productId: string
) {
  try {
    return await prisma.$transaction(async (tx) => {
      await ensureApprovedSeller(tx, sellerId);

      const product = await getOwnedProduct(
        tx,
        sellerId,
        productId
      );

      if (
        product.status !== "DRAFT" &&
        product.status !== "REJECTED"
      ) {
        throw new AppError(
          400,
          "Only draft or rejected products can be submitted"
        );
      }

      await validateCatalogReferences(
        tx,
        product.categoryId,
        product.brandId
      );

      const [variants, images] = await Promise.all([
        tx.productVariant.count({
          where: {
            productId,
            isActive: true,
            price: { gt: 0 },
            inventory: {
              isNot: null,
            },
          },
        }),

        tx.productImage.count({
          where: { productId },
        }),
      ]);

      if (variants === 0 || images === 0) {
        throw new AppError(
          400,
          "Product requires an active variant and an image"
        );
      }

      return tx.product.update({
        where: { id: productId },

        data: {
          status: "PENDING",
          rejectionReason: null,
          publishedAt: null,
        },

        include: managementInclude,
      });
    }, {
      isolationLevel: "Serializable",
    });
  } catch (error) {
    handleWriteError(error);
  }
}

// ==============================
// SELLER: ARCHIVE PRODUCT
// ==============================

export async function archiveProduct(
  sellerId: string,
  productId: string
) {
  try {
    await prisma.$transaction(async (tx) => {
      await ensureApprovedSeller(tx, sellerId);

      await getOwnedProduct(
        tx,
        sellerId,
        productId
      );

      await tx.product.update({
        where: {
          id: productId,
        },

        data: {
          status: "ARCHIVED",
          publishedAt: null,
        },
      });
    }, {
      isolationLevel: "Serializable",
    });
  } catch (error) {
    handleWriteError(error);
  }
}

// ==============================
// MANAGEMENT PRODUCT LISTINGS
// ==============================

async function getManagementProducts(
  query: ManagementQueryInput,
  sellerId?: string
) {
  const where: Prisma.ProductWhereInput = {
    sellerId,
    status: query.status,

    ...(query.search
      ? {
          name: {
            contains: query.search,
            mode: "insensitive",
          },
        }
      : {}),
  };

  const [products, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,

      skip: (query.page - 1) * query.limit,
      take: query.limit,

      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],

      include: managementInclude,
    }),

    prisma.product.count({ where }),
  ]);

  return {
    products,

    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getSellerProducts(
  sellerId: string,
  query: ManagementQueryInput
) {
  return getManagementProducts(query, sellerId);
}

export async function getSellerProduct(
  sellerId: string,
  productId: string
) {
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      sellerId,
    },

    include: managementInclude,
  });

  if (!product) {
    throw new AppError(404, "Product not found");
  }

  return product;
}

// ==============================
// ADMIN: PRODUCT MANAGEMENT
// ==============================

export async function getAdminProducts(
  query: ManagementQueryInput
) {
  return getManagementProducts(query);
}

export async function getAdminProduct(
  productId: string
) {
  const product = await prisma.product.findUnique({
    where: {
      id: productId,
    },

    include: managementInclude,
  });

  if (!product) {
    throw new AppError(404, "Product not found");
  }

  return product;
}

export async function updateProductStatus(
  productId: string,
  data: UpdateProductStatusInput
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: {
          id: productId,
        },
      });

      if (!product) {
        throw new AppError(404, "Product not found");
      }

      if (
        data.status !== "ARCHIVED" &&
        product.status !== "PENDING"
      ) {
        throw new AppError(
          400,
          "Only pending products can be reviewed"
        );
      }

      if (data.status === "ACTIVE") {
        await ensureApprovedSeller(
          tx,
          product.sellerId
        );

        await validateCatalogReferences(
          tx,
          product.categoryId,
          product.brandId
        );

        const [variants, images] = await Promise.all([
          tx.productVariant.count({
            where: {
              productId,
              isActive: true,
              price: { gt: 0 },
              inventory: { isNot: null },
            },
          }),

          tx.productImage.count({
            where: { productId },
          }),
        ]);

        if (variants === 0 || images === 0) {
          throw new AppError(
            400,
            "Product listing is incomplete"
          );
        }
      }

      return tx.product.update({
        where: {
          id: productId,
        },

        data: {
          status: data.status,

          rejectionReason:
            data.status === "REJECTED"
              ? data.rejectionReason
              : null,

          publishedAt:
            data.status === "ACTIVE"
              ? new Date()
              : null,
        },

        include: managementInclude,
      });
    }, {
      isolationLevel: "Serializable",
    });
  } catch (error) {
    handleWriteError(error);
  }
}

// ==============================
// PUBLIC PRODUCT VISIBILITY
// ==============================

function publicWhere(
  categoryIds: string[]
): Prisma.ProductWhereInput {
  return {
    status: "ACTIVE",

    publishedAt: {
      not: null,
    },

    categoryId: {
      in: categoryIds,
    },

    seller: {
      status: "APPROVED",

      user: {
        isActive: true,
        role: "SELLER",
      },
    },

    OR: [
      { brandId: null },
      { brand: { isActive: true } },
    ],

    variants: {
      some: {
        isActive: true,
        price: { gt: 0 },
        inventory: { isNot: null },
      },
    },
  };
}

// ==============================
// PUBLIC: BROWSE PRODUCTS
// ==============================

export async function getProducts(
  query: ProductQueryInput
) {
  return prisma.$transaction(async (tx) => {
    const categoryIds = await getVisibleCategoryIds(
      tx,
      query.category
    );

    const filters: Prisma.ProductWhereInput[] = [
      publicWhere(categoryIds),
    ];

    if (query.search) {
      filters.push({
        OR: [
          {
            name: {
              contains: query.search,
              mode: "insensitive",
            },
          },
          {
            description: {
              contains: query.search,
              mode: "insensitive",
            },
          },
        ],
      });
    }

    if (query.brand) {
      filters.push({
        brand: {
          slug: query.brand,
          isActive: true,
        },
      });
    }

    if (query.seller) {
      filters.push({
        seller: {
          slug: query.seller,
        },
      });
    }

    if (
      query.minPrice !== undefined ||
      query.maxPrice !== undefined
    ) {
      filters.push({
        variants: {
          some: {
            isActive: true,
            inventory: { isNot: null },

            price: {
              gt: 0,
              gte: query.minPrice,
              lte: query.maxPrice,
            },
          },
        },
      });
    }

    const where: Prisma.ProductWhereInput = {
      AND: filters,
    };

    const sortOptions: Record<
      ProductQueryInput["sort"],
      Prisma.ProductOrderByWithRelationInput
    > = {
      newest: { publishedAt: "desc" },
      oldest: { publishedAt: "asc" },
      name_asc: { name: "asc" },
      name_desc: { name: "desc" },
    };

    const [products, total] = await Promise.all([
      tx.product.findMany({
        where,

        skip: (query.page - 1) * query.limit,
        take: query.limit,

        orderBy: [
          sortOptions[query.sort],
          { id: "asc" },
        ],

        select: publicSelect,
      }),

      tx.product.count({ where }),
    ]);

    return {
      products: products.map(formatPublicProduct),

      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// ==============================
// PUBLIC: PRODUCT DETAILS
// ==============================

export async function getProductBySlug(slug: string) {
  return prisma.$transaction(async (tx) => {
    const categoryIds = await getVisibleCategoryIds(tx);

    const product = await tx.product.findFirst({
      where: {
        AND: [
          publicWhere(categoryIds),
          { slug },
        ],
      },

      select: publicSelect,
    });

    if (!product) {
      throw new AppError(404, "Product not found");
    }

    return formatPublicProduct(product);
  }, {
    isolationLevel: "RepeatableRead",
  });
}
