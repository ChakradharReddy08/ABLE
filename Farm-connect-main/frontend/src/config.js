// Dynamic Backend URL resolution:
// 1. Uses REACT_APP_BACKEND_URL if explicitly configured (e.g., in Vercel Environment Variables)
// 2. In production or when hosted on Vercel/cloud, uses the current domain origin
// 3. In local development (port 3000), falls back to http://localhost:8000
const getBackendUrl = () => {
  const envUrl = process.env.REACT_APP_BACKEND_URL;
  if (envUrl && !envUrl.includes('emergentagent.com')) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.port !== '3000') {
    return window.location.origin;
  }
  return 'http://localhost:8000';
};

export const BACKEND_URL = getBackendUrl();
export const API_URL = BACKEND_URL + '/api';
export default API_URL;

