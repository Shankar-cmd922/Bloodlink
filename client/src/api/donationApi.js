import api from './axios';

export const fetchDonationHistory = () => api.get('/donations').then((r) => r.data);
export const confirmDonation = (id, payload) =>
  api.patch(`/donations/${id}/confirm`, payload).then((r) => r.data);
