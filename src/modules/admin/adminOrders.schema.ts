import { z } from 'zod';

export const adminOrdersQuerySchema = z.object({
  keyword: z.string().trim().optional(),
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
  paymentStatus: z
    .enum(['ALL', 'UNPAID', 'PENDING_VERIFICATION', 'PAID', 'REFUNDED'])
    .default('ALL'),
  paymentMethod: z.enum(['ALL', 'COD', 'BANK_TRANSFER']).default('ALL'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminUpdateOrderStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'SHIPPING', 'COMPLETED', 'CANCELLED'], {
    required_error: 'Vui lòng chọn trạng thái mới.',
  }),
  cancelReason: z
    .string()
    .trim()
    .max(500, 'Lý do hủy tối đa 500 ký tự.')
    .optional(),
});

export const adminUpdatePaymentStatusSchema = z.object({
  status: z.enum(['PAID', 'REFUNDED'], {
    required_error: 'Vui lòng chọn trạng thái thanh toán.',
  }),
});

export type AdminOrdersQueryInput = z.output<typeof adminOrdersQuerySchema>;
export type AdminUpdateOrderStatusInput = z.output<
  typeof adminUpdateOrderStatusSchema
>;
export type AdminUpdatePaymentStatusInput = z.output<
  typeof adminUpdatePaymentStatusSchema
>;
