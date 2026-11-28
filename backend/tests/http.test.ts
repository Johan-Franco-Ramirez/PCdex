import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
process.env.DATABASE_URL='mysql://pcdex:unused@127.0.0.1:1/pcdex_tests_no_connection';
process.env.SESSION_SECRET='clave-ficticia-solo-para-pruebas-con-mas-de-32-caracteres';
let server:Server,base:string,cookie:string,csrf:string;
const sessions=new Map<string,{id:string;data:string;expiresAt:Date}>();
before(async()=>{
 const {prisma}=await import('../src/config/database.js');
 // Se simula exclusivamente el almacén de sesiones; MySQL permanece inaccesible.
 Object.defineProperty(prisma,'session',{configurable:true,value:{
  findUnique:async (args:{where:{id:string}})=>sessions.get(args.where.id)??null,
  upsert:async (args:{where:{id:string};update:{data:string;expiresAt:Date}})=>{const row={id:args.where.id,...args.update};sessions.set(row.id,row);return row;},
  updateMany:async()=>({count:1}),
 }});
 Object.defineProperty(prisma,'user',{configurable:true,value:{findUnique:async()=>({id:'http-test',email:'http@example.invalid',username:'Prueba',credentialVersion:0,roles:[]})}});
 const {createApp}=await import('../src/app.js');
 await new Promise<void>(resolve=>{server=createApp().listen(0,'127.0.0.1',()=>resolve());});
 const address=server.address();if(!address||typeof address==='string')throw Error('No se pudo abrir puerto de prueba.');base=`http://127.0.0.1:${address.port}`;
 const response=await fetch(base+'/api/auth/session');
 const value=response.headers.get('set-cookie')?.split(';')[0];assert.ok(value);cookie=value;
 csrf=((await response.json()) as {data:{csrfToken:string}}).data.csrfToken;
 const stored=[...sessions.values()][0];assert.ok(stored);
 stored.data=JSON.stringify({...JSON.parse(stored.data),userId:'http-test',credentialVersion:0});
});
after(async()=>{if(server)await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));const {prisma}=await import('../src/config/database.js');await prisma.$disconnect();});
test('health informa cuando MySQL no está disponible',async()=>{const response=await fetch(base+'/health');assert.equal(response.status,500);});
test('catálogo rechaza filtros inválidos antes de consultar la BD',async()=>{const response=await fetch(base+'/api/componentes?limit=101');assert.equal(response.status,400);assert.equal((await response.json() as {error:{codigo:string}}).error.codigo,'ENTRADA_INVALIDA');});
test('validar exige un arreglo de IDs y no admite especificaciones del cliente',async()=>{const response=await fetch(base+'/api/builds/validar',{method:'POST',headers:{'Content-Type':'application/json',cookie,'x-csrf-token':csrf},body:JSON.stringify({componente_ids:['x'],tdp:0})});assert.equal(response.status,400);});
test('generar rechaza presupuestos inválidos sin ejecutar consultas',async()=>{const response=await fetch(base+'/api/builds/generar',{method:'POST',headers:{'Content-Type':'application/json',cookie,'x-csrf-token':csrf},body:JSON.stringify({presupuesto:-1,uso:'gaming'})});assert.equal(response.status,400);});
test('las operaciones sin CSRF se rechazan antes de llegar a la lógica',async()=>{const response=await fetch(base+'/api/builds/validar',{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({componente_ids:['x']})});assert.equal(response.status,403);});
test('JSON mal formado y rutas desconocidas tienen errores consistentes',async()=>{const response=await fetch(base+'/api/builds/generar',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'});assert.equal(response.status,400);assert.equal((await response.json() as {error:{codigo:string}}).error.codigo,'JSON_INVALIDO');assert.equal((await fetch(base+'/no-existe')).status,404);});
