import { z } from 'zod';
import { phoneSchema } from '../../utils/validation';

export const createOrderSchema = z.object({
  recipientName: z
    .string({ required_error: 'Vui lòng nhập tên người nhận.' })
    .trim()
    .min(2, 'Tên người nhận phải có ít nhất 2 ký tự.')
    .max(100, 'Tên người nhận tối đa 100 ký tự.'),
  recipientPhone: phoneSchema,
  shippingAddress: z
    .string({ required_error: 'Vui lòng nhập địa chỉ giao hàng.' })
    .trim()
    .min(5, 'Địa chỉ giao hàng quá ngắn (tối thiểu 5 ký tự).')
    .max(255, 'Địa chỉ giao hàng tối đa 255 ký tự.'),
  note: z
    .string()
    .trim()
    .max(500, 'Ghi chú tối đa 500 ký tự.')
    .nullable()
    .optional(),
  paymentMethod: z.enum(['COD', 'BANK_TRANSFER'], {
    required_error: 'Vui lòng chọn phương thức thanh toán.',
  }),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(500, 'Lý do hủy tối đa 500 ký tự.').optional(),
});

export const listUserOrdersQuerySchema = z.object({
  status: z
    .enum([
      'ALL',
      'PENDING',
      'CONFIRMED',
      'SHIPPING',
      'COMPLETED',
      'CANCELLED',
    ])
    .default('ALL'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateOrderInput = z.output<typeof createOrderSchema>;
export type ListUserOrdersQueryInput = z.output<typeof listUserOrdersQuerySchema>;
