import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL là bắt buộc.')
    .default('mysql://root:@localhost:3306/kasa_shop'),
  TEST_DATABASE_URL: z
    .string()
    .default('mysql://root:@localhost:3306/kasa_shop_test'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16, 'JWT_ACCESS_SECRET phải có ít nhất 16 ký tự.')
    .default('kasa-shop-dev-access-secret-min-16-chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16, 'JWT_REFRESH_SECRET phải có ít nhất 16 ký tự.')
    .default('kasa-shop-dev-refresh-secret-min-16-chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  BANK_NAME: z.string().default('Vietcombank (Mock)'),
  BANK_ACCOUNT_NUMBER: z.string().default('1028889999'),
  BANK_ACCOUNT_HOLDER: z.string().default('CONG TY TNHH KASA SHOP'),
  ADMIN_EMAIL: z.string().optional().default(''),
  ADMIN_PASSWORD: z.string().optional().default(''),
  ADMIN_FULL_NAME: z.string().optional().default('Quản trị viên Kasa Shop'),
  ADMIN_PHONE: z.string().optional().default('0901234567'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Cấu hình biến môi trường không hợp lệ:', parsed.error.flatten());
  process.exit(1);
}

export const env = parsed.data;
