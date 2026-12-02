import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';
import { formatZodErrors } from '../utils/validation';

interface PrismaKnownLikeError {
  code?: string;
  meta?: { target?: unknown };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err instanceof ZodError) {
    const errors = formatZodErrors(err);
    return res.status(400).json({
      success: false,
      message: errors[0]?.message ?? 'Dữ liệu đầu vào không hợp lệ.',
      errors,
    });
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Kích thước tệp ảnh vượt quá giới hạn 5MB.'
        : 'Tải lên tệp ảnh thất bại.';
    return res.status(400).json({
      success: false,
      message,
    });
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as PrismaKnownLikeError).code === 'string'
  ) {
    const prismaErr = err as PrismaKnownLikeError;
    if (prismaErr.code === 'P2002') {
      return res.status(409).json({
        success: false,
        message: 'Dữ liệu đã tồn tại trong hệ thống (trùng giá trị duy nhất).',
      });
    }
    if (prismaErr.code === 'P2025') {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy bản ghi yêu cầu.',
      });
    }
  }

  console.error('[Unhandled Error]', err);
  return res.status(500).json({
    success: false,
    message: 'Đã xảy ra lỗi hệ thống trên máy chủ Kasa Shop.',
  });
}
