import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { parseOrThrow } from '../../utils/validation';
import {
  addCartItemSchema,
  mergeCartSchema,
  updateCartItemSchema,
} from './cart.schema';
import * as cartService from './cart.service';

export const getCart = asyncHandler(async (req: Request, res: Response) => {
  const cart = await cartService.getCartView(req.user!.id);
  sendSuccess(res, 200, 'Lấy giỏ hàng thành công.', cart);
});

export const addItem = asyncHandler(async (req: Request, res: Response) => {
  const input = parseOrThrow(addCartItemSchema, req.body);
  const cart = await cartService.addCartItem(
    req.user!.id,
    input.productId,
    input.quantity,
  );
  sendSuccess(res, 200, 'Đã thêm sản phẩm vào giỏ hàng.', cart);
});

export const updateItem = asyncHandler(async (req: Request, res: Response) => {
  const productId = String(req.params.productId ?? '').trim();
  const input = parseOrThrow(updateCartItemSchema, req.body);
  const cart = await cartService.updateCartItemQuantity(
    req.user!.id,
    productId,
    input.quantity,
  );
  sendSuccess(res, 200, 'Cập nhật giỏ hàng thành công.', cart);
});

export const removeItem = asyncHandler(async (req: Request, res: Response) => {
  const productId = String(req.params.productId ?? '').trim();
  const cart = await cartService.removeCartItem(req.user!.id, productId);
  sendSuccess(res, 200, 'Đã xóa sản phẩm khỏi giỏ hàng.', cart);
});

export const clearCart = asyncHandler(async (req: Request, res: Response) => {
  const cart = await cartService.clearUserCart(req.user!.id);
  sendSuccess(res, 200, 'Đã làm trống giỏ hàng.', cart);
});

export const mergeCart = asyncHandler(async (req: Request, res: Response) => {
  const input = parseOrThrow(mergeCartSchema, req.body);
  const result = await cartService.mergeGuestCart(req.user!.id, input.items);
  sendSuccess(res, 200, 'Đồng bộ giỏ hàng thành công.', result);
});
