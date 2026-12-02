import { z } from 'zod';
import { AppError, type FieldError } from './errors';

export const VN_PHONE_REGEX = /^0\d{9,10}$/;
export const PASSWORD_STRENGTH_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

export const emailSchema = z
  .string({ required_error: 'Vui lòng nhập email.' })
  .trim()
  .toLowerCase()
  .email('Địa chỉ email không hợp lệ.')
  .max(191, 'Email tối đa 191 ký tự.');

export const passwordSchema = z
  .string({ required_error: 'Vui lòng nhập mật khẩu.' })
  .min(8, 'Mật khẩu phải từ 8 đến 64 ký tự.')
  .max(64, 'Mật khẩu phải từ 8 đến 64 ký tự.')
  .regex(
    PASSWORD_STRENGTH_REGEX,
    'Mật khẩu phải có ít nhất 1 chữ cái và 1 chữ số.',
  );

export const phoneSchema = z
  .string({ required_error: 'Vui lòng nhập số điện thoại.' })
  .trim()
  .regex(
    VN_PHONE_REGEX,
    'Số điện thoại Việt Nam phải gồm 10–11 chữ số và bắt đầu bằng 0.',
  );

export function formatZodErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

export function parseOrThrow<S extends z.ZodTypeAny>(
  schema: S,
  data: unknown,
): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const errors = formatZodErrors(result.error);
    throw new AppError(
      400,
      errors[0]?.message ?? 'Dữ liệu đầu vào không hợp lệ.',
      errors,
    );
  }
  return result.data;
}

export function slugifyVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
