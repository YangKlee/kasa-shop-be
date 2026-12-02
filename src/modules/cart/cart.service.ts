import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/errors';
import {
  calculateShippingTotals,
  FREE_SHIPPING_THRESHOLD,
  resolveThumbnailUrl,
} from '../../utils/orderHelpers';
import type { MergeCartInput } from './cart.schema';

type DbClient = Prisma.TransactionClient | typeof prisma;

async function ensureUserCart(db: DbClient, userId: string) {
  return db.cart.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export async function getCartView(userId: string) {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        orderBy: { addedAt: 'asc' },
        include: {
          product: {
            include: {
              category: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  status: true,
                },
              },
              images: {
                orderBy: { sortOrder: 'asc' },
              },
            },
          },
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    return {
      items: [],
      subtotal: 0,
      shippingFeePreview: 0,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      totalPreview: 0,
      totalQuantity: 0,
      hasIssues: false,
    };
  }

  let subtotal = 0;
  let totalQuantity = 0;
  let hasIssues = false;

  const items = cart.items.map((item) => {
    const product = item.product;
    const isProductActive =
      product.status === 'ACTIVE' && product.category.status === 'ACTIVE';
    const isInStock = product.stock > 0;
    const isAvailable = isProductActive && isInStock;
    const exceedsStock = item.quantity > product.stock;

    let issueMessage: string | null = null;
    if (!isProductActive) {
      issueMessage = 'Sản phẩm hiện đã ngừng kinh doanh.';
    } else if (!isInStock) {
      issueMessage = 'Sản phẩm đã hết hàng.';
    } else if (exceedsStock) {
      issueMessage = `Chỉ còn ${product.stock} sản phẩm trong kho.`;
    }

    if (!isAvailable || exceedsStock) {
      hasIssues = true;
    }

    const lineTotal = product.price * item.quantity;
    subtotal += lineTotal;
    totalQuantity += item.quantity;

    return {
      productId: product.id,
      quantity: item.quantity,
      lineTotal,
      isAvailable,
      exceedsStock,
      issueMessage,
      product: {
        id: product.id,
        skuCode: product.skuCode,
        name: product.name,
        slug: product.slug,
        price: product.price,
        stock: product.stock,
        status: product.status,
        thumbnailUrl: resolveThumbnailUrl(product.images),
        category: {
          id: product.category.id,
          name: product.category.name,
          slug: product.category.slug,
        },
      },
    };
  });

  const totals = calculateShippingTotals(subtotal);

  return {
    items,
    subtotal,
    shippingFeePreview: totals.shippingFee,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    totalPreview: totals.totalAmount,
    totalQuantity,
    hasIssues,
  };
}

export async function addCartItem(
  userId: string,
  productId: string,
  quantity: number,
) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { category: { select: { status: true } } },
  });

  if (!product || product.status !== 'ACTIVE' || product.category.status !== 'ACTIVE') {
    throw new AppError(404, 'Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.');
  }

  if (product.stock <= 0) {
    throw new AppError(400, 'Sản phẩm đã hết hàng.');
  }

  await prisma.$transaction(async (tx) => {
    const cart = await ensureUserCart(tx, userId);
    const existing = await tx.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId } },
    });

    const nextQuantity = (existing?.quantity ?? 0) + quantity;
    if (nextQuantity > product.stock) {
      throw new AppError(
        400,
        `Số lượng vượt quá tồn kho hiện có (còn ${product.stock} sản phẩm).`,
      );
    }

    await tx.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId } },
      create: { cartId: cart.id, productId, quantity },
      update: { quantity: nextQuantity },
    });
  });

  return getCartView(userId);
}

export async function updateCartItemQuantity(
  userId: string,
  productId: string,
  quantity: number,
) {
  const cart = await prisma.cart.findUnique({ where: { userId } });
  if (!cart) {
    return getCartView(userId);
  }

  const existing = await prisma.cartItem.findUnique({
    where: { cartId_productId: { cartId: cart.id, productId } },
  });

  if (!existing) {
    throw new AppError(404, 'Sản phẩm không có trong giỏ hàng.');
  }

  if (quantity <= 0) {
    await prisma.cartItem.delete({
      where: { id: existing.id },
    });
    return getCartView(userId);
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { category: { select: { status: true } } },
  });

  if (!product || product.status !== 'ACTIVE' || product.category.status !== 'ACTIVE') {
    throw new AppError(400, 'Sản phẩm hiện đã ngừng kinh doanh.');
  }

  if (quantity > product.stock) {
    throw new AppError(
      400,
      `Số lượng vượt quá tồn kho hiện có (còn ${product.stock} sản phẩm).`,
    );
  }

  await prisma.cartItem.update({
    where: { id: existing.id },
    data: { quantity },
  });

  return getCartView(userId);
}

export async function removeCartItem(userId: string, productId: string) {
  const cart = await prisma.cart.findUnique({ where: { userId } });
  if (cart) {
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id, productId },
    });
  }
  return getCartView(userId);
}

export async function clearUserCart(userId: string) {
  const cart = await prisma.cart.findUnique({ where: { userId } });
  if (cart) {
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });
  }
  return getCartView(userId);
}

export async function mergeGuestCart(
  userId: string,
  guestItems: MergeCartInput['items'],
) {
  const warnings: string[] = [];

  if (guestItems.length === 0) {
    return {
      cart: await getCartView(userId),
      warnings,
    };
  }

  const aggregated = new Map<string, number>();
  for (const item of guestItems) {
    aggregated.set(
      item.productId,
      (aggregated.get(item.productId) ?? 0) + item.quantity,
    );
  }

  const productIds = Array.from(aggregated.keys());
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: { category: { select: { status: true } } },
  });
  const productMap = new Map(products.map((p) => [p.id, p]));

  await prisma.$transaction(async (tx) => {
    const cart = await ensureUserCart(tx, userId);
    const existingItems = await tx.cartItem.findMany({
      where: { cartId: cart.id },
    });
    const existingMap = new Map(existingItems.map((i) => [i.productId, i]));

    for (const [productId, guestQty] of aggregated.entries()) {
      const product = productMap.get(productId);
      if (
        !product ||
        product.status !== 'ACTIVE' ||
        product.category.status !== 'ACTIVE'
      ) {
        warnings.push(
          'Một sản phẩm trong giỏ tạm đã ngừng kinh doanh và được bỏ qua.',
        );
        continue;
      }

      if (product.stock <= 0) {
        warnings.push(
          `Sản phẩm "${product.name}" đã hết hàng nên không thể gộp vào giỏ.`,
        );
        continue;
      }

      const currentQty = existingMap.get(productId)?.quantity ?? 0;
      const combinedQty = currentQty + guestQty;
      const finalQty = Math.min(combinedQty, product.stock);

      if (finalQty < combinedQty) {
        warnings.push(
          `Số lượng "${product.name}" được điều chỉnh về tối đa tồn kho (${product.stock}).`,
        );
      }

      await tx.cartItem.upsert({
        where: { cartId_productId: { cartId: cart.id, productId } },
        create: { cartId: cart.id, productId, quantity: finalQty },
        update: { quantity: finalQty },
      });
    }
  });

  return {
    cart: await getCartView(userId),
    warnings,
  };
}
