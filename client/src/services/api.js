import axios from 'axios';
import { auth } from '../config/firebase';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  async (config) => {
    if (auth.currentUser && !config.headers?.Authorization) {
      try {
        const token = await auth.currentUser.getIdToken();
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      } catch (err) {
        console.error('Failed to attach auth token:', err);
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;