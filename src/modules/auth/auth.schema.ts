import { z } from 'zod';
import {
  emailSchema,
  passwordSchema,
  phoneSchema,
} from '../../utils/validation';

export const registerSchema = z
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
      .max(100, 'Họ tên phải có từ 2 đến 100 ký tự.'),
    phone: phoneSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu xác nhận không khớp.',
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ required_error: 'Vui lòng nhập mật khẩu.' })
    .min(1, 'Vui lòng nhập mật khẩu.'),
});

export const refreshSchema = z.object({
  refreshToken: z
    .string({ required_error: 'Thiếu refresh token.' })
    .trim()
    .min(1, 'Thiếu refresh token.'),
});

export const logoutSchema = z.object({
  refreshToken: z.string().trim().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
