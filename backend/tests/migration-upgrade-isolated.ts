// Solo opera sobre MySQL desechable y registros inventados para probar una actualización.
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { assertIsolatedDatabase } from './email-proof.js';

assertIsolatedDatabase();
const db = new PrismaClient();
const userId='test-upgrade-user', componentId='test-upgrade-component', buildId='test-upgrade-build';
try {
 if (process.argv[2] === 'seed') {
  await db.user.create({data:{id:userId,email:'upgrade@example.invalid',username:'Prueba',passwordHash:'hash-ficticio'}});
  await db.category.create({data:{id:'testcpu',name:'CPU de prueba'}});
  await db.component.create({data:{id:componentId,name:'CPU de prueba',category:'testcpu',brand:'Prueba',model:'Modelo',description:'Datos inventados',priceKind:'DEMO'}});
  await db.favorite.create({data:{userId,componentId}});
  await db.pcBuild.create({data:{id:buildId,ownerId:userId,name:'Ensamble de prueba',mode:'manual',budget:100,total:50,profile:'general',compatibility:'{}',warnings:'[]',items:{create:{componentId,category:'testcpu',priceSnapshot:50,componentSnapshot:'{}'}}}});
  await db.chatConversation.create({data:{id:'test-upgrade-chat',userId,title:'Chat de prueba',messages:{create:{role:'user',content:'Mensaje de prueba'}}}});
  console.log('Datos inventados insertados en el esquema previo.');
 } else if (process.argv[2] === 'verify') {
  const user=await db.user.findUniqueOrThrow({where:{id:userId},include:{favorites:true,builds:{include:{items:true}},chatConversations:{include:{messages:true}}}});
  assert.equal(user.email,'upgrade@example.invalid'); assert.equal(user.passwordHash,'hash-ficticio');
  assert.equal(user.favorites.length,1); assert.equal(user.favorites[0]?.componentId,componentId);
  assert.equal(user.builds.length,1); assert.equal(user.builds[0]?.items[0]?.componentId,componentId);
  assert.equal(user.chatConversations[0]?.messages[0]?.content,'Mensaje de prueba');
  await db.passwordReset.create({data:{userId,tokenHash:'a'.repeat(64),expiresAt:new Date(Date.now()+60000)}});
  assert.ok(await db.passwordReset.findUnique({where:{userId}}));
  console.log('Migración y restauración conservaron usuario, favorito, ensamble y chat de prueba.');
 } else throw new Error('Operación de prueba no reconocida.');
} finally {await db.$disconnect()}