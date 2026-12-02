import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { parseOrThrow } from '../../utils/validation';
import {
  cancelOrderSchema,
  createOrderSchema,
  listUserOrdersQuerySchema,
} from './orders.schema';
import * as ordersService from './orders.service';

export const preview = asyncHandler(async (req: Request, res: Response) => {
  const result = await ordersService.previewCheckout(req.user!.id);
  sendSuccess(res, 200, 'Kiểm tra thông tin đặt hàng thành công.', result);
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const input = parseOrThrow(createOrderSchema, req.body);
  const order = await ordersService.createOrder(req.user!.id, input);
  sendSuccess(res, 201, 'Đặt hàng thành công.', order);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const query = parseOrThrow(listUserOrdersQuerySchema, req.query);
  const result = await ordersService.getUserOrders(req.user!.id, query);
  sendSuccess(res, 200, 'Lấy danh sách đơn hàng thành công.', result);
});

export const getDetail = asyncHandler(async (req: Request, res: Response) => {
  const orderId = String(req.params.id ?? '').trim();
  const order = await ordersService.getUserOrderById(req.user!.id, orderId);
  sendSuccess(res, 200, 'Lấy chi tiết đơn hàng thành công.', order);
});

export const confirmTransfer = asyncHandler(
  async (req: Request, res: Response) => {
    const orderId = String(req.params.id ?? '').trim();
    const order = await ordersService.confirmBankTransfer(
      req.user!.id,
      orderId,
    );
    sendSuccess(
      res,
      200,
      'Đã ghi nhận xác nhận chuyển khoản của bạn. Quản trị viên sẽ kiểm tra sớm.',
      order,
    );
  },
);

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const orderId = String(req.params.id ?? '').trim();
  const input = parseOrThrow(cancelOrderSchema, req.body ?? {});
  const order = await ordersService.cancelUserOrder(
    req.user!.id,
    orderId,
    input.reason,
  );
  sendSuccess(
    res,
    200,
    'Đã hủy đơn hàng và hoàn lại tồn kho sản phẩm.',
    order,
  );
});
