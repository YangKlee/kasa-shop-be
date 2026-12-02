import bcrypt from 'bcryptjs';
import type { Prisma, UserRole, UserStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { PUBLIC_USER_SELECT } from '../../middlewares/auth';
import { AppError } from '../../utils/errors';
import type {
  AdminCreateUserInput,
  AdminUpdateUserProfileInput,
  AdminUsersQueryInput,
} from './adminUsers.schema';

const ADMIN_USER_SELECT = {
  ...PUBLIC_USER_SELECT,
  _count: {
    select: { orders: true },
  },
} as const;

export async function listAdminUsers(query: AdminUsersQueryInput) {
  const where: Prisma.UserWhereInput = {};

  if (query.role !== 'ALL') {
    where.role = query.role;
  }

  if (query.status !== 'ALL') {
    where.status = query.status;
  }

  if (query.keyword && query.keyword.length > 0) {
    where.OR = [
      { email: { contains: query.keyword } },
      { fullName: { contains: query.keyword } },
      { phone: { contains: query.keyword } },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [totalItems, items] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
      select: ADMIN_USER_SELECT,
    }),
  ]);

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages,
    },
  };
}

export async function createAdminUser(input: AdminCreateUserInput) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'Email này đã tồn tại trong hệ thống.');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const normalizedAddress =
    input.defaultAddress && input.defaultAddress.trim().length > 0
      ? input.defaultAddress.trim()
      : null;

  return prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      phone: input.phone,
      defaultAddress: normalizedAddress,
      role: input.role,
      status: 'ACTIVE',
    },
    select: ADMIN_USER_SELECT,
  });
}

export async function updateAdminUserRole(
  actorUserId: string,
  targetUserId: string,
  nextRole: UserRole,
) {
  if (actorUserId === targetUserId && nextRole !== 'ADMIN') {
    throw new AppError(
      400,
      'Không thể tự hạ quyền tài khoản của chính mình.',
    );
  }

  return prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, role: true, status: true },
    });

    if (!target) {
      throw new AppError(404, 'Không tìm thấy tài khoản người dùng.');
    }

    if (
      target.role === 'ADMIN' &&
      target.status === 'ACTIVE' &&
      nextRole !== 'ADMIN'
    ) {
      const activeAdminCount = await tx.user.count({
        where: { role: 'ADMIN', status: 'ACTIVE' },
      });
      if (activeAdminCount <= 1) {
        throw new AppError(
          400,
          'Không thể hạ quyền quản trị viên đang hoạt động cuối cùng trong hệ thống.',
        );
      }
    }

    return tx.user.update({
      where: { id: targetUserId },
      data: { role: nextRole },
      select: ADMIN_USER_SELECT,
    });
  });
}

export async function updateAdminUserStatus(
  actorUserId: string,
  targetUserId: string,
  nextStatus: UserStatus,
) {
  if (actorUserId === targetUserId && nextStatus === 'LOCKED') {
    throw new AppError(400, 'Không thể tự khóa tài khoản của chính mình.');
  }

  return prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, role: true, status: true },
    });

    if (!target) {
      throw new AppError(404, 'Không tìm thấy tài khoản người dùng.');
    }

    if (
      target.role === 'ADMIN' &&
      target.status === 'ACTIVE' &&
      nextStatus === 'LOCKED'
    ) {
      const activeAdminCount = await tx.user.count({
        where: { role: 'ADMIN', status: 'ACTIVE' },
      });
      if (activeAdminCount <= 1) {
        throw new AppError(
          400,
          'Không thể khóa quản trị viên đang hoạt động cuối cùng trong hệ thống.',
        );
      }
    }

    const updated = await tx.user.update({
      where: { id: targetUserId },
      data: { status: nextStatus },
      select: ADMIN_USER_SELECT,
    });

    if (nextStatus === 'LOCKED') {
      await tx.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return updated;
  });
}

export async function updateAdminUserProfile(
  targetUserId: string,
  input: AdminUpdateUserProfileInput,
) {
  const existing = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'Không tìm thấy tài khoản người dùng.');
  }

  const normalizedAddress =
    input.defaultAddress && input.defaultAddress.trim().length > 0
      ? input.defaultAddress.trim()
      : null;

  return prisma.user.update({
    where: { id: targetUserId },
    data: {
      fullName: input.fullName,
      phone: input.phone,
      defaultAddress: normalizedAddress,
    },
    select: ADMIN_USER_SELECT,
  });
}

export async function resetAdminUserPassword(
  actorUserId: string,
  targetUserId: string,
  newPassword: string,
) {
  if (actorUserId === targetUserId) {
    throw new AppError(
      400,
      'Không thể tự đặt lại mật khẩu của chính mình tại trang quản trị. Vui lòng sử dụng mục Đổi mật khẩu trong Hồ sơ cá nhân.',
    );
  }

  const existing = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'Không tìm thấy tài khoản người dùng.');
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: targetUserId },
      data: { passwordHash },
      select: ADMIN_USER_SELECT,
    });

    await tx.refreshToken.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return updated;
  });
}
