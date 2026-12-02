import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { parseOrThrow } from '../../utils/validation';
import {
  loginSchema,
  logoutSchema,
  refreshSchema,
  registerSchema,
} from './auth.schema';
import * as authService from './auth.service';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const input = parseOrThrow(registerSchema, req.body);
  const result = await authService.registerCustomer(input);
  sendSuccess(res, 201, 'Đăng ký tài khoản thành công.', result);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const input = parseOrThrow(loginSchema, req.body);
  const result = await authService.loginUser(input);
  sendSuccess(res, 200, 'Đăng nhập thành công.', result);
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const input = parseOrThrow(refreshSchema, req.body);
  const result = await authService.refreshAuthTokens(input.refreshToken);
  sendSuccess(res, 200, 'Làm mới phiên đăng nhập thành công.', result);
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const input = parseOrThrow(logoutSchema, req.body ?? {});
  await authService.logoutUser(input.refreshToken);
  sendSuccess(res, 200, 'Đăng xuất thành công.', null);
});
