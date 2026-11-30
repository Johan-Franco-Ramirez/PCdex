// PCdex: Realiza comprobaciones básicas de disponibilidad de la aplicación servida por Docker.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,expect} from '@playwright/test';
const base=process.env.DOCKER_APP_URL??'http://localhost:8081';
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH});
try{
 const context=await browser.newContext();
 const page=await context.newPage();
 const pageErrors=[];
 page.on('pageerror',error=>pageErrors.push(error.name));
 const origin=new URL(base).origin;
 const apiRoot=await context.request.get(origin+'/api',{maxRedirects:0});
 assert.equal(apiRoot.status(),404);
 assert.match(apiRoot.headers()['content-type'],/application\/json/);
 if(new URL(base).hostname==='localhost'){
   const alias=new URL('/?origen=docker',base);
   alias.hostname='127.0.0.1';
   const response=await context.request.get(alias.href,{maxRedirects:0});
   assert.equal(response.status(),307);
   assert.equal(response.headers().location,origin+'/?origen=docker');
   await page.goto(alias.href+'#/ai');
   await expect(page).toHaveURL(origin+'/?origen=docker#/ai');
   await expect(page.locator('textarea')).toBeVisible();
 }
 const entry=await page.goto(base);
 assert.equal(entry.headers()['cache-control'],'no-cache');
 await expect(page).toHaveURL(origin+'/#/home');
 for(const asset of await page.locator('script[src^="/assets/"],link[href^="/assets/"]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('src')||node.getAttribute('href')))){
   const response=await context.request.get(origin+asset);
   assert.equal(response.status(),200);
   assert.match(response.headers()['cache-control']??'',/immutable/);
 }
 const components=await context.request.get(base+'/api/components?limit=100');
 assert.equal(components.status(),200);
 const catalog=await components.json();
 assert.ok(catalog.data.length>=40);
 assert.equal(new Set(catalog.data.map(x=>x.category)).size,8);
 const session=await context.request.get(base+'/api/auth/session');
 assert.equal(session.status(),200);
 assert.equal((await session.json()).data.user,null);
 const cookie=(await context.cookies()).find(x=>x.name==='pcdex.sid');
 assert.ok(cookie?.httpOnly);
 assert.equal(cookie.sameSite,'Lax');
 assert.equal(cookie.domain,new URL(base).hostname);
 await page.getByRole('link',{name:'Catálogo',exact:true}).click();
 await expect(page.locator('.catalog-card')).toHaveCount(catalog.meta.total,{timeout:15000});
 await page.goto(base+'/#/admin');
 await expect(page.getByRole('heading',{name:'Bienvenido de nuevo'})).toBeVisible();
 await page.goto(base+'/#/catalog');
 await expect(page.locator('.catalog-card')).toHaveCount(catalog.meta.total,{timeout:15000});
 await mkdir('test-results',{recursive:true});
 assert.deepEqual(pageErrors,[]);
 await page.screenshot({path:'test-results/docker-catalog.png',fullPage:false});
 console.log('Docker: Nginx, API, MySQL, 8 categorías, catálogo, cookie HttpOnly y bloqueo administrativo verificados.');
}finally{await browser.close()}
