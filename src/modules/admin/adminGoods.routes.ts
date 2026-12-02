import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import * as adminGoodsController from './adminGoods.controller';

export const adminGoodsRouter = Router();

adminGoodsRouter.use(requireAuth, requireRole('ADMIN'));

adminGoodsRouter.get('/categories', adminGoodsController.listCategories);
adminGoodsRouter.post('/categories', adminGoodsController.createCategory);
adminGoodsRouter.patch('/categories/:id', adminGoodsController.updateCategory);
adminGoodsRouter.delete('/categories/:id', adminGoodsController.deleteCategory);

adminGoodsRouter.get('/products', adminGoodsController.listProducts);
adminGoodsRouter.post('/products', adminGoodsController.createProduct);
adminGoodsRouter.patch('/products/:id', adminGoodsController.updateProduct);
adminGoodsRouter.patch(
  '/products/:id/stock',
  adminGoodsController.updateProductStock,
);
adminGoodsRouter.delete('/products/:id', adminGoodsController.deleteProduct);
