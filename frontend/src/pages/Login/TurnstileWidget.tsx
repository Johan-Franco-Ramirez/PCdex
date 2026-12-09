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
   const existing=document.querySelector<HTMLScriptElement>('script[data-pcdex-turnstile], script[src*="challenges.cloudflare.com/turnstile"]')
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
 const onTokenRef=useRef(onToken)
 const onErrorRef=useRef(onError)
 useEffect(()=>{onTokenRef.current=onToken;onErrorRef.current=onError},[onToken,onError])
 useEffect(()=>{
  const host=container.current
  let active=true,widgetId:string|undefined
  onErrorRef.current('')
  void loadTurnstile().then(()=>{
   if(!active||!host||!window.turnstile)return
   host.replaceChildren()
   widgetId=window.turnstile.render(host,{
    sitekey:siteKey,
    action,
    callback:(token:string)=>onTokenRef.current(token),
    'expired-callback':()=>{onTokenRef.current('');onErrorRef.current('La verificación CAPTCHA venció. Complétala de nuevo para continuar.')},
    'error-callback':()=>{onTokenRef.current('');onErrorRef.current('No se pudo validar el CAPTCHA. Recárgalo e inténtalo de nuevo.')},
   })
  }).catch(()=>{if(active)onErrorRef.current('No se pudo cargar el CAPTCHA. Comprueba tu conexión y vuelve a intentarlo.')})
  return()=>{
   active=false
   if(widgetId&&window.turnstile)window.turnstile.remove(widgetId)
   host?.replaceChildren()
  }
 },[siteKey,action])
 return <div className="module-field turnstile-wrap" aria-label="Verificación CAPTCHA"><div ref={container}/></div>
}
