import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { AppError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads/products');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] ?? '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      cb(
        new AppError(
          400,
          'Định dạng ảnh không hợp lệ. Chỉ chấp nhận JPG, PNG hoặc WebP.',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

export const adminUploadsRouter = Router();

adminUploadsRouter.use(requireAuth, requireRole('ADMIN'));

adminUploadsRouter.post(
  '/products',
  upload.single('image'),
  (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError(400, 'Vui lòng chọn tệp ảnh để tải lên.');
    }

    sendSuccess(res, 201, 'Tải ảnh sản phẩm lên thành công.', {
      imageUrl: `/uploads/products/${req.file.filename}`,
      filename: req.file.filename,
      size: req.file.size,
      mimeType: req.file.mimetype,
    });
  },
);
