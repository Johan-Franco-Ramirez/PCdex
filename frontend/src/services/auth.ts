import { api, ApiError, loadApiCatalog, logout, request, session, type AuthUser } from './api'
import type { DemoUser } from '../types/auth'

type AuthResponse = { user: DemoUser }
export function toDemoUser(user: AuthUser): DemoUser {
 return { ...user, role:user.roles.includes('ADMIN') && user.mfa ? 'ADMIN' : 'USUARIO' }
}
export const googleLoginUrl = `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api/auth/google`
export const googlePasswordSetupUrl = `${googleLoginUrl}?intent=crear_contrasena`
export const requestEmailCode = async (email:string) => { await api('/api/auth/verification/email','POST',{email}); return {ok:true} }
export const register = async (username:string, email:string, password:string, codigo:string):Promise<AuthResponse> => {
 const result = await api<{user?:AuthUser}>('/api/auth/register','POST',{username,email,password,codigo})
 if (!result.user) throw new Error('No se pudo completar el registro.')
 return {user:toDemoUser(result.user)}
}
export const signIn = async (email:string, password:string):Promise<AuthResponse> => {
 const result = await api<{user?:AuthUser;requiresTotp?:boolean}>('/api/auth/login','POST',{email,password})
 if (result.requiresTotp) throw new Error('Completa el segundo factor desde el formulario de acceso.')
 if (!result.user) throw new Error('No se pudo completar el acceso.')
 return {user:toDemoUser(result.user)}
}
export const getSession = async ():Promise<AuthResponse> => {
 const result = await session()
 if (!result.user) throw new ApiError(401,'SIN_SESION','No hay una sesión activa.')
 return {user:toDemoUser(result.user)}
}
export const signOut = async () => { await logout(); return {ok:true} }
export const updateProfile = async (username:string):Promise<AuthResponse> => {
 const result = await api<{user:AuthUser}>('/api/auth/perfil','PATCH',{username})
 return {user:toDemoUser(result.user)}
}
export const changeEmail = (email:string, currentPassword:string, codigo:string) => request<AuthResponse>('/api/auth/perfil/correo',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,currentPassword,codigo})})
export const changePassword = (currentPassword:string, newPassword:string) => request<{ok:boolean}>('/api/auth/perfil/contrasena',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({currentPassword,newPassword})})
export const createPassword = (newPassword:string) => request<AuthResponse>('/api/auth/perfil/contrasena/crear',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({newPassword})})
export const listFavorites = async () => {
 const ids = await api<string[]>('/api/favorites')
 const items = await loadApiCatalog()
 const byId = new Map(items.map(item => [item.id,item]))
 return ids.map(id => byId.get(id)).filter((item): item is NonNullable<typeof item> => !!item)
}
export const setFavorite = async (id:string, favorite:boolean) => { await api(`/api/favorites/${encodeURIComponent(id)}`,favorite?'PUT':'DELETE'); return {ok:true} }
