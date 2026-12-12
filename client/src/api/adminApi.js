import api from './axios';

export const fetchAdminDashboard = () => api.get('/admin/dashboard').then((r) => r.data);
export const fetchAdminUsers = (params) => api.get('/admin/users', { params }).then((r) => r.data);
export const toggleUserBlock = (id, payload) =>
  api.patch(`/admin/users/${id}/block`, payload).then((r) => r.data);
export const fetchAdminDonors = (params) =>
  api.get('/admin/donors', { params }).then((r) => r.data);
export const verifyDonorProfile = (id, payload) =>
  api.patch(`/admin/donors/${id}/verify`, payload).then((r) => r.data);
export const fetchAdminRequests = (params) =>
  api.get('/admin/requests', { params }).then((r) => r.data);
export const fetchAdminReports = (params) =>
  api.get('/admin/reports', { params }).then((r) => r.data);
export const reviewAdminReport = (id, payload) =>
  api.patch(`/admin/reports/${id}`, payload).then((r) => r.data);
