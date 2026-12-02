import { z } from 'zod';
import {
  emailSchema,
  passwordSchema,
  phoneSchema,
} from '../../utils/validation';

export const adminUsersQuerySchema = z.object({
  keyword: z.string().trim().optional(),
  role: z.enum(['ALL', 'ADMIN', 'CUSTOMER']).default('ALL'),
  status: z.enum(['ALL', 'ACTIVE', 'LOCKED']).default('ALL'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminCreateUserSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string({
      required_error: 'Vui lòng xác nhận mật khẩu.',
    }),
    fullName: z
      .string({ required_error: 'Vui lòng nhập họ tên.' })
      .trim()
      .min(2, 'Họ tên phải có từ 2 đến 100 ký tự.')
      .max(100, 'Họ tên tối đa 100 ký tự.'),
    phone: phoneSchema,
    role: z.enum(['ADMIN', 'CUSTOMER']).default('CUSTOMER'),
    defaultAddress: z
      .string()
      .trim()
      .max(255, 'Địa chỉ mặc định tối đa 255 ký tự.')
      .nullable()
      .optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu xác nhận không khớp.',
  });

export const adminUpdateUserRoleSchema = z.object({
  role: z.enum(['ADMIN', 'CUSTOMER'], {
    required_error: 'Vui lòng chọn vai trò.',
  }),
});

export const adminUpdateUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'LOCKED'], {
    required_error: 'Vui lòng chọn trạng thái tài khoản.',
  }),
});

export const adminUpdateUserProfileSchema = z.object({
  fullName: z
    .string({ required_error: 'Vui lòng nhập họ tên.' })
    .trim()
    .min(2, 'Họ tên phải có từ 2 đến 100 ký tự.')
    .max(100, 'Họ tên tối đa 100 ký tự.'),
  phone: phoneSchema,
  defaultAddress: z
    .string()
    .trim()
    .max(255, 'Địa chỉ mặc định tối đa 255 ký tự.')
    .nullable()
    .optional(),
});

export const adminResetUserPasswordSchema = z
  .object({
    newPassword: passwordSchema,
    confirmNewPassword: z.string({
      required_error: 'Vui lòng xác nhận mật khẩu mới.',
    }),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    path: ['confirmNewPassword'],
    message: 'Xác nhận mật khẩu mới không khớp.',
  });

export type AdminUsersQueryInput = z.output<typeof adminUsersQuerySchema>;
export type AdminCreateUserInput = z.output<typeof adminCreateUserSchema>;
export type AdminUpdateUserProfileInput = z.output<
  typeof adminUpdateUserProfileSchema
>;
export type AdminResetUserPasswordInput = z.output<
  typeof adminResetUserPasswordSchema
>;
