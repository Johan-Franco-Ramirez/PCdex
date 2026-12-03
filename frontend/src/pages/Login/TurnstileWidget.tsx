import { useEffect, useRef } from 'react'

export type CaptchaAction = 'login' | 'register' | 'recovery' | 'google'
type TurnstileOptions = {
 sitekey:string
 action:CaptchaAction
 callback:(token:string)=>void
 'expired-callback':()=>void
 'error-callback':()=>void
}
type TurnstileApi = {
 render:(container:HTMLElement,options:TurnstileOptions)=>string
 remove:(widgetId:string)=>void
}
declare global { interface Window { turnstile?:TurnstileApi } }

let scriptPromise:Promise<void>|undefined
function loadTurnstile(){
 if(window.turnstile)return Promise.resolve()
 if(!scriptPromise){
  scriptPromise=new Promise<void>((resolve,reject)=>{
   const existing=document.querySelector<HTMLScriptElement>('script[data-pcdex-turnstile]')
   const script=existing??document.createElement('script')
   const fail=()=>reject(new Error('No se pudo cargar la verificación CAPTCHA.'))
   script.addEventListener('load',()=>window.turnstile?resolve():fail(),{once:true})
   script.addEventListener('error',fail,{once:true})
   if(!existing){script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.defer=true;script.dataset.pcdexTurnstile='true';document.head.append(script)}
  }).catch(error=>{scriptPromise=undefined;throw error})
 }
 return scriptPromise
}

export default function TurnstileWidget({siteKey,action='login',onToken,onError}:{siteKey:string;action?:CaptchaAction;onToken:(token:string)=>void;onError:(message:string)=>void}){
 const container=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  let active=true,widgetId:string|undefined
  onError('')
  void loadTurnstile().then(()=>{
   if(!active||!container.current||!window.turnstile)return
   widgetId=window.turnstile.render(container.current,{
    sitekey:siteKey,
    action,
    callback:onToken,
    'expired-callback':()=>onToken(''),
    'error-callback':()=>{onToken('');onError('No se pudo validar el CAPTCHA. Recárgalo e inténtalo de nuevo.')},
   })
  }).catch(()=>{if(active)onError('No se pudo cargar el CAPTCHA. Comprueba tu conexión y vuelve a intentarlo.')})
  return()=>{active=false;if(widgetId&&window.turnstile)window.turnstile.remove(widgetId)}
 },[siteKey,action,onToken,onError])
 return <div className="module-field" aria-label="Verificación CAPTCHA"><div ref={container}/></div>
}
