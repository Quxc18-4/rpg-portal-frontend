import axiosClient from '../client/axiosClient';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';
const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${BACKEND_ORIGIN}${normalizedPath}`;
}

export const contentApi = {
  // Classes
  getClasses: (params) => axiosClient.get('/content/classes', { params }),
  createClass: (payload) => axiosClient.post('/content/classes', payload),
  updateClass: (code, payload) => axiosClient.put(`/content/classes/${code}`, payload),
  deleteClass: (code) => axiosClient.delete(`/content/classes/${code}`),

  // Announcements / Patch Notes
  getPosts: (params) => axiosClient.get('/content/posts', { params }),
  createPost: (payload) => axiosClient.post('/content/posts', payload),
  updatePost: (id, payload) => axiosClient.put(`/content/posts/${id}`, payload),
  deletePost: (id) => axiosClient.delete(`/content/posts/${id}`),

  // Local Media Upload (Multipart + Progress)
  uploadMedia: (file, onProgress) => {
    const formData = new FormData();
    formData.append('file', file);

    return axiosClient.post('/content/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (!onProgress || !progressEvent.total) return;
        const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(percent);
      },
    });
  },
};