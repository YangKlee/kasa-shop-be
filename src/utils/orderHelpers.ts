import type { Order, OrderItem, Payment, Prisma } from '@prisma/client';
import { env } from '../config/env';

export const SHIPPING_FEE = 30_000;
export const FREE_SHIPPING_THRESHOLD = 500_000;
export const DEFAULT_NO_IMAGE_URL = '/images/products/no-image.svg';

export function calculateShippingTotals(subtotalAmount: number) {
  const shippingFee =
    subtotalAmount <= 0
      ? 0
      : subtotalAmount >= FREE_SHIPPING_THRESHOLD
        ? 0
        : SHIPPING_FEE;

  return {
    subtotalAmount,
    shippingFee,
    totalAmount: subtotalAmount + shippingFee,
  };
}

export function resolveThumbnailUrl(
  images?: Array<{ imageUrl: string; isThumbnail: boolean; sortOrder: number }>,
): string {
  if (!images || images.length === 0) {
    return DEFAULT_NO_IMAGE_URL;
  }
  const sorted = [...images].sort((a, b) => a.sortOrder - b.sortOrder);
  const thumb = sorted.find((img) => img.isThumbnail);
  return thumb?.imageUrl ?? sorted[0].imageUrl;
}

export function buildBankTransferInfo(orderCode: string, amount: number) {
  return {
    bankName: env.BANK_NAME,
    accountNumber: env.BANK_ACCOUNT_NUMBER,
    accountHolder: env.BANK_ACCOUNT_HOLDER,
    transferContent: `KASA ${orderCode}`,
    amount,
  };
}

export type OrderWithDetails = Order & {
  items: OrderItem[];
  payment: Payment | null;
};

export function formatOrderResponse<T extends OrderWithDetails>(order: T) {
  const bankTransferInfo =
    order.payment?.method === 'BANK_TRANSFER'
      ? buildBankTransferInfo(order.orderCode, order.totalAmount)
      : null;

  return {
    ...order,
    bankTransferInfo,
  };
}

export async function restoreOrderStockTx(
  tx: Prisma.TransactionClient,
  orderId: string,
) {
  const orderItems = await tx.orderItem.findMany({
    where: { orderId },
    orderBy: { productId: 'asc' },
    select: { productId: true, quantity: true },
  });

  for (const item of orderItems) {
    await tx.product.update({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });
  }
}
