import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { getAdminDashboardSummary } from './adminDashboard.service';

export const getDashboardSummary = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await getAdminDashboardSummary();
    sendSuccess(res, 200, 'Lấy tổng quan quản trị thành công.', data);
  },
);
