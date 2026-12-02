import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import * as cartController from './cart.controller';

export const cartRouter = Router();

cartRouter.use(requireAuth);

cartRouter.get('/', cartController.getCart);
cartRouter.delete('/', cartController.clearCart);
cartRouter.post('/items', cartController.addItem);
cartRouter.patch('/items/:productId', cartController.updateItem);
cartRouter.delete('/items/:productId', cartController.removeItem);
cartRouter.post('/merge', cartController.mergeCart);
