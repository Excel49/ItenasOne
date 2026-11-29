import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000
})

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('itenas_access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export async function loginUser(nim_nip, password) {
  const { data } = await api.post('/auth/login', { nim_nip, password })
  if (data?.access_token) sessionStorage.setItem('itenas_access_token', data.access_token)
  if (data?.refresh_token) sessionStorage.setItem('itenas_refresh_token', data.refresh_token)
  return data
}

export async function getProfile() {
  const { data } = await api.get('/auth/profile')
  return data
}

export async function logoutUser() {
  const refresh_token = sessionStorage.getItem('itenas_refresh_token')
  try {
    if (refresh_token) await api.post('/auth/logout', { refresh_token })
  } finally {
    sessionStorage.removeItem('itenas_access_token')
    sessionStorage.removeItem('itenas_refresh_token')
  }
}

export default api