import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';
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
  images: {
    orderBy: [{ sortOrder: 'asc' as const }, { isThumbnail: 'desc' as const }],
  },
  _count: {
    select: {
      orderItems: true,
    },
  },
};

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
    orderBy: [{ code: 'asc' }, { createdAt: 'desc' }],
    include: {
      _count: {
        select: { products: true },
      },
    },
  });
}

export async function createCategory(input: CreateCategoryInput) {
  const slug =
    input.slug && input.slug.length > 0
      ? slugifyVietnamese(input.slug)
      : slugifyVietnamese(input.name);

  if (!slug) {
    throw new AppError(400, 'Không thể tạo slug hợp lệ từ tên danh mục.');
  }

  const conflict = await prisma.category.findFirst({
    where: {
      OR: [{ code: input.code }, { name: input.name }, { slug }],
    },
  });

  if (conflict) {
    throw new AppError(
      409,
      'Mã, tên hoặc slug danh mục đã tồn tại trong hệ thống.',
    );
  }

  return prisma.category.create({
    data: {
      code: input.code,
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

  const nextCode = input.code ?? existing.code;
  const nextName = input.name ?? existing.name;
  const nextSlug =
    input.slug !== undefined
      ? slugifyVietnamese(input.slug)
      : input.name !== undefined
        ? slugifyVietnamese(input.name)
        : existing.slug;

  if (!nextSlug) {
    throw new AppError(400, 'Slug danh mục không hợp lệ.');
  }

  const conflict = await prisma.category.findFirst({
    where: {
      id: { not: id },
      OR: [{ code: nextCode }, { name: nextName }, { slug: nextSlug }],
    },
  });

  if (conflict) {
    throw new AppError(
      409,
      'Mã, tên hoặc slug danh mục trùng với danh mục khác.',
    );
  }

  return prisma.category.update({
    where: { id },
    data: {
      code: nextCode,
      name: nextName,
      slug: nextSlug,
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
    items,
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

  const slug =
    input.slug && input.slug.length > 0
      ? slugifyVietnamese(input.slug)
      : slugifyVietnamese(input.name);

  if (!slug) {
    throw new AppError(400, 'Không thể tạo slug hợp lệ cho sản phẩm.');
  }

  const conflict = await prisma.product.findFirst({
    where: {
      OR: [{ skuCode: input.skuCode }, { slug }],
    },
  });

  if (conflict) {
    throw new AppError(
      409,
      'Mã SKU hoặc slug sản phẩm đã tồn tại trong hệ thống.',
    );
  }

  const normalizedImages = normalizeProductImages(input.images);

  return prisma.product.create({
    data: {
      categoryId: input.categoryId,
      skuCode: input.skuCode,
      name: input.name,
      slug,
      price: input.price,
      stock: input.stock,
      description: input.description,
      color: input.color,
      canopyMaterial: input.canopyMaterial,
      frameMaterial: input.frameMaterial,
      dimensions: input.dimensions,
      weightGrams: input.weightGrams,
      status: input.status,
      ...(normalizedImages.length > 0
        ? { images: { create: normalizedImages } }
        : {}),
    },
    include: ADMIN_PRODUCT_INCLUDE,
  });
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

  const nextSku = input.skuCode ?? existing.skuCode;
  const nextSlug =
    input.slug !== undefined
      ? slugifyVietnamese(input.slug)
      : input.name !== undefined && input.slug === undefined
        ? existing.slug
        : existing.slug;

  if (!nextSlug) {
    throw new AppError(400, 'Slug sản phẩm không hợp lệ.');
  }

  const conflict = await prisma.product.findFirst({
    where: {
      id: { not: id },
      OR: [{ skuCode: nextSku }, { slug: nextSlug }],
    },
  });

  if (conflict) {
    throw new AppError(409, 'Mã SKU hoặc slug trùng với sản phẩm khác.');
  }

  return prisma.$transaction(async (tx) => {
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
        ...(input.skuCode !== undefined ? { skuCode: input.skuCode } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: nextSlug } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.stock !== undefined ? { stock: input.stock } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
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
}

export async function updateProductStock(id: string, stock: number) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy sản phẩm.');
  }

  return prisma.product.update({
    where: { id },
    data: { stock },
    include: ADMIN_PRODUCT_INCLUDE,
  });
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
      product,
    };
  }

  await prisma.product.delete({ where: { id } });
  return {
    mode: 'DELETED' as const,
    product: null,
  };
}
