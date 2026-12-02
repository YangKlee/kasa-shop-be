import type { NextFunction, Request, Response } from 'express';
import type { UserRole, UserStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/errors';
import { verifyAccessToken } from '../utils/jwt';

export const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  defaultAddress: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  defaultAddress: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const requireAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Vui lòng đăng nhập để tiếp tục.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Token xác thực không hợp lệ.');
    }

    let payload: { sub: string; role: UserRole };
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError(
        401,
        'Phiên đăng nhập đã hết hạn hoặc token không hợp lệ.',
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: PUBLIC_USER_SELECT,
    });

    if (!user) {
      throw new AppError(401, 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.');
    }

    if (user.status === 'LOCKED') {
      throw new AppError(403, 'Tài khoản của bạn đã bị khóa.');
    }

    req.user = user;
    next();
  },
);

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'Vui lòng đăng nhập để tiếp tục.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(403, 'Bạn không có quyền thực hiện thao tác này.'),
      );
    }
    return next();
  };
}
