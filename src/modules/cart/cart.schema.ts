import { z } from 'zod';

export const addCartItemSchema = z.object({
  productId: z
    .string({ required_error: 'Thiếu mã sản phẩm.' })
    .trim()
    .min(1, 'Thiếu mã sản phẩm.'),
  quantity: z.coerce
    .number()
    .int('Số lượng phải là số nguyên.')
    .min(1, 'Số lượng tối thiểu là 1.')
    .max(999, 'Số lượng tối đa là 999.')
    .default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce
    .number({ required_error: 'Vui lòng nhập số lượng.' })
    .int('Số lượng phải là số nguyên.')
    .min(0, 'Số lượng không được âm.')
    .max(999, 'Số lượng tối đa là 999.'),
});

export const mergeCartSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(999),
      }),
    )
    .max(100, 'Giỏ hàng tạm tối đa 100 dòng sản phẩm.'),
});

export type AddCartItemInput = z.output<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.output<typeof updateCartItemSchema>;
export type MergeCartInput = z.output<typeof mergeCartSchema>;
