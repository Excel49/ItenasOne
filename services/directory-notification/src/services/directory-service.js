import { randomUUID } from 'node:crypto';
import { ApiError } from '../http/errors.js';
import { directoryRepository } from '../repositories/directory-repository.js';
import { catalogRepository, catalogResourceNames } from '../repositories/catalog-repository.js';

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
  listUnits: (query, role) => directoryRepository.listUnits({ ...paging(query), includeInactive: role === 'ADM' && query.include_inactive === 'true' }),
  async getUnit(id, role) {
    const result = await directoryRepository.getUnit(parseUuid(id));
    if (!result || (!result.is_active && role !== 'ADM')) throw new ApiError(404, 'NOT_FOUND', 'Service unit was not found');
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
  listFacilities(query, role) {
    const { limit, offset } = paging(query);
    const q = query.q?.trim();
    if (query.q !== undefined && (!q || q.length > 120)) throw new ApiError(400, 'VALIDATION_ERROR', 'q must contain 1–120 characters');
    const uuid = (key) => query[key] ? parseUuid(query[key]) : undefined;
    return directoryRepository.listFacilities({ q, unitId: uuid('unit_id'), facultyId: uuid('faculty_id'), programId: uuid('program_id'), buildingId: uuid('building_id'), category: query.category?.trim(), includeInactive: role === 'ADM' && query.include_inactive === 'true', limit, offset });
  },
  async getFacility(id, role) {
    const result = await directoryRepository.getFacility(parseUuid(id));
    if (!result || (!result.is_active && role !== 'ADM')) throw new ApiError(404, 'NOT_FOUND', 'Facility was not found');
    return result;
  },
  async createFacility(body) {
    const normalized = await this.normalizeFacilityRelations(body);
    return directoryRepository.createFacility(normalized);
  },
  async updateFacility(id, body) {
    const key = parseUuid(id);
    const current = await directoryRepository.getFacility(key);
    if (!current) throw new ApiError(404, 'NOT_FOUND', 'Facility was not found');
    const normalized = await this.normalizeFacilityRelations(body, current);
    const result = await directoryRepository.updateFacility(key, normalized);
    if (!result) throw new ApiError(404, 'NOT_FOUND', 'Facility was not found');
    return result;
  },
  async deleteFacility(id) {
    if (!await directoryRepository.deleteFacility(parseUuid(id))) throw new ApiError(404, 'NOT_FOUND', 'Facility was not found');
  },
  async normalizeFacilityRelations(body, current = {}) {
    const merged = { ...current, ...body };
    if (!merged.study_program_id) return body;
    const program = await catalogRepository.get('programs', merged.study_program_id);
    if (!program || !program.is_active) throw new ApiError(400, 'VALIDATION_ERROR', 'An active related study program is required');
    if (body.faculty_id && body.faculty_id !== program.faculty_id) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'The selected faculty does not own the selected study program');
    }
    return { ...body, faculty_id: program.faculty_id };
  },
  async listGuides(facilityId, role) {
    const id = parseUuid(facilityId);
    await this.getFacility(id, role);
    return directoryRepository.listGuides(id);
  },
  async createGuide(facilityId, body, role) {
    const id = parseUuid(facilityId);
    await this.getFacility(id, role);
    return directoryRepository.createGuide(id, body);
  },
  async listCatalog(resource, query, role) {
    if (!catalogResourceNames.includes(resource)) throw new ApiError(404, 'NOT_FOUND', 'Directory catalog was not found');
    return catalogRepository.list(resource, {
      includeInactive: role === 'ADM' && query.include_inactive === 'true',
      facultyId: query.faculty_id ? parseUuid(query.faculty_id) : undefined,
      programId: query.program_id ? parseUuid(query.program_id) : undefined,
      buildingId: query.building_id ? parseUuid(query.building_id) : undefined,
    });
  },
  async getCatalog(resource, id, role) {
    if (!catalogResourceNames.includes(resource)) throw new ApiError(404, 'NOT_FOUND', 'Directory catalog was not found');
    const result = await catalogRepository.get(resource, parseUuid(id));
    if (!result || (!result.is_active && role !== 'ADM')) throw new ApiError(404, 'NOT_FOUND', 'Directory entry was not found');
    return result;
  },
  async createCatalog(resource, body) {
    if (!catalogResourceNames.includes(resource)) throw new ApiError(404, 'NOT_FOUND', 'Directory catalog was not found');
    await this.validateCatalogRelations(resource, body);
    return catalogRepository.create(resource, body);
  },
  async updateCatalog(resource, id, body) {
    if (!catalogResourceNames.includes(resource)) throw new ApiError(404, 'NOT_FOUND', 'Directory catalog was not found');
    const key = parseUuid(id);
    const current = await catalogRepository.get(resource, key);
    if (!current) throw new ApiError(404, 'NOT_FOUND', 'Directory entry was not found');
    await this.validateCatalogRelations(resource, body, current);
    const result = await catalogRepository.update(resource, key, body);
    if (!result) throw new ApiError(404, 'NOT_FOUND', 'Directory entry was not found');
    return result;
  },
  async validateCatalogRelations(resource, body, current = {}) {
    const merged = { ...current, ...body };
    const activeReference = async (name, id, label) => {
      if (!id) return;
      const row = await catalogRepository.get(name, id);
      if (!row || !row.is_active) throw new ApiError(400, 'VALIDATION_ERROR', `An active related ${label} is required`);
    };
    if (resource === 'programs') {
      await activeReference('faculties', merged.faculty_id, 'faculty');
      await activeReference('buildings', merged.building_id, 'building');
    }
    if (resource === 'laboratories') {
      await activeReference('programs', merged.study_program_id, 'study program');
      await activeReference('buildings', merged.building_id, 'building');
    }
  },
  async deleteCatalog(resource, id) {
    if (!catalogResourceNames.includes(resource)) throw new ApiError(404, 'NOT_FOUND', 'Directory catalog was not found');
    if (!await catalogRepository.remove(resource, parseUuid(id))) throw new ApiError(404, 'NOT_FOUND', 'Directory entry was not found');
  },
  newId: () => randomUUID(),
};
