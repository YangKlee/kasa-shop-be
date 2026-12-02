import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { parseOrThrow } from '../../utils/validation';
import { productQuerySchema } from './catalog.schema';
import * as catalogService from './catalog.service';

export const listCategories = asyncHandler(
  async (_req: Request, res: Response) => {
    const categories = await catalogService.getActiveCategories();
    sendSuccess(res, 200, 'Lấy danh sách danh mục thành công.', categories);
  },
);

export const listProducts = asyncHandler(
  async (req: Request, res: Response) => {
    const query = parseOrThrow(productQuerySchema, req.query);
    const result = await catalogService.queryProducts(query);
    sendSuccess(res, 200, 'Lấy danh sách sản phẩm thành công.', result);
  },
);

export const getProductDetail = asyncHandler(
  async (req: Request, res: Response) => {
    const slug = String(req.params.slug ?? '').trim();
    const result = await catalogService.getProductBySlug(slug);
    sendSuccess(res, 200, 'Lấy chi tiết sản phẩm thành công.', result);
  },
);
