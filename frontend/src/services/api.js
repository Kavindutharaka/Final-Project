import axios from 'axios';
import Cookies from 'js-cookie';
import { toast } from 'react-toastify';

// Create axios instance with base configuration
const api = axios.create({
  baseURL: `${process.env.REACT_APP_API_URL || 'http://localhost:3000'}/api`,
  timeout: 300000, // 5 minutes — AnimeGAN conversion can take 1-3 min
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add auth token to all requests
api.interceptors.request.use(
  (config) => {
    const token = Cookies.get('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // When sending FormData, delete Content-Type so the browser sets it
    // with the correct multipart/form-data boundary automatically
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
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
          // Unauthorized - clear cookies and redirect to login
          Cookies.remove('authToken');
          Cookies.remove('authUser');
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
  // Uses raw axios (not the api instance) to avoid Content-Type header conflicts with FormData
  upload: (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('image', file);

    const token = Cookies.get('authToken');
    const baseURL = `${process.env.REACT_APP_API_URL || 'http://localhost:3000'}/api`;

    return axios.post(`${baseURL}/upload`, formData, {
      timeout: 300000, // 5 minutes for AnimeGAN conversion
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        // No Content-Type — browser sets multipart/form-data with boundary automatically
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

  // Fetch image as blob (used for authenticated image display in ConversionResult)
  fetchImageBlob: (imageUrl) => api.get(imageUrl, { responseType: 'blob' }),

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

// ─── AniVerse Feed Service ────────────────────────────────────────────────────
export const feedService = {
  // Share an anime image to AniVerse
  createPost: (imageId, caption) =>
    api.post('/feed', { imageId, caption }),

  // Get public feed (page, limit, sort: 'newest'|'popular')
  getFeed: (page = 1, limit = 10, sort = 'newest') =>
    api.get('/feed', { params: { page, limit, sort } }),

  // Delete own post
  deletePost: (postId) =>
    api.delete(`/feed/${postId}`),

  // Add/change/remove reaction (type = null to remove)
  reactToPost: (postId, type) =>
    api.post(`/feed/${postId}/react`, { type }),

  // Get paginated comments
  getComments: (postId, page = 1, limit = 5) =>
    api.get(`/feed/${postId}/comments`, { params: { page, limit } }),

  // Add a comment
  addComment: (postId, text) =>
    api.post(`/feed/${postId}/comments`, { text }),

  // Delete own comment
  deleteComment: (postId, commentId) =>
    api.delete(`/feed/${postId}/comments/${commentId}`),

  // Download anime image from a feed post (public URL — no auth header needed)
  downloadPostImage: (imageUrl, filename) => {
    return api.get(imageUrl, { responseType: 'blob' }).then((response) => {
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename || 'anime.jpg');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    });
  },
};

// ─── Profile Service ──────────────────────────────────────────────────────────
export const profileService = {
  // Get public profile by username
  getProfile: (username) => api.get(`/profile/${username}`),

  // Get paginated posts for a user's profile grid
  getProfilePosts: (username, page = 1, limit = 12) =>
    api.get(`/profile/${username}/posts`, { params: { page, limit } }),

  // Update own profile (username, displayName, bio)
  updateProfile: (data) => api.put('/profile', data),

  // Check if a username is available
  checkUsername: (username) => api.get(`/profile/check-username/${username}`),

  // Upload profile picture
  uploadProfilePicture: (file) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.post('/profile/picture', formData);
  },

  // Upload cover image
  uploadCoverImage: (file) => {
    const formData = new FormData();
    formData.append('image', file);
    return api.post('/profile/cover', formData);
  },
};

// ─── Message Service ──────────────────────────────────────────────────────────
export const messageService = {
  // Get all conversations
  getConversations: () => api.get('/messages'),

  // Get messages in a conversation
  getMessages: (conversationId, page = 1) =>
    api.get(`/messages/${conversationId}`, { params: { page } }),

  // Send a message (creates conversation if needed)
  sendMessage: (recipientUsername, text, emoji = '') =>
    api.post('/messages', { recipientUsername, text, emoji }),

  // Mark conversation as read
  markAsRead: (conversationId) => api.put(`/messages/${conversationId}/read`),

  // Delete own message
  deleteMessage: (messageId) => api.delete(`/messages/${messageId}`),
};

// TODO: Add real-time conversion status updates via WebSocket
// export const wsService = {
//   connect: (token) => { ... },
//   onConversionProgress: (callback) => { ... },
//   onConversionComplete: (callback) => { ... },
// };

export default api;
