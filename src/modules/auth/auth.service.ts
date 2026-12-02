import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Prisma, UserRole } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { PUBLIC_USER_SELECT } from '../../middlewares/auth';
import { AppError } from '../../utils/errors';
import {
  hashToken,
  parseDurationToMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import type { LoginInput, RegisterInput } from './auth.schema';

type DbClient = Prisma.TransactionClient | typeof prisma;

export async function issueTokensForUser(
  db: DbClient,
  userId: string,
  role: UserRole,
) {
  const jti = crypto.randomUUID();
  const accessToken = signAccessToken({ sub: userId, role });
  const refreshToken = signRefreshToken({ sub: userId, jti });
  const expiresAt = new Date(
    Date.now() + parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN),
  );

  await db.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt,
    },
  });

  return { accessToken, refreshToken };
}

export async function registerCustomer(input: RegisterInput) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'Email này đã được đăng ký trước đó.', [
      { field: 'email', message: 'Email này đã được sử dụng.' },
    ]);
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        phone: input.phone,
        defaultAddress: null,
        role: 'CUSTOMER',
        status: 'ACTIVE',
      },
      select: PUBLIC_USER_SELECT,
    });

    const tokens = await issueTokensForUser(tx, user.id, user.role);
    return { user, ...tokens };
  });
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user) {
    throw new AppError(401, 'Email hoặc mật khẩu không chính xác.');
  }

  const matched = await bcrypt.compare(input.password, user.passwordHash);
  if (!matched) {
    throw new AppError(401, 'Email hoặc mật khẩu không chính xác.');
  }

  if (user.status === 'LOCKED') {
    throw new AppError(403, 'Tài khoản của bạn đã bị khóa.');
  }

  const tokens = await issueTokensForUser(prisma, user.id, user.role);
  const { passwordHash: _ignored, ...publicUser } = user;
  return { user: publicUser, ...tokens };
}

export async function refreshAuthTokens(rawRefreshToken: string) {
  let payload: { sub: string; jti: string };
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError(401, 'Refresh token không hợp lệ hoặc đã hết hạn.');
  }

  const tokenHash = hashToken(rawRefreshToken);

  return prisma.$transaction(async (tx) => {
    const stored = await tx.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: PUBLIC_USER_SELECT,
        },
      },
    });

    if (
      !stored ||
      stored.userId !== payload.sub ||
      stored.revokedAt !== null ||
      stored.expiresAt <= new Date()
    ) {
      throw new AppError(401, 'Refresh token đã hết hạn hoặc đã bị thu hồi.');
    }

    if (stored.user.status === 'LOCKED') {
      await tx.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new AppError(403, 'Tài khoản của bạn đã bị khóa.');
    }

    const revoked = await tx.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (revoked.count !== 1) {
      throw new AppError(401, 'Refresh token đã được sử dụng trước đó.');
    }

    const tokens = await issueTokensForUser(
      tx,
      stored.user.id,
      stored.user.role,
    );
    return { user: stored.user, ...tokens };
  });
}

export async function logoutUser(rawRefreshToken?: string) {
  if (!rawRefreshToken) {
    return;
  }

  await prisma.refreshToken.updateMany({
    where: {
      tokenHash: hashToken(rawRefreshToken),
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
}
