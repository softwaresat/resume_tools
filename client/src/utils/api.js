import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Create axios instance with default config
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const auth = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getProfile: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
};

// Experience APIs
export const experiences = {
  getAll: () => api.get('/experiences'),
  getById: (id) => api.get(`/experiences/${id}`),
  create: (data) => api.post('/experiences', data),
  update: (id, data) => api.put(`/experiences/${id}`, data),
  delete: (id) => api.delete(`/experiences/${id}`),
  getByType: (type) => api.get(`/experiences/type/${type}`),
};

// Resume APIs
export const resumes = {
  getAll: () => api.get('/resumes'),
  getById: (id) => api.get(`/resumes/${id}`),
  upload: (formData) => api.post('/resumes/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  download: (id) => api.get(`/resumes/${id}/download`, {
    responseType: 'blob',
  }),
  delete: (id) => api.delete(`/resumes/${id}`),
  setTemplate: (id) => api.put(`/resumes/${id}/set-template`),
  getBaseTemplate: () => api.get('/resumes/template/base'),
};

// Generate APIs
export const generate = {
  previewOptimization: (data) => api.post('/generate/preview', data),
  generateResume: (data) => api.post('/generate/resume', data),
  getApplications: () => api.get('/generate/applications'),
  getApplication: (id) => api.get(`/generate/applications/${id}`),
  deleteApplication: (id) => api.delete(`/generate/applications/${id}`),
  updateApplicationStatus: (id, status) => api.patch(`/generate/applications/${id}/status`, { status }),
  regenerateResume: (id, selectedExperiences, options = {}) => 
    api.post(`/generate/applications/${id}/regenerate`, { selectedExperiences, options }),
  getExperienceSuggestions: (id) => api.get(`/generate/experience/${id}/suggestions`),
  autoGenerateExperience: (data) => api.post('/generate/experience/auto', data),
};

export default api;

