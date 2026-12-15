import { Router } from 'express';
import { asyncRoute } from '../http/errors.js';
import { requireAdmin, requireUser } from '../http/internal-auth.js';
import { directoryService } from '../services/directory-service.js';
import { catalogSchemas, facilityCreateSchema, facilityUpdateSchema, guideCreateSchema, unitCreateSchema, unitUpdateSchema } from '../validators/directory.js';

export const directoryRouter = Router();

const parse = (schema, body) => schema.parse(body);

directoryRouter.get('/units', asyncRoute(async (req, res) => res.json(await directoryService.listUnits(req.query, req.get('x-user-role')))));
directoryRouter.get('/units/:id', asyncRoute(async (req, res) => res.json(await directoryService.getUnit(req.params.id, req.get('x-user-role')))));
directoryRouter.post('/units', requireUser, requireAdmin, asyncRoute(async (req, res) => res.status(201).json(await directoryService.createUnit(parse(unitCreateSchema, req.body)))));
directoryRouter.patch('/units/:id', requireUser, requireAdmin, asyncRoute(async (req, res) => res.json(await directoryService.updateUnit(req.params.id, parse(unitUpdateSchema, req.body)))));
directoryRouter.delete('/units/:id', requireUser, requireAdmin, asyncRoute(async (req, res) => { await directoryService.deleteUnit(req.params.id); res.status(204).end(); }));

directoryRouter.get('/facilities', asyncRoute(async (req, res) => res.json(await directoryService.listFacilities(req.query, req.get('x-user-role')))));
directoryRouter.get('/facilities/:id', asyncRoute(async (req, res) => res.json(await directoryService.getFacility(req.params.id, req.get('x-user-role')))));
directoryRouter.post('/facilities', requireUser, requireAdmin, asyncRoute(async (req, res) => res.status(201).json(await directoryService.createFacility(parse(facilityCreateSchema, req.body)))));
directoryRouter.patch('/facilities/:id', requireUser, requireAdmin, asyncRoute(async (req, res) => res.json(await directoryService.updateFacility(req.params.id, parse(facilityUpdateSchema, req.body)))));
directoryRouter.delete('/facilities/:id', requireUser, requireAdmin, asyncRoute(async (req, res) => { await directoryService.deleteFacility(req.params.id); res.status(204).end(); }));

directoryRouter.get('/facilities/:id/guides', asyncRoute(async (req, res) => res.json(await directoryService.listGuides(req.params.id, req.get('x-user-role')))));
directoryRouter.post('/facilities/:id/guides', requireUser, requireAdmin, asyncRoute(async (req, res) => res.status(201).json(await directoryService.createGuide(req.params.id, parse(guideCreateSchema, req.body), req.get('x-user-role')))));

for (const [resource, schema] of Object.entries(catalogSchemas)) {
  directoryRouter.get(`/${resource}`, asyncRoute(async (req, res) => res.json(await directoryService.listCatalog(resource, req.query, req.get('x-user-role')))));
  directoryRouter.get(`/${resource}/:id`, asyncRoute(async (req, res) => res.json(await directoryService.getCatalog(resource, req.params.id, req.get('x-user-role')))));
  directoryRouter.post(`/${resource}`, requireUser, requireAdmin, asyncRoute(async (req, res) => res.status(201).json(await directoryService.createCatalog(resource, parse(schema, req.body)))));
  directoryRouter.patch(`/${resource}/:id`, requireUser, requireAdmin, asyncRoute(async (req, res) => res.json(await directoryService.updateCatalog(resource, req.params.id, parse(schema.partial().refine((body) => Object.keys(body).length > 0, 'At least one field must be provided'), req.body)))));
  directoryRouter.delete(`/${resource}/:id`, requireUser, requireAdmin, asyncRoute(async (req, res) => { await directoryService.deleteCatalog(resource, req.params.id); res.status(204).end(); }));
}
