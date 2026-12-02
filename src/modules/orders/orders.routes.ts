import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import * as ordersController from './orders.controller';

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

ordersRouter.get('/preview', ordersController.preview);
ordersRouter.post('/', ordersController.create);
ordersRouter.get('/', ordersController.list);
ordersRouter.get('/:id', ordersController.getDetail);
ordersRouter.post('/:id/confirm-transfer', ordersController.confirmTransfer);
ordersRouter.post('/:id/cancel', ordersController.cancel);
