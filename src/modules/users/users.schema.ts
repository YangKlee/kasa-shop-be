import { z } from 'zod';
import { passwordSchema, phoneSchema } from '../../utils/validation';

export const updateProfileSchema = z.object({
  fullName: z
    .string({ required_error: 'Vui lòng nhập họ tên.' })
    .trim()
    .min(2, 'Họ tên phải có từ 2 đến 100 ký tự.')
    .max(100, 'Họ tên phải có từ 2 đến 100 ký tự.'),
  phone: phoneSchema,
  defaultAddress: z
    .string()
    .trim()
    .max(255, 'Địa chỉ mặc định tối đa 255 ký tự.')
    .nullable()
    .optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Vui lòng nhập mật khẩu hiện tại.' })
      .min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
    newPassword: passwordSchema,
    confirmNewPassword: z.string({
      required_error: 'Vui lòng xác nhận mật khẩu mới.',
    }),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    path: ['confirmNewPassword'],
    message: 'Xác nhận mật khẩu mới không khớp.',
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
