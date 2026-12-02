import { Router } from 'express';
import * as catalogController from './catalog.controller';

export const catalogRouter = Router();

catalogRouter.get('/categories', catalogController.listCategories);
catalogRouter.get('/products', catalogController.listProducts);
catalogRouter.get('/products/:slug', catalogController.getProductDetail);
