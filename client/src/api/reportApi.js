import api from './axios';

export const submitReport = (payload) => api.post('/reports', payload).then((r) => r.data);
export const fetchMyReports = () => api.get('/reports/mine').then((r) => r.data);
