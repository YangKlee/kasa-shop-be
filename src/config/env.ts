import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

export interface ResolveEnvFilesOptions {
  cwd?: string;
  argv?: string[];
  envVars?: NodeJS.ProcessEnv;
  existsSync?: (filePath: string) => boolean;
}

/**
 * Determine whether the process was started in development env mode.
 */
export function isDevelopmentEnvMode(
  argv: string[] = process.argv,
  envVars: NodeJS.ProcessEnv = process.env,
): boolean {
  return argv.includes('--env=development') || envVars.APP_ENV === 'development';
}

/**
 * Resolve existing env files in priority order (.env.development -> .env in dev mode, .env only in prod).
 */
export function resolveEnvFiles(options: ResolveEnvFilesOptions = {}): string[] {
  const cwd = options.cwd ?? process.cwd();
  const argv = options.argv ?? process.argv;
  const envVars = options.envVars ?? process.env;
  const existsSync = options.existsSync ?? fs.existsSync;

  const explicitEnvFile = envVars.ENV_FILE?.trim();
  const defaultEnvPath = path.resolve(cwd, '.env');

  let candidates: string[];
  if (explicitEnvFile) {
    candidates = [path.resolve(cwd, explicitEnvFile), defaultEnvPath];
  } else if (isDevelopmentEnvMode(argv, envVars)) {
    candidates = [path.resolve(cwd, '.env.development'), defaultEnvPath];
  } else {
    candidates = [defaultEnvPath];
  }

  const seen = new Set<string>();
  const resolved: string[] = [];
  for (const candidate of candidates) {
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    if (existsSync(candidate)) {
      resolved.push(candidate);
    }
  }
  return resolved;
}

/**
 * Load resolved env files in order without overriding earlier or already-set variables.
 */
export function loadEnvFiles(options: ResolveEnvFilesOptions = {}): string[] {
  const files = resolveEnvFiles(options);
  for (const filePath of files) {
    dotenv.config({ path: filePath, override: false });
  }
  return files;
}

loadEnvFiles();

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
