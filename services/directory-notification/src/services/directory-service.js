import { randomUUID } from 'node:crypto';
import { ApiError } from '../http/errors.js';
import { directoryRepository } from '../repositories/directory-repository.js';

function parseUuid(value) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'A valid UUID is required');
  }
  return value;
}

function paging(query) {
  const limit = query.limit === undefined ? 25 : Number(query.limit);
  const offset = query.offset === undefined ? 0 : Number(query.offset);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'limit must be 1–100 and offset must be nonnegative');
  }
  return { limit, offset };
}

export const directoryService = {
  listUnits: (query) => directoryRepository.listUnits(paging(query)),
  async getUnit(id) {
    const result = await directoryRepository.getUnit(parseUuid(id));
    if (!result) throw new ApiError(404, 'NOT_FOUND', 'Service unit was not found');
    return result;
  },
  createUnit: (body) => directoryRepository.createUnit(body),
  async updateUnit(id, body) {
    const result = await directoryRepository.updateUnit(parseUuid(id), body);
    if (!result) throw new ApiError(404, 'NOT_FOUND', 'Service unit was not found');
    return result;
  },
  async deleteUnit(id) {
    if (!await directoryRepository.deleteUnit(parseUuid(id))) throw new ApiError(404, 'NOT_FOUND', 'Service unit was not found');
  },
  listFacilities(query) {
    const { limit, offset } = paging(query);
    const q = query.q?.trim();
    if (query.q !== undefined && (!q || q.length > 120)) throw new ApiError(400, 'VALIDATION_ERROR', 'q must contain 1–120 characters');
    return directoryRepository.listFacilities({ q, unitId: query.unit_id ? parseUuid(query.unit_id) : undefined, limit, offset });
  },
  async getFacility(id) {
    const result = await directoryRepository.getFacility(parseUuid(id));
    if (!result) throw new ApiError(404, 'NOT_FOUND', 'Facility was not found');
    return result;
  },
  createFacility: (body) => directoryRepository.createFacility(body),
  async updateFacility(id, body) {
    const result = await directoryRepository.updateFacility(parseUuid(id), body);
    if (!result) throw new ApiError(404, 'NOT_FOUND', 'Facility was not found');
    return result;
  },
  async deleteFacility(id) {
    if (!await directoryRepository.deleteFacility(parseUuid(id))) throw new ApiError(404, 'NOT_FOUND', 'Facility was not found');
  },
  async listGuides(facilityId) {
    const id = parseUuid(facilityId);
    await this.getFacility(id);
    return directoryRepository.listGuides(id);
  },
  async createGuide(facilityId, body) {
    const id = parseUuid(facilityId);
    await this.getFacility(id);
    return directoryRepository.createGuide(id, body);
  },
  newId: () => randomUUID(),
};
