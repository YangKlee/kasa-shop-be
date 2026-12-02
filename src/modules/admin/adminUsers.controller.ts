import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { parseOrThrow } from '../../utils/validation';
import {
  adminCreateUserSchema,
  adminUpdateUserRoleSchema,
  adminUpdateUserStatusSchema,
  adminUsersQuerySchema,
} from './adminUsers.schema';
import * as adminUsersService from './adminUsers.service';

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const query = parseOrThrow(adminUsersQuerySchema, req.query);
  const result = await adminUsersService.listAdminUsers(query);
  sendSuccess(res, 200, 'Lấy danh sách người dùng thành công.', result);
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const input = parseOrThrow(adminCreateUserSchema, req.body);
  const user = await adminUsersService.createAdminUser(input);
  sendSuccess(res, 201, 'Tạo tài khoản người dùng thành công.', user);
});

export const updateUserRole = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const input = parseOrThrow(adminUpdateUserRoleSchema, req.body);
    const user = await adminUsersService.updateAdminUserRole(
      req.user!.id,
      id,
      input.role,
    );
    sendSuccess(res, 200, 'Cập nhật vai trò người dùng thành công.', user);
  },
);

export const updateUserStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const input = parseOrThrow(adminUpdateUserStatusSchema, req.body);
    const user = await adminUsersService.updateAdminUserStatus(
      req.user!.id,
      id,
      input.status,
    );
    sendSuccess(res, 200, 'Cập nhật trạng thái tài khoản thành công.', user);
  },
);
