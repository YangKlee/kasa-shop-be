import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import * as adminOrdersController from './adminOrders.controller';

export const adminOrdersRouter = Router();

adminOrdersRouter.use(requireAuth, requireRole('ADMIN'));

adminOrdersRouter.get('/', adminOrdersController.listOrders);
adminOrdersRouter.get('/:id', adminOrdersController.getOrderDetail);
adminOrdersRouter.patch('/:id/status', adminOrdersController.updateOrderStatus);
adminOrdersRouter.patch(
  '/:id/payment',
  adminOrdersController.updateOrderPayment,
);
