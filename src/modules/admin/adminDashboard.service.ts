import { prisma } from '../../config/prisma';

export const LOW_STOCK_THRESHOLD = 5;

function sumGroupedCounts(rows: Array<{ _count: { _all: number } }>): number {
  return rows.reduce((sum, row) => sum + row._count._all, 0);
}

function getGroupedCount<K extends string, F extends string>(
  rows: Array<{ _count: { _all: number } } & Record<F, K>>,
  field: F,
  value: K,
): number {
  return rows.find((row) => row[field] === value)?._count._all ?? 0;
}

export async function getAdminDashboardSummary() {
  const [
    revenueAgg,
    orderCounts,
    productCounts,
    lowStockCount,
    categoryCounts,
    userStatusCounts,
    userRoleCounts,
    recentOrders,
    lowStockProductsRaw,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: {
        status: { not: 'CANCELLED' },
        OR: [
          { status: 'COMPLETED' },
          { payment: { is: { status: 'PAID' } } },
        ],
      },
      _sum: { totalAmount: true },
    }),
    prisma.order.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.product.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.product.count({
      where: {
        status: 'ACTIVE',
        stock: { lte: LOW_STOCK_THRESHOLD },
      },
    }),
    prisma.category.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.user.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.user.groupBy({
      by: ['role'],
      _count: { _all: true },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        orderCode: true,
        recipientName: true,
        totalAmount: true,
        status: true,
        createdAt: true,
        payment: {
          select: {
            method: true,
            status: true,
          },
        },
        user: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    }),
    prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        stock: { lte: LOW_STOCK_THRESHOLD },
      },
      orderBy: [{ stock: 'asc' }, { updatedAt: 'desc' }],
      take: 8,
      select: {
        id: true,
        skuCode: true,
        name: true,
        stock: true,
        price: true,
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        images: {
          orderBy: [{ isThumbnail: 'desc' }, { sortOrder: 'asc' }],
          take: 1,
          select: {
            imageUrl: true,
          },
        },
      },
    }),
  ]);

  const lowStockProducts = lowStockProductsRaw.map((product) => ({
    id: product.id,
    skuCode: product.skuCode,
    name: product.name,
    stock: product.stock,
    price: product.price,
    category: product.category,
    thumbnailUrl: product.images[0]?.imageUrl ?? '',
  }));

  return {
    revenue: revenueAgg._sum.totalAmount ?? 0,
    orders: {
      total: sumGroupedCounts(orderCounts),
      pending: getGroupedCount(orderCounts, 'status', 'PENDING'),
      confirmed: getGroupedCount(orderCounts, 'status', 'CONFIRMED'),
      shipping: getGroupedCount(orderCounts, 'status', 'SHIPPING'),
      completed: getGroupedCount(orderCounts, 'status', 'COMPLETED'),
      cancelled: getGroupedCount(orderCounts, 'status', 'CANCELLED'),
    },
    products: {
      total: sumGroupedCounts(productCounts),
      active: getGroupedCount(productCounts, 'status', 'ACTIVE'),
      inactive: getGroupedCount(productCounts, 'status', 'INACTIVE'),
      lowStockCount,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
    },
    categories: {
      total: sumGroupedCounts(categoryCounts),
      active: getGroupedCount(categoryCounts, 'status', 'ACTIVE'),
    },
    users: {
      total: sumGroupedCounts(userStatusCounts),
      active: getGroupedCount(userStatusCounts, 'status', 'ACTIVE'),
      locked: getGroupedCount(userStatusCounts, 'status', 'LOCKED'),
      admins: getGroupedCount(userRoleCounts, 'role', 'ADMIN'),
      customers: getGroupedCount(userRoleCounts, 'role', 'CUSTOMER'),
    },
    recentOrders,
    lowStockProducts,
  };
}
