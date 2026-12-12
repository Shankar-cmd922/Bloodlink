import api from './axios';

export const createRequest = (payload) => api.post('/requests', payload).then((r) => r.data);
export const fetchRequests = (params) => api.get('/requests', { params }).then((r) => r.data);
export const fetchRequestById = (id) => api.get(`/requests/${id}`).then((r) => r.data);
export const updateRequest = (id, payload) =>
  api.put(`/requests/${id}`, payload).then((r) => r.data);
export const updateRequestStatus = (id, status, notes) =>
  api.patch(`/requests/${id}/status`, { status, notes }).then((r) => r.data);
export const respondToRequest = (id, decision, message) =>
  api.post(`/requests/${id}/respond`, { decision, message }).then((r) => r.data);
