import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';
import {
  formatProductColors,
  type ProductColorValue,
} from '../../utils/productColors';
import { slugifyVietnamese } from '../../utils/validation';
import type {
  AdminCategoryQueryInput,
  AdminProductQueryInput,
  CreateCategoryInput,
  CreateProductInput,
  ProductImageInput,
  UpdateCategoryInput,
  UpdateProductInput,
} from './adminGoods.schema';

const MAX_SLUG_LENGTH = 191;

/**
 * Generates an uppercase UUID v4 identifier for category codes and product SKUs.
 */
function generateGuidCode(): string {
  return randomUUID().toUpperCase();
}

function buildSlugCandidate(baseSlug: string, suffixNumber: number): string {
  if (suffixNumber <= 1) {
    return baseSlug;
  }
  const suffix = `-${suffixNumber}`;
  const maxBaseLength = MAX_SLUG_LENGTH - suffix.length;
  const trimmedBase =
    baseSlug.slice(0, maxBaseLength).replace(/-+$/g, '') ||
    baseSlug.slice(0, maxBaseLength);
  return `${trimmedBase}${suffix}`;
}

/**
 * Generates a unique Vietnamese slug (<= 191 chars), appending -2, -3, ... on collision.
 */
async function generateUniqueSlug(
  entity: 'category' | 'product',
  name: string,
  excludeId?: string,
): Promise<string> {
  const rawBase = slugifyVietnamese(name);
  if (!rawBase) {
    throw new AppError(
      400,
      entity === 'category'
        ? 'Không thể tạo slug hợp lệ từ tên danh mục.'
        : 'Không thể tạo slug hợp lệ cho sản phẩm.',
    );
  }

  const baseSlug =
    rawBase.slice(0, MAX_SLUG_LENGTH).replace(/-+$/g, '') ||
    rawBase.slice(0, MAX_SLUG_LENGTH);

  for (let suffixNumber = 1; ; suffixNumber += 1) {
    const candidate = buildSlugCandidate(baseSlug, suffixNumber);
    const where = {
      slug: candidate,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    };

    const existing =
      entity === 'category'
        ? await prisma.category.findFirst({ where, select: { id: true } })
        : await prisma.product.findFirst({ where, select: { id: true } });

    if (!existing) {
      return candidate;
    }
  }
}

const ADMIN_PRODUCT_INCLUDE = {
  category: {
    select: {
      id: true,
      code: true,
      name: true,
      slug: true,
      status: true,
    },
  },
  colors: {
    select: {
      color: true,
    },
  },
  images: {
    orderBy: [{ sortOrder: 'asc' as const }, { isThumbnail: 'desc' as const }],
  },
  _count: {
    select: {
      orderItems: true,
    },
  },
};

function serializeAdminProduct<
  T extends { colors: ReadonlyArray<{ color: ProductColorValue }> },
>(product: T) {
  return {
    ...product,
    colors: formatProductColors(product.colors),
  };
}

function normalizeProductImages(images: ProductImageInput[]) {
  if (images.length === 0) return [];
  const sorted = [...images].sort((a, b) => a.sortOrder - b.sortOrder);
  const firstThumbIdx = sorted.findIndex((img) => img.isThumbnail);
  const thumbIdx = firstThumbIdx >= 0 ? firstThumbIdx : 0;

  return sorted.map((img, idx) => ({
    imageUrl: img.imageUrl,
    isThumbnail: idx === thumbIdx,
    sortOrder: idx,
  }));
}

export async function listCategories(query: AdminCategoryQueryInput) {
  const where: Prisma.CategoryWhereInput = {};
  if (query.status !== 'ALL') {
    where.status = query.status;
  }
  if (query.keyword && query.keyword.length > 0) {
    where.OR = [
      { code: { contains: query.keyword } },
      { name: { contains: query.keyword } },
      { slug: { contains: query.keyword } },
    ];
  }

  return prisma.category.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }],
    include: {
      _count: {
        select: { products: true },
      },
    },
  });
}

export async function createCategory(input: CreateCategoryInput) {
  const duplicateName = await prisma.category.findFirst({
    where: { name: input.name },
    select: { id: true },
  });

  if (duplicateName) {
    throw new AppError(409, 'Tên danh mục đã tồn tại trong hệ thống.');
  }

  const slug = await generateUniqueSlug('category', input.name);
  const code = generateGuidCode();

  return prisma.category.create({
    data: {
      code,
      name: input.name,
      slug,
      description: input.description,
      status: input.status,
    },
    include: {
      _count: { select: { products: true } },
    },
  });
}

export async function updateCategory(id: string, input: UpdateCategoryInput) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy danh mục.');
  }

  const nameChanged = input.name !== undefined && input.name !== existing.name;

  if (nameChanged) {
    const duplicateName = await prisma.category.findFirst({
      where: {
        id: { not: id },
        name: input.name,
      },
      select: { id: true },
    });

    if (duplicateName) {
      throw new AppError(409, 'Tên danh mục đã tồn tại trong hệ thống.');
    }
  }

  const nextSlug = nameChanged
    ? await generateUniqueSlug('category', input.name!, id)
    : existing.slug;

  return prisma.category.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(nameChanged ? { slug: nextSlug } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
    include: {
      _count: { select: { products: true } },
    },
  });
}

export async function deleteCategory(id: string) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy danh mục.');
  }

  const linkedProducts = await prisma.product.count({
    where: { categoryId: id },
  });

  if (linkedProducts > 0) {
    const category = await prisma.category.update({
      where: { id },
      data: { status: 'INACTIVE' },
      include: { _count: { select: { products: true } } },
    });
    return {
      mode: 'DEACTIVATED' as const,
      category,
    };
  }

  await prisma.category.delete({ where: { id } });
  return {
    mode: 'DELETED' as const,
    category: null,
  };
}

export async function listProducts(query: AdminProductQueryInput) {
  const where: Prisma.ProductWhereInput = {};

  if (query.status !== 'ALL') {
    where.status = query.status;
  }

  if (query.categoryId && query.categoryId.length > 0) {
    where.categoryId = query.categoryId;
  }

  if (query.color) {
    where.colors = { some: { color: query.color } };
  }

  if (query.keyword && query.keyword.length > 0) {
    where.OR = [
      { name: { contains: query.keyword } },
      { skuCode: { contains: query.keyword } },
      { slug: { contains: query.keyword } },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [totalItems, items] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
      include: ADMIN_PRODUCT_INCLUDE,
    }),
  ]);

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);

  return {
    items: items.map(serializeAdminProduct),
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages,
    },
  };
}

export async function createProduct(input: CreateProductInput) {
  const category = await prisma.category.findUnique({
    where: { id: input.categoryId },
    select: { id: true },
  });

  if (!category) {
    throw new AppError(404, 'Danh mục được chọn không tồn tại.');
  }

  const slug = await generateUniqueSlug('product', input.name);
  const skuCode = generateGuidCode();
  const normalizedImages = normalizeProductImages(input.images);

  const created = await prisma.product.create({
    data: {
      categoryId: input.categoryId,
      skuCode,
      name: input.name,
      slug,
      price: input.price,
      stock: input.stock,
      description: input.description,
      canopyMaterial: input.canopyMaterial,
      frameMaterial: input.frameMaterial,
      dimensions: input.dimensions,
      weightGrams: input.weightGrams,
      status: input.status,
      colors: {
        create: input.colors.map((color) => ({ color })),
      },
      ...(normalizedImages.length > 0
        ? { images: { create: normalizedImages } }
        : {}),
    },
    include: ADMIN_PRODUCT_INCLUDE,
  });

  return serializeAdminProduct(created);
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy sản phẩm.');
  }

  if (input.categoryId !== undefined) {
    const cat = await prisma.category.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    });
    if (!cat) {
      throw new AppError(404, 'Danh mục được chọn không tồn tại.');
    }
  }

  const nameChanged = input.name !== undefined && input.name !== existing.name;
  const nextSlug = nameChanged
    ? await generateUniqueSlug('product', input.name!, id)
    : existing.slug;

  const updated = await prisma.$transaction(async (tx) => {
    if (input.colors !== undefined) {
      await tx.productColorItem.deleteMany({ where: { productId: id } });
      await tx.productColorItem.createMany({
        data: input.colors.map((color) => ({
          productId: id,
          color,
        })),
      });
    }

    if (input.images !== undefined) {
      await tx.productImage.deleteMany({ where: { productId: id } });
      const normalized = normalizeProductImages(input.images);
      if (normalized.length > 0) {
        await tx.productImage.createMany({
          data: normalized.map((img) => ({
            ...img,
            productId: id,
          })),
        });
      }
    }

    return tx.product.update({
      where: { id },
      data: {
        ...(input.categoryId !== undefined
          ? { categoryId: input.categoryId }
          : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(nameChanged ? { slug: nextSlug } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.stock !== undefined ? { stock: input.stock } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.canopyMaterial !== undefined
          ? { canopyMaterial: input.canopyMaterial }
          : {}),
        ...(input.frameMaterial !== undefined
          ? { frameMaterial: input.frameMaterial }
          : {}),
        ...(input.dimensions !== undefined
          ? { dimensions: input.dimensions }
          : {}),
        ...(input.weightGrams !== undefined
          ? { weightGrams: input.weightGrams }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      include: ADMIN_PRODUCT_INCLUDE,
    });
  });

  return serializeAdminProduct(updated);
}

export async function updateProductStock(id: string, stock: number) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy sản phẩm.');
  }

  const updated = await prisma.product.update({
    where: { id },
    data: { stock },
    include: ADMIN_PRODUCT_INCLUDE,
  });

  return serializeAdminProduct(updated);
}

export async function deleteProduct(id: string) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy sản phẩm.');
  }

  const orderRefs = await prisma.orderItem.count({
    where: { productId: id },
  });

  if (orderRefs > 0) {
    const product = await prisma.product.update({
      where: { id },
      data: { status: 'INACTIVE' },
      include: ADMIN_PRODUCT_INCLUDE,
    });
    return {
      mode: 'DEACTIVATED' as const,
      product: serializeAdminProduct(product),
    };
  }

  await prisma.product.delete({ where: { id } });
  return {
    mode: 'DELETED' as const,
    product: null,
  };
}
