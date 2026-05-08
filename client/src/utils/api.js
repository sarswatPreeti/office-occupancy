import axios from 'axios';
import toast from 'react-hot-toast';
import { clearStoredAuth } from './authToken.js';

function resolveApiBaseUrl() {
  const baseUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
  const normalizedBaseUrl = baseUrl.replace(/\/$/, '');

  return normalizedBaseUrl.endsWith('/api') ? normalizedBaseUrl : `${normalizedBaseUrl}/api`;
}

export const api = axios.create({
  baseURL: resolveApiBaseUrl(),
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearStoredAuth();

      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    } else if (!error.response) {
      toast.error('Network error. Please check your connection and try again.');
    }

    return Promise.reject(error);
  }
);
