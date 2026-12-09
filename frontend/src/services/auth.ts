import { api, ApiError, loadApiCatalog, logout, session, type AuthUser, type LegalConsentStatus } from './api'
import type { DemoUser } from '../types/auth'

type AuthResponse = { user: DemoUser; legal?: LegalConsentStatus }
export function toDemoUser(user: AuthUser): DemoUser {
 return { ...user, role:user.roles.includes('ADMIN') && user.mfa ? 'ADMIN' : 'USUARIO' }
}
export const googleLoginUrl = `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api/auth/google`
export const googlePasswordSetupUrl = `${googleLoginUrl}?intent=crear_contrasena`
export const requestEmailCode = async (email:string) => { await api('/api/auth/verification/email','POST',{email}); return {ok:true} }
export const register = async (username:string, email:string, password:string, codigo:string, acceptTerms = true, acceptPrivacy = true):Promise<AuthResponse> => {
 const result = await api<{user?:AuthUser;legal?:LegalConsentStatus}>('/api/auth/register','POST',{username,email,password,codigo,acceptTerms,acceptPrivacy})
 if (!result.user) throw new Error('No se pudo completar el registro.')
 return {user:toDemoUser(result.user), legal:result.legal}
}
export const completeGoogleRegistration = async (acceptTerms:boolean, acceptPrivacy:boolean):Promise<{user?:DemoUser;pendingTotp?:boolean;pendingTotpNeedsSetup?:boolean;legal?:LegalConsentStatus}> => {
 const result = await api<{user?:AuthUser|null;pendingTotp?:boolean;pendingTotpNeedsSetup?:boolean;legal?:LegalConsentStatus}>('/api/auth/google/complete-registration','POST',{acceptTerms,acceptPrivacy})
 return {
  user: result.user ? toDemoUser(result.user) : undefined,
  pendingTotp: result.pendingTotp,
  pendingTotpNeedsSetup: result.pendingTotpNeedsSetup,
  legal: result.legal,
 }
}
export const acceptLegalConsent = async (acceptTerms:boolean, acceptPrivacy:boolean):Promise<LegalConsentStatus> => {
 return api<LegalConsentStatus>('/api/auth/legal/accept','POST',{acceptTerms,acceptPrivacy})
}
export const getLegalStatus = async ():Promise<LegalConsentStatus> => {
 return api<LegalConsentStatus>('/api/auth/legal/status')
}
export const signIn = async (email:string, password:string, captchaToken?:string):Promise<AuthResponse> => {
 const result = await api<{user?:AuthUser;requiresTotp?:boolean}>('/api/auth/login','POST',{email,password,...(captchaToken?{captchaToken}:{})})
 if (result.requiresTotp) throw new Error('Completa el segundo factor desde el formulario de acceso.')
 if (!result.user) throw new Error('No se pudo completar el acceso.')
 return {user:toDemoUser(result.user)}
}
export const getSession = async ():Promise<AuthResponse> => {
 const result = await session()
 if (!result.user) throw new ApiError(401,'SIN_SESION','No hay una sesión activa.')
 return {user:toDemoUser(result.user), legal:result.legal}
}
export const signOut = async () => { await logout(); return {ok:true} }
export const updateProfile = async (username:string):Promise<AuthResponse> => {
 const result = await api<{user:AuthUser}>('/api/auth/perfil','PATCH',{username})
 return {user:toDemoUser(result.user)}
}
export const changeEmail = async (email:string, currentPassword:string, codigo:string):Promise<AuthResponse> => {
 const result = await api<{user:AuthUser}>('/api/auth/perfil/correo','PATCH',{email,currentPassword,codigo})
 return {user:toDemoUser(result.user)}
}
export const changePassword = async (currentPassword:string, newPassword:string):Promise<{ok:boolean}> => {
 return api<{ok:boolean}>('/api/auth/perfil/contrasena','PATCH',{currentPassword,newPassword})
}
export const createPassword = async (newPassword:string):Promise<AuthResponse> => {
 const result = await api<{user:AuthUser}>('/api/auth/perfil/contrasena/crear','POST',{newPassword})
 return {user:toDemoUser(result.user)}
}
export const listFavorites = async (catalog?: Awaited<ReturnType<typeof loadApiCatalog>>) => {
 const ids = await api<string[]>('/api/favorites')
 const items = catalog && catalog.length ? catalog : await loadApiCatalog()
 const byId = new Map(items.map(item => [item.id,item]))
 return ids.map(id => byId.get(id)).filter((item): item is NonNullable<typeof item> => !!item)
}
export const setFavorite = async (id:string, favorite:boolean) => { await api(`/api/favorites/${encodeURIComponent(id)}`,favorite?'PUT':'DELETE'); return {ok:true} }
