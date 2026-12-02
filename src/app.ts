import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import { adminDashboardRouter } from './modules/admin/adminDashboard.routes';
import { adminGoodsRouter } from './modules/admin/adminGoods.routes';
import { adminOrdersRouter } from './modules/admin/adminOrders.routes';
import { adminUsersRouter } from './modules/admin/adminUsers.routes';
import { adminUploadsRouter } from './modules/admin/uploads.routes';
import { authRouter } from './modules/auth/auth.routes';
import { cartRouter } from './modules/cart/cart.routes';
import { catalogRouter } from './modules/catalog/catalog.routes';
import { ordersRouter } from './modules/orders/orders.routes';
import { usersRouter } from './modules/users/users.routes';
import { AppError } from './utils/errors';
import { sendSuccess } from './utils/response';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const allowedOrigins = env.CORS_ORIGIN.split(/[,;]/)
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(
    cors({
      origin:
        allowedOrigins.length === 0 || allowedOrigins.includes('*')
          ? true
          : allowedOrigins,
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  app.use('/uploads', express.static(uploadsDir));

  const apiV1 = Router();
  apiV1.get('/health', (_req, res) => {
    sendSuccess(res, 200, 'Máy chủ Kasa Shop đang hoạt động.', {
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  apiV1.use('/auth', authRouter);
  apiV1.use('/users', usersRouter);
  apiV1.use('/', catalogRouter);
  apiV1.use('/cart', cartRouter);
  apiV1.use('/orders', ordersRouter);
  apiV1.use('/admin/dashboard', adminDashboardRouter);
  apiV1.use('/admin/uploads', adminUploadsRouter);
  apiV1.use('/admin/orders', adminOrdersRouter);
  apiV1.use('/admin/users', adminUsersRouter);
  apiV1.use('/admin', adminGoodsRouter);

  app.use('/api/v1', apiV1);

  app.use((_req, _res, next) => {
    next(new AppError(404, 'Đường dẫn API không tồn tại.'));
  });

  app.use(errorHandler);
  return app;
}
