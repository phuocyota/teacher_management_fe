import { api } from './api';

const groupPath = (groupId) => `/user-groups/group/${groupId}`;

export const userGroups = {
  forUser: (userId, signal) => api.get(`/user-groups/user/${userId}`, { signal }),
  members: (groupId, signal) => api.get(`${groupPath(groupId)}/members`, { signal }),
  add: (groupId, userIds) => api.post(`${groupPath(groupId)}/members`, {
    users: userIds.map((userId) => ({ userId, role: 'MEMBER' })),
  }),
  remove: (groupId, userId) => api.delete(`${groupPath(groupId)}/member`, { data: { userId } }),
  removeMany: (groupId, userIds) => api.delete(`${groupPath(groupId)}/members`, { data: { userIds } }),
};
