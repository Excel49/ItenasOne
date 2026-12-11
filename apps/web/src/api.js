import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1'
const api = axios.create({ baseURL, timeout: 15000, headers: { 'Content-Type': 'application/json' } })
let refreshInFlight

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('itenas_access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use((response) => response, async (error) => {
  const original = error.config
  const refreshToken = sessionStorage.getItem('itenas_refresh_token')
  if (error.response?.status !== 401 || !original || original._retried || !refreshToken || /\/auth\/(login|register|refresh)$/.test(original.url || '')) {
    return Promise.reject(error)
  }
  original._retried = true
  try {
    refreshInFlight ||= axios.post(`${baseURL}/auth/refresh`, { refresh_token: refreshToken }, { timeout: 10000 })
    const { data } = await refreshInFlight
    sessionStorage.setItem('itenas_access_token', data.access_token)
    sessionStorage.setItem('itenas_refresh_token', data.refresh_token)
    refreshInFlight = undefined
    return api(original)
  } catch (refreshError) {
    refreshInFlight = undefined
    sessionStorage.removeItem('itenas_access_token')
    sessionStorage.removeItem('itenas_refresh_token')
    window.dispatchEvent(new Event('itenas-auth-expired'))
    return Promise.reject(refreshError)
  }
})

export const getErrorMessage = (error) => error?.response?.data?.error?.message
  || error?.response?.data?.message
  || error?.response?.data?.detail
  || error?.message
  || 'Permintaan gagal. Coba kembali.'

export async function loginUser(nim_nip, password) {
  const { data } = await api.post('/auth/login', { nim_nip, password })
  sessionStorage.setItem('itenas_access_token', data.access_token)
  sessionStorage.setItem('itenas_refresh_token', data.refresh_token)
  return data.user
}

export async function registerUser(payload) {
  const { data } = await api.post('/auth/register', payload)
  sessionStorage.setItem('itenas_access_token', data.access_token)
  sessionStorage.setItem('itenas_refresh_token', data.refresh_token)
  return data.user
}

export async function getProfile() {
  const { data } = await api.get('/auth/profile')
  return data
}

export async function logoutUser() {
  try {
    if (sessionStorage.getItem('itenas_access_token')) await api.post('/auth/logout')
  } finally {
    sessionStorage.removeItem('itenas_access_token')
    sessionStorage.removeItem('itenas_refresh_token')
  }
}

export default api
