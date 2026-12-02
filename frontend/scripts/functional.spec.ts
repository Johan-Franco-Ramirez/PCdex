// PCdex: Define escenarios funcionales de navegador para las interacciones de la aplicación.
import {test,expect} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import * as OTPAuth from 'otpauth'
const base=process.env.E2E_BASE_URL??'http://localhost:5173'
const email=process.env.E2E_ADMIN_EMAIL,password=process.env.E2E_ADMIN_PASSWORD,secret=process.env.E2E_ADMIN_TOTP_SECRET

test('sin servidor: errores explícitos y sin acceso administrativo simulado',async({page})=>{
 await page.route('**/api/**',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({success:false,error:{message:'Servidor no disponible para esta comprobación'}})}))
 await page.goto(base)
 await expect(page.locator('.api-connection')).toContainText('Backend sin conexión')
 await page.goto(base+'/#/admin')
 await expect(page.getByRole('heading',{name:'Bienvenido de nuevo'})).toBeVisible()
 await page.getByLabel('Correo electrónico').fill('smoke@example.invalid')
 await page.getByLabel('Contraseña',{exact:true}).fill('No real password 123!')
 await page.getByRole('button',{name:'Iniciar sesión',exact:true}).click()
 await expect(page.getByRole('alert')).toContainText('Servidor no disponible')
})

test('asistente IA: widget flotante, composer legible en 5 resoluciones, cambio 3M->2M->2.5M y carga al constructor',async({browser})=>{
 test.setTimeout(240000)
 test.skip(process.env.E2E_WITH_LLM==='false','El entorno aislado se inició sin proveedor de IA.')
 test.skip(process.env.E2E_ALLOW_DATA_WRITES !== 'true','Requiere E2E_ALLOW_DATA_WRITES=true y un entorno de pruebas aislado con MySQL y proveedor IA.')
 const userContext=await browser.newContext({viewport:{width:1366,height:768}})
 const page=await userContext.newPage()
 const suffix=randomUUID().slice(0,8)
 try{
  // Visitante no autenticado no ve el botón flotante.
  await page.goto(base+'/#/home')
  await expect(page.getByRole('button',{name:'Asistente IA de PCdex'})).toHaveCount(0)

  await page.goto(base+'/#/register')
  await page.getByLabel('Nombre de usuario').fill('ChatUser '+suffix)
  await page.getByLabel('Correo electrónico').fill(`chat-${suffix}@example.invalid`)
  await page.getByLabel('Contraseña',{exact:true}).fill('Chat test password 123!')
  await page.getByLabel('Confirmar contraseña').fill('Chat test password 123!')
  await page.getByRole('button',{name:'Crear cuenta',exact:true}).click()

  // Botón flotante visible tras iniciar sesión; abre panel, envía Shift+Enter y navega sin perder estado.
  const trigger=page.getByRole('button',{name:'Asistente IA de PCdex'})
  await expect(trigger).toBeVisible({timeout:15000})
  if(process.env.DOCKER_APP_URL && new URL(base).hostname==='localhost'){
   const alias=new URL('/?entrada=docker#/home',base)
   alias.hostname='127.0.0.1'
   await page.goto(alias.href)
   await expect(page).toHaveURL(base+'/?entrada=docker#/home')
   await expect(trigger).toBeVisible()
   await expect(page.getByRole('link',{name:'Mi perfil',exact:true})).toBeVisible()
  }
  await trigger.click()
  const floatDialog=page.getByRole('dialog',{name:'Asistente IA de PCdex'})
  await expect(floatDialog).toBeVisible()
  const floatTextarea=floatDialog.getByLabel('Escribe tu consulta de hardware para PCdex AI')
  await expect(floatTextarea).toBeVisible()
  await expect(floatDialog.getByRole('button',{name:'Enviar',exact:true})).toBeDisabled()
  await floatTextarea.fill('Linea 1')
  await floatTextarea.press('Shift+Enter')
  await floatTextarea.type('Linea 2')
  await expect(floatTextarea).toHaveValue('Linea 1\nLinea 2')
  // Verificar mantenimiento del estado al navegar entre páginas con el widget flotante.
  await page.getByRole('link',{name:'Catálogo',exact:true}).click()
  await expect(floatDialog).toBeVisible()
  await expect(floatTextarea).toHaveValue('Linea 1\nLinea 2')
  await floatTextarea.fill('')

  // Expandir a pantalla completa (#/ai).
  await floatDialog.getByRole('button',{name:'Expandir chatbot a pantalla completa'}).click()
  await expect(page.getByRole('heading',{name:/Asesor inteligente de PCdex/})).toBeVisible()
  await expect(page.locator('.chat-status-banner.ready')).toContainText(/OLLAMA/i)

  const textarea=page.getByLabel('Escribe tu consulta de hardware para PCdex AI')
  const sendBtn=page.getByRole('button',{name:'Enviar',exact:true})

  // Verificar visibilidad del campo de escritura y ausencia de desbordamiento en 5 resoluciones clave.
  for(const size of [{width:360,height:800},{width:390,height:844},{width:768,height:1024},{width:1920,height:1080},{width:1366,height:768}]){
   await page.setViewportSize(size)
   await page.evaluate('window.scrollTo(0, 0)')
   const box=await textarea.boundingBox()
   const btnBox=await sendBtn.boundingBox()
   const overflow=await page.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth')
   expect(overflow).toBe(false)
   expect(box).not.toBeNull()
   expect(btnBox).not.toBeNull()
   expect(box!.width).toBeGreaterThanOrEqual(170)
   expect(box!.height).toBeGreaterThanOrEqual(48)
   expect(box!.y).toBeGreaterThanOrEqual(0)
   expect(box!.y+box!.height).toBeLessThanOrEqual(size.height)
   expect(btnBox!.width).toBeLessThanOrEqual(140)
   expect(btnBox!.x+btnBox!.width).toBeLessThanOrEqual(size.width)
   expect(btnBox!.y+btnBox!.height).toBeLessThanOrEqual(size.height)
  }

  // Turno 1: Gaming 3 millones -> propuesta válida y cargable.
  await textarea.fill('Quiero una PC gaming de 3 millones')
  await textarea.press('Enter')
  await expect(page.locator('.chat-bubble.assistant').nth(0)).toBeVisible({timeout:130000})
  const firstCard=page.locator('.chat-proposal-card').nth(0)
  await expect(firstCard).toContainText('COMPATIBLE Y VERIFICADO')
  await expect(firstCard.getByRole('button',{name:'Cargar recomendación en el constructor'})).toBeEnabled()

  // Turno 2: Cambio a 2 millones oficina + saludo Alexis -> invalida propuesta de 3M, no alucina B760M/RTX 4060.
  await textarea.fill('El presupuesto que me das no cumple con los 3 millones, deseo algo de 2 millones tipo oficina y me puedes saludar mi nombre es Alexis')
  await textarea.press('Enter')
  await expect(page.locator('.chat-bubble.assistant').nth(1)).toBeVisible({timeout:130000})
  await expect(page.locator('.chat-bubble.assistant').nth(1)).toContainText(/Alexis/i)
  const secondBubbleText=await page.locator('.chat-bubble.assistant').nth(1).innerText()
  expect(secondBubbleText).not.toMatch(/B760M-A D4/i)
  await expect(page.locator('.chat-intent-bar')).toContainText('Usuario: Alexis')
  await expect(page.locator('.chat-intent-bar')).toContainText('Uso: oficina')
  await expect(page.locator('.chat-intent-bar')).toContainText('2.000.000 COP')
  await expect(firstCard.getByRole('button',{name:'Propuesta anterior reemplazada'})).toBeDisabled()
  const secondCard=page.locator('.chat-proposal-card').nth(1)
  await expect(secondCard).toContainText('PRESUPUESTO INSUFICIENTE')
  await expect(secondCard.getByRole('button',{name:'Carga no disponible para esta propuesta'})).toBeDisabled()

  // Turno 3: Subir a 2.5 millones oficina -> 7 piezas iGPU compatibles y carga al constructor.
  await textarea.fill('Subo mi presupuesto a 2.5 millones para oficina')
  await textarea.press('Enter')
  await expect(page.locator('.chat-bubble.assistant').nth(2)).toBeVisible({timeout:130000})
  const thirdCard=page.locator('.chat-proposal-card').nth(2)
  await expect(thirdCard).toContainText('COMPATIBLE Y VERIFICADO')
  await expect(thirdCard).toContainText('2.260.000 COP')
  await thirdCard.getByRole('button',{name:'Cargar recomendación en el constructor'}).click()
  await expect(page.getByRole('heading',{name:/Diseña tu próxima máquina/})).toBeVisible()
  await expect(page.getByLabel('Perfil de uso')).toHaveValue('oficina')
  await expect(page.locator('.chip').filter({hasText:/^Compatible con las reglas comprobadas$/})).toBeVisible({timeout:15000})

  // Recargar y comprobar persistencia del historial y mantenimiento de estado al navegar.
  await page.reload()
  await page.getByRole('link',{name:'Asistente IA',exact:true}).click()
  await expect(page.locator('.chat-history-item').first()).toBeVisible({timeout:15000})
  await page.locator('.chat-history-select').first().click()
  await expect(page.locator('.chat-bubble.assistant').nth(2)).toBeVisible({timeout:15000})
  await page.setViewportSize({width:390,height:844})
  await expect(page.locator('.chat-mobile-toggle')).toBeVisible()
  await page.locator('.chat-mobile-toggle').click()
  await expect(page.locator('.chat-sidebar')).toBeVisible()
  page.once('dialog',d=>d.accept())
  await page.locator('.chat-history-delete').first().click()
  await expect(page.locator('.chat-history-item')).toHaveCount(0,{timeout:10000})
 }finally{
  await userContext.close()
 }
})

test('constructor automático y mixto: propuesta, presupuesto, pieza fijada y guardado voluntario',async({page})=>{
 const categories=['cpu','motherboard','ram','gpu','psu','case','storage','cooler'] as const
 const componentes=categories.map(category=>({
  id:`${category}-1`,name:`Componente de prueba ${category}`,brand:'PCdex prueba',model:`modelo-${category}`,
  category,description:'Componente simulado para una prueba de navegador.',image:null,
  estimatedPrice:500000,priceSource:'test',priceReferenceDate:'2026-11-29',priceKind:'DEMO',currency:'COP',active:true,specs:{},
 }))
 const componenteSinPrecio={...componentes.find(item=>item.category==='motherboard')!,id:'motherboard-sin-precio',name:'Motherboard sin precio',estimatedPrice:null}
 const catalogo=[...componentes,componenteSinPrecio]
 const diagnostico={status:'COMPATIBLE',scope:'Solo reglas simuladas en navegador.',checks:[{rule:'Compatibilidad de prueba',status:'COMPATIBLE',componentIds:componentes.map(item=>item.id),message:'Combinación aceptada por el simulador.'}]}
 const componentesPropuesta=componentes.map(item=>item.category==='motherboard'?componenteSinPrecio:item)
 const diagnosticoParcial={...diagnostico,status:'UNVERIFIED',checks:[...diagnostico.checks,{rule:'Presupuesto',status:'UNVERIFIED',componentIds:[componenteSinPrecio.id],message:'Presupuesto no verificable: hay componentes sin precio.'}]}
 const savedBuilds:Array<Record<string,unknown>>=[]
 const generationRequests:Array<{path:string;body:Record<string,unknown>}>=[]
 const saveRequests:Array<Record<string,unknown>>=[]
 await page.route('**/api/**',async route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname,method=request.method()
  const respond=(data:unknown,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(status>=400?{success:false,error:{message:data}}:{success:true,data})})
  if(path==='/api/auth/session'&&method==='GET')return respond({user:{id:'e2e-user',username:'Usuario de prueba',email:'e2e@example.invalid',roles:['USER'],mfa:false},csrfToken:'csrf-token-de-prueba'})
  if(path==='/api/components'&&method==='GET')return respond(catalogo)
  if(path==='/api/favorites'&&method==='GET')return respond([])
  if(path==='/api/builds'&&method==='GET')return respond(savedBuilds)
  if(path==='/api/compatibility/check'&&method==='POST')return respond({total:0,warnings:[],compatibility:diagnostico})
  if((path==='/api/v1/builds/generate'||path==='/api/v1/builds/mixed')&&method==='POST'){
   const body=request.postDataJSON() as Record<string,unknown>
   generationRequests.push({path,body})
   if(Number(body.presupuesto)<4_000_000)return respond('El presupuesto es insuficiente para cubrir el precio mínimo de todas las categorías.',422)
   const fixedIds=(body.componente_ids_fijos as string[]|undefined)??[]
   return respond({perfil:body.uso,presupuesto:body.presupuesto,total:null,subtotal_conocido:3_500_000,presupuesto_verificable:false,moneda:'COP',componente_ids:componentesPropuesta.map(item=>item.id),componente_ids_fijos:fixedIds,componentes:componentesPropuesta,compatibilidad:{compatible:true,errores:[],advertencias:[]},diagnostico:diagnosticoParcial,advertencias:['Presupuesto no verificable: hay componentes sin precio.']})
  }
  if(path==='/api/builds'&&method==='POST'){
   const body=request.postDataJSON() as Record<string,unknown>
   saveRequests.push(body)
   const build={id:`saved-${savedBuilds.length+1}`,name:body.name,mode:body.mode,budget:body.budget,profile:body.profile,total:null,subtotal:3_500_000,presupuestoVerificable:false,componentIds:body.componentIds,components:componentesPropuesta,changes:[],draft:true,updatedAt:'2026-11-29T00:00:00.000Z',warnings:['Presupuesto no verificable: hay componentes sin precio.'],compatibility:diagnosticoParcial}
   savedBuilds.push(build)
   return respond(build)
  }
  return respond(`Ruta simulada no configurada: ${method} ${path}`,404)
 })

 await page.goto(base+'/#/builder')
 await expect(page.getByRole('heading',{name:/Diseña tu próxima máquina/})).toBeVisible()
 await page.getByRole('button',{name:'Automático',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Motherboard sin precio'})).toBeVisible()
 await expect(page.getByText('Precio desconocido')).toBeVisible()
 await page.getByLabel('Presupuesto máximo (COP)').fill('6000000')
 await page.getByRole('button',{name:'Generar propuesta',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Propuesta para revisar'})).toBeVisible()
 await expect(page.locator('section[aria-live="polite"].module-section .home-cards article')).toHaveCount(8)
 await expect(page.getByText('SUBTOTAL DE COMPONENTES CON PRECIO · COP')).toBeVisible()
 await expect(page.locator('p[role="alert"]').filter({hasText:'Presupuesto no verificable: hay componentes sin precio.'})).toBeVisible()
 expect(saveRequests).toHaveLength(0)

 await page.getByLabel('Presupuesto máximo (COP)').fill('1')
 await page.getByRole('button',{name:'Generar propuesta',exact:true}).click()
 await expect(page.getByRole('alert')).toContainText('El presupuesto es insuficiente')
 await page.getByLabel('Presupuesto máximo (COP)').fill('6000000')
 await page.getByRole('button',{name:'Generar propuesta',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Propuesta para revisar'})).toBeVisible()
 await page.getByRole('button',{name:'Guardar borrador privado',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Mi próximo build',exact:true})).toBeVisible()
 expect(saveRequests).toHaveLength(1)
 expect(saveRequests[0]?.mode).toBe('automatic')

 await page.getByRole('button',{name:'Mixto',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Motherboard sin precio'})).toBeVisible()
 await page.getByRole('button',{name:'Fijar para el modo mixto'}).click()
 await page.getByRole('button',{name:'Completar piezas restantes',exact:true}).click()
 await expect(page.locator('p[role="alert"]').filter({hasText:'Presupuesto no verificable: hay componentes sin precio.'})).toBeVisible()
 await expect(page.getByText('Pieza fijada · conservada')).toBeVisible()
 const mixedRequest=generationRequests.find(item=>item.path==='/api/v1/builds/mixed')
 expect(mixedRequest?.body.componente_ids_fijos).toEqual(['motherboard-sin-precio'])
 expect(generationRequests.some(item=>item.path==='/api/v1/builds/generate')).toBe(true)
})

test('recorrido real: administrador, usuario, conflicto, guardado y segunda cuenta',async({browser})=>{
 test.setTimeout(120000)
 test.skip(process.env.E2E_ALLOW_DATA_WRITES !== 'true','Requiere E2E_ALLOW_DATA_WRITES=true y un entorno de pruebas aislado: modifica componentes y crea cuentas.')
 test.skip(!email||!password,'Requiere MySQL con datos de prueba y E2E_ADMIN_EMAIL/PASSWORD de un administrador de pruebas; E2E_ADMIN_TOTP_SECRET es opcional durante la configuración inicial.')
 const adminContext=await browser.newContext(),admin=await adminContext.newPage()
 const userContext=await browser.newContext(),user=await userContext.newPage()
 const suffix=randomUUID().slice(0,8),buildName='Recorrido '+suffix
 try{
 await admin.goto(base+'/#/login')
 await admin.getByLabel('Correo electrónico').fill(email!)
 await admin.getByLabel('Contraseña',{exact:true}).fill(password!)
 await admin.getByRole('button',{name:'Iniciar sesión',exact:true}).click()
 const activeSecret=secret || await admin.locator('code').innerText()
 const otp=new OTPAuth.TOTP({secret:OTPAuth.Secret.fromBase32(activeSecret)})
 await admin.getByLabel('Código de autenticación').fill(otp.generate())
 await admin.getByRole('button',{name:'Verificar código'}).click()
 await admin.getByRole('link',{name:'Administración',exact:true}).click()
 await admin.getByRole('button',{name:'Editar AMD Ryzen 5 7600',exact:true}).click()
 await admin.getByLabel('Descripción',{exact:true}).fill('Ficha de prueba editada desde navegador '+suffix)
 await admin.getByRole('button',{name:'Guardar componente',exact:true}).click()
 await expect(admin.getByText('Componente guardado en la base de datos.')).toBeVisible()
 await user.goto(base+'/#/register')
 await user.getByLabel('Nombre de usuario').fill('Explorador '+suffix)
 await user.getByLabel('Correo electrónico').fill(`e2e-${suffix}@example.invalid`)
 await user.getByLabel('Contraseña',{exact:true}).fill('E2E test password 123!')
 await user.getByLabel('Confirmar contraseña').fill('E2E test password 123!')
 await user.getByRole('button',{name:'Crear cuenta',exact:true}).click()
 await user.getByRole('link',{name:'Catálogo',exact:true}).click()
 await expect(user.getByText('Ficha de prueba editada desde navegador '+suffix,{exact:true})).toBeVisible()
 await user.getByRole('link',{name:'Ofertas',exact:true}).click()
 await expect(user.getByRole('heading',{name:'Comparar hardware lado a lado',exact:true})).toBeVisible()
 await user.getByLabel('Componente A',{exact:true}).selectOption('cpu-1')
 await user.getByLabel('Componente B',{exact:true}).selectOption('cpu-2')
 await expect(user.getByText('Diferencia estimada',{exact:true})).toBeVisible()
 await user.getByRole('link',{name:'Constructor',exact:true}).click()
 await user.getByLabel('Presupuesto máximo (COP)').fill('5000000')
 await user.getByLabel('Procesadores',{exact:true}).selectOption('cpu-4')
 await user.getByLabel('Motherboards',{exact:true}).selectOption('motherboard-1')
 await expect(user.getByText('El procesador y la placa tienen sockets diferentes.')).toBeVisible()
 await user.getByLabel('Procesadores',{exact:true}).selectOption('cpu-1')
 for(const [label,id] of [['Tarjetas gráficas','gpu-1'],['Memoria RAM','ram-1'],['Almacenamiento','storage-1'],['Fuentes de poder','psu-1'],['Gabinetes','case-1'],['Refrigeración','cooler-1']])await user.getByLabel(label,{exact:true}).selectOption(id)
 await expect(user.locator('.chip').filter({hasText:/^Compatible con las reglas comprobadas$/})).toBeVisible()
 await user.getByLabel('Nombre del ensamble').fill(buildName)
 const savedResponse=user.waitForResponse(r=>r.url().endsWith('/api/builds')&&r.request().method()==='POST')
 await user.getByRole('button',{name:'Guardar ensamble',exact:true}).click()
 const savedBody=await (await savedResponse).json() as {data:{id:string}}
 const buildId=savedBody.data.id
 await expect(user.getByRole('heading',{name:buildName,exact:true})).toBeVisible({timeout:15000})
 await user.reload()
 await expect(user.getByRole('button',{name:'Cerrar sesión',exact:true})).toBeVisible({timeout:20000})
 await expect(user.getByRole('heading',{name:buildName,exact:true})).toBeVisible({timeout:15000})
 if(process.env.E2E_RESTART_URL){const restarted=await fetch(process.env.E2E_RESTART_URL,{method:'POST'});expect(restarted.ok).toBe(true);await user.reload();await expect(user.getByRole('button',{name:'Cerrar sesión',exact:true})).toBeVisible({timeout:20000});await expect(user.getByRole('heading',{name:buildName,exact:true})).toBeVisible({timeout:15000})}
 await user.getByRole('button',{name:'Cerrar sesión',exact:true}).click()
 await expect(user.getByRole('button',{name:'Registrarse',exact:true})).toBeVisible()
 await user.goto(base+'/#/login')
 await user.getByLabel('Correo electrónico').fill(`e2e-${suffix}@example.invalid`)
 await user.getByLabel('Contraseña',{exact:true}).fill('E2E test password 123!')
 await user.getByRole('button',{name:'Iniciar sesión',exact:true}).click()
 await user.getByRole('link',{name:'Constructor',exact:true}).click()
 await expect(user.getByRole('heading',{name:buildName,exact:true})).toBeVisible({timeout:15000})
 await user.getByRole('button',{name:'Cargar configuración',exact:true}).click()
 await expect(user.getByLabel('Nombre del ensamble')).toHaveValue(buildName,{timeout:15000})
 await user.getByLabel('Nombre del ensamble').fill(buildName+' actualizado')
 await user.getByRole('button',{name:'Actualizar ensamble',exact:true}).click()
 await expect(user.getByRole('heading',{name:buildName+' actualizado',exact:true})).toBeVisible({timeout:15000})
 await user.getByRole('button',{name:'Cerrar sesión',exact:true}).click()
 await expect(user.getByRole('button',{name:'Registrarse',exact:true})).toBeVisible()
 await user.goto(base+'/#/register')
 await user.getByLabel('Nombre de usuario').fill('Otra cuenta '+suffix)
 await user.getByLabel('Correo electrónico').fill(`other-e2e-${suffix}@example.invalid`)
 await user.getByLabel('Contraseña',{exact:true}).fill('E2E other password 123!')
 await user.getByLabel('Confirmar contraseña').fill('E2E other password 123!')
 await user.getByRole('button',{name:'Crear cuenta',exact:true}).click()
 await user.getByRole('link',{name:'Constructor',exact:true}).click()
 await expect(user.getByRole('heading',{name:buildName+' actualizado',exact:true})).toHaveCount(0)
 const current=await user.request.get(base+'/api/auth/session')
 const currentBody=await current.json() as {data:{csrfToken:string}}
 for(const method of ['GET','PUT','DELETE']){const denied=await user.request.fetch(base+'/api/builds/'+buildId,{method,headers:{'X-CSRF-Token':currentBody.data.csrfToken,Origin:base},...(method==='PUT'?{data:{name:'Intento ajeno',mode:'manual',budget:5000000,profile:'gaming',componentIds:[]}}:{})});expect(denied.status()).toBe(404)}
 const deniedCatalog=await user.request.post(base+'/api/components',{headers:{'X-CSRF-Token':currentBody.data.csrfToken,Origin:base},data:{}});expect(deniedCatalog.status()).toBe(403)
 }finally{await adminContext.close();await userContext.close()}
})
