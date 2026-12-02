import type { OrderStatus, PaymentStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';
import {
  formatOrderResponse,
  restoreOrderStockTx,
} from '../../utils/orderHelpers';
import type {
  AdminOrdersQueryInput,
  AdminUpdateOrderStatusInput,
} from './adminOrders.schema';

const ADMIN_ORDER_INCLUDE = {
  user: {
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
    },
  },
  items: true,
  payment: true,
};

const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPING', 'CANCELLED'],
  SHIPPING: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export async function listAdminOrders(query: AdminOrdersQueryInput) {
  const where: Prisma.OrderWhereInput = {};

  if (query.status !== 'ALL') {
    where.status = query.status;
  }

  if (query.paymentStatus !== 'ALL' || query.paymentMethod !== 'ALL') {
    where.payment = {
      ...(query.paymentStatus !== 'ALL' ? { status: query.paymentStatus } : {}),
      ...(query.paymentMethod !== 'ALL' ? { method: query.paymentMethod } : {}),
    };
  }

  if (query.keyword && query.keyword.length > 0) {
    where.OR = [
      { orderCode: { contains: query.keyword } },
      { recipientName: { contains: query.keyword } },
      { recipientPhone: { contains: query.keyword } },
      { user: { email: { contains: query.keyword } } },
      { user: { fullName: { contains: query.keyword } } },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [totalItems, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
      include: ADMIN_ORDER_INCLUDE,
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

export async function getAdminOrderById(id: string) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: ADMIN_ORDER_INCLUDE,
  });

  if (!order) {
    throw new AppError(404, 'Không tìm thấy đơn hàng.');
  }

  return formatOrderResponse(order);
}

export async function updateAdminOrderStatus(
  id: string,
  input: AdminUpdateOrderStatusInput,
) {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new AppError(404, 'Không tìm thấy đơn hàng.');
    }

    const allowedNext = VALID_ORDER_TRANSITIONS[existing.status] ?? [];
    if (!allowedNext.includes(input.status)) {
      throw new AppError(
        400,
        `Không thể chuyển đơn hàng từ trạng thái ${existing.status} sang ${input.status}.`,
      );
    }

    if (input.status === 'CANCELLED') {
      const cleanReason =
        input.cancelReason && input.cancelReason.trim().length > 0
          ? input.cancelReason.trim()
          : 'Quản trị viên hủy đơn hàng';

      const res = await tx.order.updateMany({
        where: {
          id,
          status: { in: ['PENDING', 'CONFIRMED'] },
        },
        data: {
          status: 'CANCELLED',
          cancelReason: cleanReason,
          cancelledAt: new Date(),
        },
      });

      if (res.count !== 1) {
        throw new AppError(
          409,
          'Trạng thái đơn hàng vừa thay đổi, vui lòng tải lại.',
        );
      }

      await restoreOrderStockTx(tx, id);
    } else {
      const res = await tx.order.updateMany({
        where: {
          id,
          status: existing.status,
        },
        data: {
          status: input.status,
        },
      });

      if (res.count !== 1) {
        throw new AppError(
          409,
          'Trạng thái đơn hàng vừa thay đổi, vui lòng tải lại.',
        );
      }
    }

    return tx.order.findUniqueOrThrow({
      where: { id },
      include: ADMIN_ORDER_INCLUDE,
    });
  });

  return formatOrderResponse(updated);
}

export async function updateAdminOrderPayment(
  id: string,
  nextStatus: Extract<PaymentStatus, 'PAID' | 'REFUNDED'>,
) {
  const existing = await prisma.order.findUnique({
    where: { id },
    include: ADMIN_ORDER_INCLUDE,
  });

  if (!existing || !existing.payment) {
    throw new AppError(404, 'Không tìm thấy đơn hàng.');
  }

  if (nextStatus === 'PAID') {
    if (existing.status === 'CANCELLED') {
      throw new AppError(
        400,
        'Không thể xác nhận thanh toán cho đơn hàng đã hủy.',
      );
    }

    if (existing.payment.method === 'BANK_TRANSFER') {
      if (existing.payment.status !== 'PENDING_VERIFICATION') {
        throw new AppError(
          400,
          'Đơn chuyển khoản chỉ được duyệt PAID khi khách đã xác nhận chuyển khoản (PENDING_VERIFICATION).',
        );
      }
    } else if (existing.payment.method === 'COD') {
      if (existing.payment.status !== 'UNPAID') {
        throw new AppError(
          400,
          'Đơn COD chỉ được xác nhận đã thu tiền khi đang ở trạng thái UNPAID.',
        );
      }
    }

    const updated = await prisma.order.update({
      where: { id },
      data: {
        payment: {
          update: {
            status: 'PAID',
            paidAt: new Date(),
          },
        },
      },
      include: ADMIN_ORDER_INCLUDE,
    });

    return formatOrderResponse(updated);
  }

  if (existing.status !== 'CANCELLED' || existing.payment.status !== 'PAID') {
    throw new AppError(
      400,
      'Chỉ có thể hoàn tiền (REFUNDED) cho đơn hàng đã hủy và đã thanh toán trước đó.',
    );
  }

  const updated = await prisma.order.update({
    where: { id },
    data: {
      payment: {
        update: {
          status: 'REFUNDED',
        },
      },
    },
    include: ADMIN_ORDER_INCLUDE,
  });

  return formatOrderResponse(updated);
}
