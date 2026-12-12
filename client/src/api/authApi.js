import api from './axios';

export const registerUser = (payload) => api.post('/auth/register', payload).then((r) => r.data);
export const loginUser = (payload) => api.post('/auth/login', payload).then((r) => r.data);
export const fetchCurrentUser = () => api.get('/auth/me').then((r) => r.data);
export const updateAccountProfile = (payload) =>
  api.patch('/auth/profile', payload).then((r) => r.data);

export const sendVerificationCode = (channel) =>
  api.post('/auth/verify/send', { channel }).then((r) => r.data);
export const confirmVerificationCode = (channel, code) =>
  api.post('/auth/verify/confirm', { channel, code }).then((r) => r.data);
