import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import * as adminUsersController from './adminUsers.controller';

export const adminUsersRouter = Router();

adminUsersRouter.use(requireAuth, requireRole('ADMIN'));

adminUsersRouter.get('/', adminUsersController.listUsers);
adminUsersRouter.post('/', adminUsersController.createUser);
adminUsersRouter.patch('/:id', adminUsersController.updateUserProfile);
adminUsersRouter.patch(
  '/:id/password',
  adminUsersController.resetUserPassword,
);
adminUsersRouter.patch('/:id/role', adminUsersController.updateUserRole);
adminUsersRouter.patch('/:id/status', adminUsersController.updateUserStatus);
