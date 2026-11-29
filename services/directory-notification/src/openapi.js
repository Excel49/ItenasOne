export const openapi = {
  openapi: '3.1.0',
  info: { title: 'ITENAS ONE Directory & Notification Service', version: '1.0.0', description: 'Public campus directory, administrator directory management, and private in-app notifications.' },
  servers: [{ url: '/' }],
  paths: {
    '/directory/units': { get: { summary: 'List service units', responses: { 200: { description: 'Unit list' } } }, post: { summary: 'Create a service unit (ADM)', responses: { 201: { description: 'Created' } } } },
    '/directory/facilities': { get: { summary: 'Search facilities', responses: { 200: { description: 'Facility list' } } }, post: { summary: 'Create a facility (ADM)', responses: { 201: { description: 'Created' } } } },
    '/directory/facilities/{id}': { get: { summary: 'Get facility details and service guides', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 200: { description: 'Facility details' }, 404: { description: 'Not found' } } }, patch: { summary: 'Update a facility (ADM)', responses: { 200: { description: 'Updated' } } }, delete: { summary: 'Delete a facility (ADM)', responses: { 204: { description: 'Deleted' } } } },
    '/directory/facilities/{id}/guides': { get: { summary: 'List access guides', responses: { 200: { description: 'Guides' } } }, post: { summary: 'Add a guide (ADM)', responses: { 201: { description: 'Created' } } } },
    '/notifications': { get: { summary: 'List notifications for the signed-in user', responses: { 200: { description: 'Private notifications' }, 401: { description: 'Authentication required' } } } },
    '/notifications/{id}/read': { patch: { summary: 'Mark the signed-in user notification as read', responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } } } },
  },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
};
