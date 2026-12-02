
import { prisma } from "../../lib/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { generateSlug } from "../../utils/slug.js";

import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./category.validation.js";

async function checkParent(
  tx: Prisma.TransactionClient,
  parentId: string,
  categoryId?: string
) {
  let currentId: string | null = parentId;
  const visited = new Set<string>();

  while (currentId) {
    if (
      currentId === categoryId ||
      visited.has(currentId)
    ) {
      throw new AppError(400, "Circular category hierarchy");
    }

    visited.add(currentId);

    const parent: {
      id: string;
      parentId: string | null;
    } | null = await tx.category.findUnique({
      where: { id: currentId },
      select: {
        id: true,
        parentId: true,
      },
    });

    if (!parent) {
      throw new AppError(404, "Parent category not found");
    }

    currentId = parent.parentId;
  }
}

function handleWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      throw new AppError(409, "Category slug already exists");
    }

    if (error.code === "P2034") {
      throw new AppError(409, "Concurrent update. Please retry");
    }
  }

  throw error;
}

// Public categories
export async function getCategories() {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: [
      { sortOrder: "asc" },
      { name: "asc" },
    ],
  });

  type Category = (typeof categories)[number];

  type CategoryNode = Category & {
    children: CategoryNode[];
  };

  function buildTree(
    parentId: string | null = null
  ): CategoryNode[] {
    return categories
      .filter((category) => category.parentId === parentId)
      .map((category) => ({
        ...category,
        children: buildTree(category.id),
      }));
  }

  return buildTree();
}

// Public category details
export async function getCategoryBySlug(slug: string) {
  const tree = await getCategories();

  type Node = (typeof tree)[number];

  function findCategory(nodes: Node[]): Node | undefined {
    for (const node of nodes) {
      if (node.slug === slug) return node;

      const found = findCategory(node.children);

      if (found) return found;
    }

    return undefined;
  }

  const category = findCategory(tree);

  if (!category) {
    throw new AppError(404, "Category not found");
  }

  return category;
}

// Admin: list all categories
export async function getAdminCategories() {
  return prisma.category.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      parent: {
        select: { id: true, name: true },
      },
      _count: {
        select: {
          children: true,
          products: true,
        },
      },
    },
  });
}

// Admin: create category
export async function createCategory(
  data: CreateCategoryInput
) {
  try {
    return await prisma.$transaction(async (tx) => {
      if (data.parentId) {
        await checkParent(tx, data.parentId);
      }

      return tx.category.create({
        data: {
          ...data,
          slug: generateSlug(data.slug ?? data.name),
        },
      });
    }, {
      isolationLevel: "Serializable",
    });
  } catch (error) {
    handleWriteError(error);
  }
}

// Admin: update category
export async function updateCategory(
  id: string,
  data: UpdateCategoryInput
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const category = await tx.category.findUnique({
        where: { id },
      });

      if (!category) {
        throw new AppError(404, "Category not found");
      }

      if (data.parentId) {
        await checkParent(tx, data.parentId, id);
      }

      return tx.category.update({
        where: { id },
        data: {
          ...data,
          slug: data.slug
            ? generateSlug(data.slug)
            : undefined,
        },
      });
    }, {
      isolationLevel: "Serializable",
    });
  } catch (error) {
    handleWriteError(error);
  }
}

// Admin: deactivate category
export async function deleteCategory(id: string) {
  const result = await prisma.category.updateMany({
    where: { id },
    data: { isActive: false },
  });

  if (result.count === 0) {
    throw new AppError(404, "Category not found");
  }
}
