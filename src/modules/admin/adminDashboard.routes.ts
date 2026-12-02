import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import * as adminDashboardController from './adminDashboard.controller';

export const adminDashboardRouter = Router();

adminDashboardRouter.use(requireAuth, requireRole('ADMIN'));

adminDashboardRouter.get('/', adminDashboardController.getDashboardSummary);
