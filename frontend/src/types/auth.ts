/* PCdex: Declara tipos de TypeScript para representar datos relacionados con autenticación en la interfaz. */
import type { AuthUser } from '../services/api'
export interface DemoUser extends AuthUser { role?: 'USUARIO' | 'ADMIN'; hasPassword?: boolean }
export interface AuthFields { username: string; email: string; password: string; confirmation: string }
export type FieldErrors = Partial<Record<keyof AuthFields, string>>
export type SavedAction = 'favorite' | 'added'
export interface SavedComponent { favorite: boolean; added: boolean }
export interface RegisterFormDraft {
 username: string
 email: string
 emailCode: string
 acceptTerms: boolean
 acceptPrivacy: boolean
}
export const EMPTY_REGISTER_DRAFT: RegisterFormDraft = {
 username: '',
 email: '',
 emailCode: '',
 acceptTerms: false,
 acceptPrivacy: false,
}
