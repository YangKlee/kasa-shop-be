import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { parseOrThrow } from '../../utils/validation';
import { changePasswordSchema, updateProfileSchema } from './users.schema';
import * as usersService from './users.service';

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await usersService.getProfile(req.user!.id);
  sendSuccess(res, 200, 'Lấy thông tin tài khoản thành công.', user);
});

export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const input = parseOrThrow(updateProfileSchema, req.body);
  const updated = await usersService.updateProfile(req.user!.id, input);
  sendSuccess(res, 200, 'Cập nhật hồ sơ thành công.', updated);
});

export const changeMyPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const input = parseOrThrow(changePasswordSchema, req.body);
    const tokens = await usersService.changePassword(req.user!.id, input);
    sendSuccess(res, 200, 'Đổi mật khẩu thành công.', tokens);
  },
);
