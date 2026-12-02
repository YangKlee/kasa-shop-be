import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { parseOrThrow } from '../../utils/validation';
import {
  adminOrdersQuerySchema,
  adminUpdateOrderStatusSchema,
  adminUpdatePaymentStatusSchema,
} from './adminOrders.schema';
import * as adminOrdersService from './adminOrders.service';

export const listOrders = asyncHandler(async (req: Request, res: Response) => {
  const query = parseOrThrow(adminOrdersQuerySchema, req.query);
  const result = await adminOrdersService.listAdminOrders(query);
  sendSuccess(res, 200, 'Lấy danh sách đơn hàng quản trị thành công.', result);
});

export const getOrderDetail = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const order = await adminOrdersService.getAdminOrderById(id);
    sendSuccess(res, 200, 'Lấy chi tiết đơn hàng thành công.', order);
  },
);

export const updateOrderStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const input = parseOrThrow(adminUpdateOrderStatusSchema, req.body);
    const order = await adminOrdersService.updateAdminOrderStatus(id, input);
    sendSuccess(res, 200, 'Cập nhật trạng thái đơn hàng thành công.', order);
  },
);

export const updateOrderPayment = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const input = parseOrThrow(adminUpdatePaymentStatusSchema, req.body);
    const order = await adminOrdersService.updateAdminOrderPayment(
      id,
      input.status,
    );
    sendSuccess(
      res,
      200,
      'Cập nhật trạng thái thanh toán đơn hàng thành công.',
      order,
    );
  },
);
