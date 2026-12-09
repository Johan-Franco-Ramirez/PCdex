import type {CatalogComponent,Category,ManufacturerReference,ProviderReferenceLink,StoreLinks} from '../types/hardware'
export interface LegalConsentStatus {
 termsVersion:string
 privacyVersion:string
 updatedAt:string
 accepted:boolean
 acceptedTermsVersion:string|null
 acceptedPrivacyVersion:string|null
 acceptedAt:string|null
 method:'register'|'google_oauth'|'profile_update'|null
 persistedInDatabase:boolean
 persistenceNote:string
}
export interface PendingGoogleConsent {
 email:string
 name:string
}
export interface AuthUser {id:string;username:string;email:string;roles:string[];mfa:boolean;hasPassword?:boolean;secondFactorEnabled?:boolean}
export interface ApiComponent {id:string;name:string;brand:string;model:string;category:string;description:string;image?:string|null;estimatedPrice:number|null;priceSource:string|null;priceReferenceDate:string|null;priceKind:'DEMO'|'ESTIMATED';currency:'COP';active:boolean;specs:Record<string,string|number|string[]>;links_tiendas?:StoreLinks|null;proveedores_referencia?:ProviderReferenceLink[]|null;referencia_fabricante?:ManufacturerReference|null}
export interface BudgetCategoryBreakdown {categoria:string;nombreCategoria:string;componenteId:string;componenteNombre:string;precio:number|null;porcentajeDelPresupuesto:number|null;porcentajeDelTotalConocido:number|null;tipoPrecio:'DEMO'|'ESTIMATED';fuentePrecio:string|null;fechaReferencia:string|null}
export interface BudgetCategoryBar {categoria:string;nombreCategoria:string;seleccionado:boolean;opcional:boolean;esPrioritaria:boolean;prioridadOrden:number|null;componenteId:string|null;componenteNombre:string|null;cantidad:number;precio:number|null;porcentajeDelPresupuesto:number|null;estadoPrecio:'CONOCIDO'|'DESCONOCIDO'|'SIN_SELECCION';tipoPrecio:'DEMO'|'ESTIMATED'|null;fuentePrecio:string|null;fechaReferencia:string|null;notaEstado:string}
export interface BudgetProfileStrategy {perfil:string;tipo:'PRIORIDAD_DETERMINISTA';categoriasPrioritarias:string[];descripcion:string}
export interface BudgetSummary {presupuesto:number;moneda:'COP';total:number|null;subtotalConocido:number;presupuestoVerificable:boolean;saldoRestante:number|null;exceso:number|null;porcentajeUtilizado:number|null;excesoConocido:number;porcentajeConocido:number;estadoEconomico:'DENTRO_DEL_PRESUPUESTO'|'EXCEDIDO'|'NO_VERIFICABLE';componentesSeleccionados:number;componentesConPrecio:number;componentesSinPrecio:number;idsSinPrecio:string[];repartoPorCategoria:BudgetCategoryBreakdown[];barrasCategorias?:BudgetCategoryBar[];estrategiaPerfil?:BudgetProfileStrategy}
export interface Compatibility {status:'COMPATIBLE'|'INCOMPATIBLE'|'UNVERIFIED';scope:string;checks:{rule:string;status:string;componentIds:string[];message:string}[]}
export interface Evaluation {total:number|null;subtotal:number;presupuestoVerificable:boolean;warnings:string[];compatibility:Compatibility;resumenPresupuesto?:BudgetSummary}
export interface ApiBuild {id:string;name:string;mode:string;budget:number;profile:string;componentIds:string[];components:ApiComponent[];changes:string[];draft:boolean;updatedAt:string;total:number|null;subtotal:number;presupuestoVerificable:boolean;warnings:string[];compatibility:Compatibility;resumenPresupuesto?:BudgetSummary}
export interface GeneratedBuild {perfil:string;presupuesto:number;total:number|null;subtotal_conocido:number;presupuesto_verificable:boolean;moneda:'COP';componente_ids:string[];componente_ids_fijos:string[];componentes:ApiComponent[];compatibilidad:{compatible:boolean;errores:string[];advertencias:string[]};diagnostico:Compatibility;advertencias:string[];resumen_presupuesto?:BudgetSummary}
export const names:Record<string,Category>={cpu:'Procesadores',gpu:'Tarjetas gráficas',motherboard:'Motherboards',ram:'Memoria RAM',storage:'Almacenamiento',psu:'Fuentes de poder',case:'Gabinetes',cooler:'Refrigeración'}
let csrfToken=''
let initializing:Promise<SessionResponse>|undefined
interface SessionResponse {
 user:AuthUser|null
 csrfToken:string
 pendingTotp?:boolean
 pendingTotpNeedsSetup?:boolean
 emailVerificationRequired?:boolean
 pendingGoogleConsent?:PendingGoogleConsent|null
 legal?:LegalConsentStatus
}
export async function api<T>(path:string,method='GET',body?:unknown,signal?:AbortSignal):Promise<T>{
 if(method!=='GET'&&!csrfToken)await session()
 let response:Response
 try{
  response=await fetch(`${import.meta.env.VITE_API_URL??''}${path}`,{method,credentials:'include',headers:{'Content-Type':'application/json',...(method!=='GET'?{'X-CSRF-Token':csrfToken}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal})
 }catch(error){
  if(error instanceof Error&&error.name==='AbortError')throw error
  throw new ApiError(0,'SIN_CONEXION','No se pudo conectar con la API.')
 }
 const result=await response.json().catch(()=>null) as {data?:T;error?:{message?:string;codigo?:string;code?:string;requiredEnvVars?:string[]}}|null
 if(!response.ok){
  const msg=result?.error?.message??`No se pudo completar la operación (HTTP ${response.status}).`
  throw new ApiError(response.status,result?.error?.code??result?.error?.codigo??'ERROR_HTTP',msg,result?.error?.requiredEnvVars)
 }
 if(!result||!('data'in result))throw new ApiError(response.status,'RESPUESTA_INVALIDA','La API devolvió una respuesta inesperada.')
 const data=result.data as T
 if(data&&typeof data==='object'&&'csrfToken'in data&&typeof data.csrfToken==='string')csrfToken=data.csrfToken
 return data
}
export function session():Promise<SessionResponse>{initializing??=api<SessionResponse>('/api/auth/session').finally(()=>{initializing=undefined});return initializing}
export async function logout(){await api('/api/auth/logout','POST',{});csrfToken=''}
export function toCatalog(item:ApiComponent):CatalogComponent{if(!Object.hasOwn(names,item.category))throw new Error('Categoría del catálogo no reconocida.');return {id:item.id,name:item.name,brand:item.brand,model:item.model,image:item.image,links_tiendas:item.links_tiendas,proveedores_referencia:item.proveedores_referencia,referencia_fabricante:item.referencia_fabricante,category:names[item.category],price:item.estimatedPrice,priceMissing:item.estimatedPrice===null,priceKnown:item.estimatedPrice!==null,priceKind:item.priceKind,priceSource:item.priceSource,priceReferenceDate:item.priceReferenceDate,currency:item.currency,summary:item.description,badge:item.estimatedPrice===null?'PRECIO NO DISPONIBLE':item.priceKind==='DEMO'?'PRECIO DEMO':'PRECIO ESTIMADO',specs:Object.entries(item.specs).map(([k,v])=>[k,Array.isArray(v)?v.join(', '):String(v)]),socket:typeof item.specs.socket==='string'?item.specs.socket:Array.isArray(item.specs.sockets)?item.specs.sockets.join(','):undefined,memory:typeof item.specs.memoryType==='string'?item.specs.memoryType:undefined,formFactor:typeof item.specs.formFactor==='string'?item.specs.formFactor:undefined,generation:typeof item.specs.generation==='string'?item.specs.generation:undefined,watts:item.category==='psu'?undefined:typeof item.specs.watts==='number'?item.specs.watts:item.category==='cpu'&&typeof item.specs.tdp==='number'?item.specs.tdp:undefined,capacity:item.category==='psu'?Number(item.specs.watts):undefined}}
export async function loadApiCatalog(signal?:AbortSignal):Promise<CatalogComponent[]>{const all:ApiComponent[]=[];let page=1;while(true){const batch=await api<ApiComponent[]>(`/api/components?limit=100&page=${page++}`,'GET',undefined,signal);all.push(...batch);if(batch.length<100)break}return all.map(toCatalog)}
// Adaptador de main conservado durante la integración; usa su contrato propio.
export class ApiError extends Error {
 readonly status: number; readonly code: string; readonly requiredEnvVars?: string[]
 constructor(status: number, code: string, message: string, requiredEnvVars?: string[]) { super(message); this.name = 'ApiError'; this.status = status; this.code = code; this.requiredEnvVars = requiredEnvVars }
}
export const categoryToApi: Record<Category, string> = {
 'Procesadores':'CPU','Tarjetas gráficas':'GPU','Motherboards':'MOTHERBOARD','Memoria RAM':'RAM',
 'Fuentes de poder':'PSU','Almacenamiento':'STORAGE','Gabinetes':'CASE','Refrigeración':'COOLER',
}
export const apiToCategory: Record<string, Category> = Object.fromEntries(Object.entries(categoryToApi).map(([k,v])=>[v,k])) as Record<string, Category>
export type MainApiComponent = { id:string; nombre:string; marca:string; modelo?:string; categoria:string; precio:string|null; links_tiendas?: StoreLinks | null; proveedores_referencia?: ProviderReferenceLink[] | null; image?:string|null; description?:string; priceKind?:'DEMO'|'ESTIMATED'; priceSource?:string|null; priceReferenceDate?:string|null; currency?:'COP'; referencia_fabricante?:ManufacturerReference|null; specs?:Record<string,string|number|string[]>; [key:string]: unknown }
export type CatalogResponse = { data: MainApiComponent[]; meta: { page:number; limit:number; total:number; pages:number } }
const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
 const method = (init?.method ?? 'GET').toUpperCase()
 const modifying = !['GET','HEAD','OPTIONS'].includes(method)
 if (modifying && !csrfToken) await session()
 const headers = new Headers(init?.headers)
 if (modifying) headers.set('X-CSRF-Token', csrfToken)
 let response: Response
 try { response = await fetch(`${base}${path}`, { ...init, headers, credentials: 'include' }) } catch { throw new ApiError(0, 'SIN_CONEXION', 'No se pudo conectar con la API.') }
 const data: unknown = await response.json().catch(() => null)
 if (!response.ok) {
  const error = (data as {error?: {codigo?: string; mensaje?: string; message?: string}} | null)?.error
  throw new ApiError(response.status, error?.codigo ?? 'ERROR_HTTP', error?.message ?? error?.mensaje ?? `Error HTTP ${response.status}`)
 }
 if (data === null) throw new ApiError(response.status, 'RESPUESTA_VACIA', 'La API devolvió una respuesta vacía.')
 const token = (data as {data?:{csrfToken?:unknown}}).data?.csrfToken
 if (typeof token === 'string') csrfToken = token
 return data as T
}
export function toCatalogComponent(item: MainApiComponent): CatalogComponent {
 const category = apiToCategory[item.categoria]
 if (!category) throw new Error('Categoría del catálogo no reconocida.')
 const detail = item.specs ?? item.procesador ?? item.tarjetaGrafica ?? item.placaMadre ?? item.memoriaRAM ?? item.fuentePoder ?? item.almacenamiento ?? item.gabinete ?? item.refrigeracion
 const d = (detail && typeof detail === 'object') ? detail as Record<string, unknown> : {}
 const price = item.precio === null ? null : Number(item.precio)
 return { id:item.id, name:item.nombre, brand:item.marca, model:item.modelo, category, price, priceKnown:item.precio!==null, priceMissing:item.precio===null, priceKind:item.priceKind, priceSource:item.priceSource ?? null, priceReferenceDate:item.priceReferenceDate ?? null, currency:item.currency ?? 'COP', summary:item.description ?? 'Componente importado desde la API.', badge:item.precio===null?'PRECIO NO DISPONIBLE':item.priceKind==='DEMO'?'PRECIO DEMO':item.priceKind==='ESTIMATED'?'PRECIO ESTIMADO':item.categoria, specs:Object.entries(d).filter(([k])=>k!=='componente_id').map(([k,v])=>[k,Array.isArray(v)?v.join(', '):String(v)] as [string,string]), socket:typeof d.socket==='string'?d.socket:undefined, memory:typeof d.memoryType==='string'?d.memoryType:typeof d.tipo==='string'?d.tipo:typeof d.tipo_ram==='string'?d.tipo_ram:undefined, watts:category==='Fuentes de poder'?undefined:typeof d.watts==='number'?d.watts:category==='Procesadores'&&typeof d.tdp==='number'?d.tdp:undefined, capacity:category==='Fuentes de poder'?(typeof d.watts==='number'?d.watts:typeof d.vatios==='number'?d.vatios:undefined):typeof d.capacityGB==='number'?d.capacityGB:typeof d.capacidad==='number'?d.capacidad:undefined, formFactor:typeof d.formFactor==='string'?d.formFactor:typeof d.formato==='string'?d.formato:undefined, image:item.image, links_tiendas:item.links_tiendas ?? null, proveedores_referencia:item.proveedores_referencia ?? null, referencia_fabricante:item.referencia_fabricante ?? null }
}
export const listComponents = (query='') => request<CatalogResponse>(`/api/componentes${query ? `?${query}` : ''}`)
export const validateBuild = (ids:string[]) => request<{compatible:boolean; errores:string[]; advertencias:string[]}>('/api/builds/validar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({componente_ids:ids})})
export async function listAllComponents(): Promise<MainApiComponent[]> {
 const first = await listComponents('page=1&limit=100')
 const remaining = await Promise.all(Array.from({length: Math.max(0, first.meta.pages - 1)}, (_, i) => listComponents(`page=${i + 2}&limit=100`)))
 return [...first.data, ...remaining.flatMap(page => page.data)]
}
