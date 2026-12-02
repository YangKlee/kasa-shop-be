import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';
import {
  calculateShippingTotals,
  formatOrderResponse,
  resolveThumbnailUrl,
  restoreOrderStockTx,
} from '../../utils/orderHelpers';
import { getCartView } from '../cart/cart.service';
import type {
  CreateOrderInput,
  ListUserOrdersQueryInput,
} from './orders.schema';

function generateOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `KS-${y}${m}${d}-${suffix}`;
}

export async function previewCheckout(userId: string) {
  const [user, cart] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        fullName: true,
        phone: true,
        defaultAddress: true,
      },
    }),
    getCartView(userId),
  ]);

  if (!user) {
    throw new AppError(404, 'Không tìm thấy thông tin khách hàng.');
  }

  if (cart.items.length === 0) {
    throw new AppError(400, 'Giỏ hàng của bạn đang trống.');
  }

  if (cart.hasIssues) {
    const firstIssue = cart.items.find((i) => !i.isAvailable || i.exceedsStock);
    throw new AppError(
      400,
      firstIssue?.issueMessage ??
        'Giỏ hàng có sản phẩm hết hàng hoặc vượt quá tồn kho.',
    );
  }

  const totals = calculateShippingTotals(cart.subtotal);

  return {
    items: cart.items.map((item) => ({
      productId: item.productId,
      skuCode: item.product.skuCode,
      name: item.product.name,
      slug: item.product.slug,
      unitPrice: item.product.price,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
      thumbnailUrl: item.product.thumbnailUrl,
    })),
    subtotalAmount: totals.subtotalAmount,
    shippingFee: totals.shippingFee,
    totalAmount: totals.totalAmount,
    defaultRecipient: {
      recipientName: user.fullName,
      recipientPhone: user.phone,
      shippingAddress: user.defaultAddress ?? '',
    },
  };
}

export async function createOrder(userId: string, input: CreateOrderInput) {
  const order = await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: { select: { status: true } },
                images: { orderBy: { sortOrder: 'asc' } },
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new AppError(400, 'Giỏ hàng của bạn đang trống.');
    }

    // Sort by productId ascending to avoid lock-order deadlocks across concurrent checkouts
    const sortedItems = [...cart.items].sort((a, b) =>
      a.productId.localeCompare(b.productId),
    );

    let subtotalAmount = 0;
    const orderItemsData: Array<{
      productId: string;
      productNameSnapshot: string;
      thumbnailSnapshot: string;
      unitPriceSnapshot: number;
      quantity: number;
      lineTotal: number;
    }> = [];

    for (const item of sortedItems) {
      if (
        item.product.status !== 'ACTIVE' ||
        item.product.category.status !== 'ACTIVE'
      ) {
        throw new AppError(
          409,
          `Sản phẩm "${item.product.name}" đã ngừng kinh doanh.`,
        );
      }

      const updated = await tx.product.updateMany({
        where: {
          id: item.productId,
          status: 'ACTIVE',
          category: { status: 'ACTIVE' },
          stock: { gte: item.quantity },
        },
        data: {
          stock: { decrement: item.quantity },
        },
      });

      if (updated.count !== 1) {
        throw new AppError(
          409,
          `Sản phẩm "${item.product.name}" không đủ tồn kho khả dụng.`,
        );
      }

      const lineTotal = item.product.price * item.quantity;
      subtotalAmount += lineTotal;

      orderItemsData.push({
        productId: item.product.id,
        productNameSnapshot: item.product.name,
        thumbnailSnapshot: resolveThumbnailUrl(item.product.images),
        unitPriceSnapshot: item.product.price,
        quantity: item.quantity,
        lineTotal,
      });
    }

    const totals = calculateShippingTotals(subtotalAmount);
    const orderCode = generateOrderCode();
    const cleanNote =
      input.note && input.note.trim().length > 0 ? input.note.trim() : null;

    const created = await tx.order.create({
      data: {
        orderCode,
        userId,
        recipientName: input.recipientName,
        recipientPhone: input.recipientPhone,
        shippingAddress: input.shippingAddress,
        note: cleanNote,
        subtotalAmount: totals.subtotalAmount,
        shippingFee: totals.shippingFee,
        totalAmount: totals.totalAmount,
        status: 'PENDING',
        items: {
          create: orderItemsData,
        },
        payment: {
          create: {
            method: input.paymentMethod,
            status: 'UNPAID',
            amount: totals.totalAmount,
            transferReference:
              input.paymentMethod === 'BANK_TRANSFER'
                ? `KASA ${orderCode}`
                : null,
          },
        },
      },
      include: {
        items: true,
        payment: true,
      },
    });

    await tx.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    return created;
  });

  return formatOrderResponse(order);
}

export async function getUserOrders(
  userId: string,
  query: ListUserOrdersQueryInput,
) {
  const where: Prisma.OrderWhereInput = {
    userId,
    ...(query.status !== 'ALL' ? { status: query.status } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [totalItems, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
      include: {
        items: true,
        payment: true,
      },
    }),
  ]);

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);

  return {
    items: orders.map(formatOrderResponse),
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages,
    },
  };
}

export async function getUserOrderById(userId: string, orderId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: {
      items: true,
      payment: true,
    },
  });

  if (!order) {
    throw new AppError(404, 'Không tìm thấy đơn hàng.');
  }

  return formatOrderResponse(order);
}

export async function confirmBankTransfer(userId: string, orderId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: {
      items: true,
      payment: true,
    },
  });

  if (!order || !order.payment) {
    throw new AppError(404, 'Không tìm thấy đơn hàng.');
  }

  if (order.status !== 'PENDING') {
    throw new AppError(
      400,
      'Chỉ có thể xác nhận chuyển khoản khi đơn hàng đang ở trạng thái Chờ xác nhận.',
    );
  }

  if (order.payment.method !== 'BANK_TRANSFER') {
    throw new AppError(
      400,
      'Đơn hàng không sử dụng phương thức chuyển khoản ngân hàng.',
    );
  }

  if (order.payment.status !== 'UNPAID') {
    throw new AppError(
      409,
      'Thanh toán của đơn hàng đã được xác nhận trước đó.',
    );
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      payment: {
        update: {
          status: 'PENDING_VERIFICATION',
          customerConfirmedAt: new Date(),
        },
      },
    },
    include: {
      items: true,
      payment: true,
    },
  });

  return formatOrderResponse(updated);
}

export async function cancelUserOrder(
  userId: string,
  orderId: string,
  reason?: string,
) {
  const cleanReason =
    reason && reason.trim().length > 0
      ? reason.trim()
      : 'Khách hàng yêu cầu hủy đơn';

  const cancelled = await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findFirst({
      where: { id: orderId, userId },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new AppError(404, 'Không tìm thấy đơn hàng.');
    }

    const updated = await tx.order.updateMany({
      where: {
        id: orderId,
        userId,
        status: 'PENDING',
      },
      data: {
        status: 'CANCELLED',
        cancelReason: cleanReason,
        cancelledAt: new Date(),
      },
    });

    if (updated.count !== 1) {
      throw new AppError(
        400,
        'Chỉ có thể hủy đơn hàng khi đang ở trạng thái Chờ xác nhận.',
      );
    }

    await restoreOrderStockTx(tx, orderId);

    return tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        items: true,
        payment: true,
      },
    });
  });

  return formatOrderResponse(cancelled);
}
