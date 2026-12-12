import api from './axios';

export const searchDonors = (params) => api.get('/donors', { params }).then((r) => r.data);
export const fetchMyDonorProfile = () => api.get('/donors/me').then((r) => r.data);
export const saveDonorProfile = (payload) => api.put('/donors/profile', payload).then((r) => r.data);
export const updateDonorAvailability = (availability) =>
  api.patch('/donors/availability', { availability }).then((r) => r.data);
