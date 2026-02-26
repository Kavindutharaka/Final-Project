import axios from 'axios';
import { toast } from 'react-toastify';

// Create axios instance with base configuration
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3000',
  timeout: 60000, // 60 seconds for image processing
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add auth token to all requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const { response } = error;

    if (response) {
      switch (response.status) {
        case 401:
          // Unauthorized - clear token and redirect to login
          localStorage.removeItem('authToken');
          localStorage.removeItem('user');
          if (window.location.pathname !== '/login') {
            window.location.href = '/login';
            toast.error('Session expired. Please login again.');
          }
          break;
        case 403:
          toast.error('Access denied. You do not have permission.');
          break;
        case 404:
          toast.error('Resource not found.');
          break;
        case 413:
          toast.error('File too large. Maximum size is 10MB.');
          break;
        case 429:
          toast.error('Too many requests. Please wait a moment.');
          break;
        case 500:
          toast.error('Server error. Please try again later.');
          break;
        default:
          toast.error(response.data?.message || 'An error occurred.');
      }
    } else if (error.request) {
      toast.error('Network error. Please check your connection.');
    } else {
      toast.error('An unexpected error occurred.');
    }

    return Promise.reject(error);
  }
);

// API service functions
export const authService = {
  verifyToken: () => api.get('/auth/verify'),
  getUser: () => api.get('/auth/user'),
};

export const imageService = {
  // Upload image for anime conversion
  upload: (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('image', file);

    return api.post('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress,
    });
  },

  // Get user's image library
  getLibrary: (page = 1, limit = 12) => {
    return api.get('/library', {
      params: { page, limit },
    });
  },

  // Get single image details
  getImage: (imageId) => {
    return api.get(`/library/${imageId}`);
  },

  // Delete image from library
  deleteImage: (imageId) => {
    return api.delete(`/library/${imageId}`);
  },

  // Download image
  downloadImage: (imageUrl, filename) => {
    return api.get(imageUrl, {
      responseType: 'blob',
    }).then((response) => {
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    });
  },
};

// TODO: Add real-time conversion status updates via WebSocket
// export const wsService = {
//   connect: (token) => { ... },
//   onConversionProgress: (callback) => { ... },
//   onConversionComplete: (callback) => { ... },
// };

export default api;
