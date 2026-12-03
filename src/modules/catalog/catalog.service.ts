import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';
import {
  formatProductColors,
  type ProductColorValue,
} from '../../utils/productColors';
import type { ProductQueryInput } from './catalog.schema';

const PRODUCT_PUBLIC_INCLUDE = {
  category: {
    select: {
      id: true,
      code: true,
      name: true,
      slug: true,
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
};

function serializePublicProduct<
  T extends { colors: ReadonlyArray<{ color: ProductColorValue }> },
>(product: T) {
  return {
    ...product,
    colors: formatProductColors(product.colors),
  };
}

export async function getActiveCategories() {
  const categories = await prisma.category.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { name: 'asc' },
    include: {
      _count: {
        select: {
          products: {
            where: { status: 'ACTIVE' },
          },
        },
      },
    },
  });

  return categories.map(({ _count, ...cat }) => ({
    ...cat,
    activeProductCount: _count.products,
  }));
}

export async function queryProducts(query: ProductQueryInput) {
  const where: Prisma.ProductWhereInput = {
    status: 'ACTIVE',
    category: {
      status: 'ACTIVE',
      ...(query.category ? { slug: query.category } : {}),
    },
  };

  if (query.keyword && query.keyword.length > 0) {
    where.OR = [
      { name: { contains: query.keyword } },
      { skuCode: { contains: query.keyword } },
    ];
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.price = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  const selectedColors = Array.from(
    new Set([
      ...(query.colors ?? []),
      ...(query.color ? [query.color] : []),
    ]),
  );
  if (selectedColors.length > 0) {
    where.AND = selectedColors.map((color) => ({
      colors: { some: { color } },
    }));
  }

  const selectedCanopyMaterials = Array.from(
    new Set([
      ...(query.canopyMaterials ?? []),
      ...(query.canopyMaterial ? [query.canopyMaterial] : []),
    ]),
  );
  if (selectedCanopyMaterials.length > 0) {
    where.canopyMaterial = { in: selectedCanopyMaterials };
  }

  const selectedFrameMaterials = Array.from(
    new Set([
      ...(query.frameMaterials ?? []),
      ...(query.frameMaterial ? [query.frameMaterial] : []),
    ]),
  );
  if (selectedFrameMaterials.length > 0) {
    where.frameMaterial = { in: selectedFrameMaterials };
  }

  let orderBy: Prisma.ProductOrderByWithRelationInput[];
  if (query.sort === 'price_asc') {
    orderBy = [{ price: 'asc' }, { createdAt: 'desc' }];
  } else if (query.sort === 'price_desc') {
    orderBy = [{ price: 'desc' }, { createdAt: 'desc' }];
  } else {
    orderBy = [{ createdAt: 'desc' }];
  }

  const skip = (query.page - 1) * query.limit;

  const [totalItems, items, priceAgg] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      include: PRODUCT_PUBLIC_INCLUDE,
    }),
    prisma.product.aggregate({
      where: {
        status: 'ACTIVE',
        category: { status: 'ACTIVE' },
      },
      _max: { price: true },
    }),
  ]);

  const DEFAULT_MAX_PRICE = 1_000_000;
  const PRICE_STEP_ROUNDING = 100_000;
  const rawMaxPrice = priceAgg._max.price ?? 0;
  const maxPrice =
    rawMaxPrice > DEFAULT_MAX_PRICE
      ? Math.ceil(rawMaxPrice / PRICE_STEP_ROUNDING) * PRICE_STEP_ROUNDING
      : DEFAULT_MAX_PRICE;

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);

  return {
    items: items.map(serializePublicProduct),
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages,
    },
    priceRange: {
      min: 0,
      max: maxPrice,
    },
  };
}

export async function getProductBySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      status: 'ACTIVE',
      category: { status: 'ACTIVE' },
    },
    include: PRODUCT_PUBLIC_INCLUDE,
  });

  if (!product) {
    throw new AppError(404, 'Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.');
  }

  const relatedProducts = await prisma.product.findMany({
    where: {
      id: { not: product.id },
      categoryId: product.categoryId,
      status: 'ACTIVE',
      category: { status: 'ACTIVE' },
    },
    orderBy: { createdAt: 'desc' },
    take: 4,
    include: PRODUCT_PUBLIC_INCLUDE,
  });

  return {
    product: serializePublicProduct(product),
    relatedProducts: relatedProducts.map(serializePublicProduct),
  };
}
