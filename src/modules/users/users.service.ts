import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { PUBLIC_USER_SELECT } from '../../middlewares/auth';
import { AppError } from '../../utils/errors';
import { issueTokensForUser } from '../auth/auth.service';
import type { ChangePasswordInput, UpdateProfileInput } from './users.schema';

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw new AppError(404, 'Không tìm thấy thông tin người dùng.');
  }

  return user;
}

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  const normalizedAddress =
    input.defaultAddress && input.defaultAddress.trim().length > 0
      ? input.defaultAddress.trim()
      : null;

  return prisma.user.update({
    where: { id: userId },
    data: {
      fullName: input.fullName,
      phone: input.phone,
      defaultAddress: normalizedAddress,
    },
    select: PUBLIC_USER_SELECT,
  });
}

export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new AppError(404, 'Không tìm thấy tài khoản.');
  }

  const matched = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!matched) {
    throw new AppError(400, 'Mật khẩu hiện tại không chính xác.', [
      { field: 'currentPassword', message: 'Mật khẩu hiện tại không đúng.' },
    ]);
  }

  const nextHash = await bcrypt.hash(input.newPassword, 10);

  return prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash: nextHash },
    });

    await tx.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    const tokens = await issueTokensForUser(tx, user.id, user.role);
    return tokens;
  });
}
