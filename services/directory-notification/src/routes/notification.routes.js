import { Router } from 'express';
import { asyncRoute } from '../http/errors.js';
import { requireUser } from '../http/internal-auth.js';
import { notificationService } from '../services/notification-service.js';
import { directoryService } from '../services/directory-service.js';
import { notificationCreateSchema } from '../validators/directory.js';

export const notificationRouter = Router();
export const notificationInternalRouter = Router();
notificationRouter.get('/', requireUser, asyncRoute(async (req, res) => res.json(await notificationService.list(req.user, req.query))));
notificationRouter.patch('/:id/read', requireUser, asyncRoute(async (req, res) => res.json(await notificationService.markRead(req.params.id, req.user))));
notificationInternalRouter.post('/notifications', asyncRoute(async (req, res) => res.status(201).json(await notificationService.create(notificationCreateSchema.parse(req.body)))));
notificationInternalRouter.get('/units/:id', asyncRoute(async (req, res) => {
  const unit = await directoryService.getUnit(req.params.id, 'ADM');
  res.json({ id: unit.id, nama: unit.nama, exists: true });
}));
