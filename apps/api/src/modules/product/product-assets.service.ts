import { prisma } from "../../lib/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { AddVariant, EditVariant, AddImage, Attributes, Stock } from "./product-assets.validation.js";

async function write<T>(sellerId: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  try {
    return await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM seller_profiles WHERE id = ${sellerId} FOR UPDATE`;
      const seller = await tx.sellerProfile.findFirst({where: {id: sellerId, status: "APPROVED", user: {isActive: true, role: "SELLER"}}, select: {id: true}});
      if (!seller) throw new AppError(403, "Approved seller required");
      return fn(tx);
    }, {isolationLevel: "Serializable"});
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002") throw new AppError(409, "Duplicate SKU or attribute");
      if (e.code === "P2034") throw new AppError(409, "Concurrent update. Please retry");
      if (e.code === "P2025") throw new AppError(404, "Record not found");
    }
    throw e;
  }
}
async function owned(tx: Prisma.TransactionClient, sellerId: string, id: string) {
  await tx.$queryRaw`SELECT id FROM products WHERE id = ${id} AND "sellerId" = ${sellerId} FOR UPDATE`;
  const product = await tx.product.findFirst({where: {id, sellerId}});
  if (!product) throw new AppError(404, "Product not found");
  if (product.status === "ARCHIVED") throw new AppError(400, "Archived product cannot be edited");
  return product;
}
async function draft(tx: Prisma.TransactionClient, id: string) {
  await tx.product.update({where: {id}, data: {status: "DRAFT", publishedAt: null, rejectionReason: null}});
}
function checkPrice(price: number, compare: number | null) {
  if (compare !== null && compare <= price) throw new AppError(400, "Compare price must exceed selling price");
}
export function addVariant(sellerId: string, id: string, data: AddVariant) {
  return write(sellerId, async tx => {
    await owned(tx, sellerId, id);
    if (await tx.productVariant.count({where: {productId: id}}) >= 50) throw new AppError(400, "Maximum 50 variants");
    checkPrice(data.price, data.compareAtPrice ?? null);
    const {quantity, lowStockThreshold, ...fields} = data;
    const variant = await tx.productVariant.create({data: {...fields, productId: id, inventory: {create: {quantity, lowStockThreshold}}}, include: {inventory: true}});
    await draft(tx, id);
    return variant;
  });
}
export function editVariant(sellerId: string, id: string, variantId: string, data: EditVariant) {
  return write(sellerId, async tx => {
    await owned(tx, sellerId, id);
    const old = await tx.productVariant.findFirst({where: {id: variantId, productId: id}, include: {inventory: true}});
    if (!old) throw new AppError(404, "Variant not found");
    checkPrice(data.price ?? Number(old.price), data.compareAtPrice === undefined ? (old.compareAtPrice === null ? null : Number(old.compareAtPrice)) : data.compareAtPrice);
    if (data.isActive === false && old.inventory && old.inventory.reservedQuantity > 0) throw new AppError(409, "Variant has reserved stock");
    const variant = await tx.productVariant.update({where: {id: variantId}, data, include: {inventory: true}});
    await draft(tx, id);
    return variant;
  });
}
export function addImage(sellerId: string, id: string, data: AddImage) {
  return write(sellerId, async tx => {
    await owned(tx, sellerId, id);
    const count = await tx.productImage.count({where: {productId: id}});
    if (count >= 15) throw new AppError(400, "Maximum 15 images");
    const isPrimary = count === 0 || data.isPrimary;
    if (isPrimary) await tx.productImage.updateMany({where: {productId: id}, data: {isPrimary: false}});
    const image = await tx.productImage.create({data: {...data, productId: id, isPrimary}});
    await draft(tx, id);
    return image;
  });
}
export function removeImage(sellerId: string, id: string, imageId: string) {
  return write(sellerId, async tx => {
    await owned(tx, sellerId, id);
    const image = await tx.productImage.findFirst({where: {id: imageId, productId: id}});
    if (!image) throw new AppError(404, "Image not found");
    await tx.productImage.delete({where: {id: imageId}});
    if (image.isPrimary) {
      const replacement = await tx.productImage.findFirst({where: {productId: id}, orderBy: [{sortOrder: "asc"}, {id: "asc"}]});
      if (replacement) await tx.productImage.update({where: {id: replacement.id}, data: {isPrimary: true}});
    }
    await draft(tx, id);
  });
}
export function primaryImage(sellerId: string, id: string, imageId: string) {
  return write(sellerId, async tx => {
    await owned(tx, sellerId, id);
    const image = await tx.productImage.findFirst({where: {id: imageId, productId: id}});
    if (!image) throw new AppError(404, "Image not found");
    await tx.productImage.updateMany({where: {productId: id}, data: {isPrimary: false}});
    const result = await tx.productImage.update({where: {id: imageId}, data: {isPrimary: true}});
    await draft(tx, id);
    return result;
  });
}
export function replaceAttributes(sellerId: string, id: string, data: Attributes) {
  return write(sellerId, async tx => {
    await owned(tx, sellerId, id);
    await tx.productAttribute.deleteMany({where: {productId: id}});
    if (data.attributes.length) await tx.productAttribute.createMany({data: data.attributes.map(a => ({...a, productId: id}))});
    await draft(tx, id);
    return tx.productAttribute.findMany({where: {productId: id}, orderBy: {name: "asc"}});
  });
}
export async function listInventory(sellerId: string, page: number, limit: number) {
  const where: Prisma.InventoryWhereInput = {variant: {product: {sellerId}}};
  const [items, total] = await prisma.$transaction([
    prisma.inventory.findMany({where, skip: (page - 1) * limit, take: limit, orderBy: [{updatedAt: "desc"}, {id: "asc"}], include: {variant: {select: {id: true, name: true, sku: true, isActive: true, product: {select: {id: true, name: true, status: true}}}}}}),
    prisma.inventory.count({where}),
  ], {isolationLevel: "RepeatableRead"});
  return {items: items.map(i => ({...i, availableQuantity: i.quantity - i.reservedQuantity, isLowStock: i.quantity - i.reservedQuantity <= i.lowStockThreshold})), pagination: {page, limit, total, totalPages: Math.ceil(total / limit)}};
}
export function updateStock(sellerId: string, variantId: string, data: Stock) {
  return write(sellerId, async tx => {
    const variant = await tx.productVariant.findFirst({where: {id: variantId, product: {sellerId}}, select: {productId: true}});
    if (!variant) throw new AppError(404, "Variant not found");
    await owned(tx, sellerId, variant.productId);
    await tx.$queryRaw`SELECT id FROM inventory WHERE "variantId" = ${variantId} FOR UPDATE`;
    const inventory = await tx.inventory.findUnique({where: {variantId}});
    if (!inventory) throw new AppError(404, "Inventory not found");
    if (data.quantity !== undefined && data.quantity < inventory.reservedQuantity) throw new AppError(409, "Quantity cannot be below reserved stock");
    const result = await tx.inventory.update({where: {variantId}, data});
    return {...result, availableQuantity: result.quantity - result.reservedQuantity, isLowStock: result.quantity - result.reservedQuantity <= result.lowStockThreshold};
  });
}
