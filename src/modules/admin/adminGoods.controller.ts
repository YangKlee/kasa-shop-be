import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { parseOrThrow } from '../../utils/validation';
import {
  adminCategoryQuerySchema,
  adminProductQuerySchema,
  createCategorySchema,
  createProductSchema,
  updateCategorySchema,
  updateProductSchema,
  updateProductStockSchema,
} from './adminGoods.schema';
import * as adminGoodsService from './adminGoods.service';

export const listCategories = asyncHandler(
  async (req: Request, res: Response) => {
    const query = parseOrThrow(adminCategoryQuerySchema, req.query);
    const categories = await adminGoodsService.listCategories(query);
    sendSuccess(res, 200, 'Lấy danh sách danh mục quản trị thành công.', categories);
  },
);

export const createCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const input = parseOrThrow(createCategorySchema, req.body);
    const category = await adminGoodsService.createCategory(input);
    sendSuccess(res, 201, 'Tạo danh mục thành công.', category);
  },
);

export const updateCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const input = parseOrThrow(updateCategorySchema, req.body);
    const category = await adminGoodsService.updateCategory(id, input);
    sendSuccess(res, 200, 'Cập nhật danh mục thành công.', category);
  },
);

export const deleteCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const result = await adminGoodsService.deleteCategory(id);
    const message =
      result.mode === 'DEACTIVATED'
        ? 'Danh mục đã có sản phẩm liên kết nên được chuyển sang Ngừng sử dụng (INACTIVE).'
        : 'Đã xóa danh mục vĩnh viễn.';
    sendSuccess(res, 200, message, result);
  },
);

export const listProducts = asyncHandler(
  async (req: Request, res: Response) => {
    const query = parseOrThrow(adminProductQuerySchema, req.query);
    const result = await adminGoodsService.listProducts(query);
    sendSuccess(res, 200, 'Lấy danh sách sản phẩm quản trị thành công.', result);
  },
);

export const createProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const input = parseOrThrow(createProductSchema, req.body);
    const product = await adminGoodsService.createProduct(input);
    sendSuccess(res, 201, 'Tạo sản phẩm thành công.', product);
  },
);

export const updateProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const input = parseOrThrow(updateProductSchema, req.body);
    const product = await adminGoodsService.updateProduct(id, input);
    sendSuccess(res, 200, 'Cập nhật sản phẩm thành công.', product);
  },
);

export const updateProductStock = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const input = parseOrThrow(updateProductStockSchema, req.body);
    const product = await adminGoodsService.updateProductStock(id, input.stock);
    sendSuccess(res, 200, 'Cập nhật tồn kho thành công.', product);
  },
);

export const deleteProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const result = await adminGoodsService.deleteProduct(id);
    const message =
      result.mode === 'DEACTIVATED'
        ? 'Sản phẩm đã phát sinh trong đơn hàng nên được chuyển sang Ngừng kinh doanh (INACTIVE).'
        : 'Đã xóa sản phẩm vĩnh viễn.';
    sendSuccess(res, 200, message, result);
  },
);
