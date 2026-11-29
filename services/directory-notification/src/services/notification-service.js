import { ApiError } from '../http/errors.js';
import { notificationRepository } from '../repositories/notification-repository.js';

export const notificationService = {
  async list(user, query) {
    const limit = query.limit === undefined ? 25 : Number(query.limit);
    const offset = query.offset === undefined ? 0 : Number(query.offset);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'limit must be 1–100 and offset must be nonnegative');
    }
    return { items: await notificationRepository.list(user.id, limit, offset), limit, offset };
  },
  async markRead(id, user) {
    const result = await notificationRepository.markRead(id, user.id);
    if (!result) throw new ApiError(404, 'NOT_FOUND', 'Notification was not found');
    return result;
  },
  create: (body) => notificationRepository.create(body),
};
