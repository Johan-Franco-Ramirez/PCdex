import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { legacyAuthContract } from '../src/modules/auth/legacy-contract.js';

test('alias de main conserva CSRF y adapta sesión sin adivinar contraseñas', async () => {
    const original = process.env.REQUIRE_EMAIL_VERIFICATION;
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    const app=express(); app.use(express.json());
    app.use((req,res,next)=>req.method!=='GET' && req.get('x-csrf-token')!=='prueba' ? res.status(403).json({success:false,error:{message:'CSRF requerido'}}) : next());
    app.use('/api/auth',legacyAuthContract);
    app.get('/api/auth/session',(req,res)=>res.json({success:true,data:{user:req.query.active?{username:'Prueba',email:'test@example.invalid',roles:['ADMIN'],mfa:true}:null,csrfToken:'prueba'}}));
    app.post('/api/auth/register',(_req,res)=>res.status(201).json({success:true,data:{user:{username:'Prueba',email:'test@example.invalid',roles:['USER'],mfa:false},csrfToken:'prueba'}}));
    app.post('/api/auth/login',(_req,res)=>res.json({success:true,data:{user:{username:'Prueba',email:'test@example.invalid',roles:['ADMIN'],mfa:false},csrfToken:'prueba'}}));
    const server=app.listen(0,'127.0.0.1'); await once(server,'listening'); const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
        assert.equal((await fetch(`${base}/api/auth/sesion`)).status,401);
        const session=await fetch(`${base}/api/auth/sesion?active=1`); assert.equal(session.status,200);
        const body=await session.json() as {user:{role:string;hasPassword?:boolean};data:{csrfToken:string}};
        assert.equal(body.user.role,'ADMIN'); assert.equal(body.user.hasPassword,undefined); assert.equal(body.data.csrfToken,'prueba');
        assert.equal((await fetch(`${base}/api/auth/registro`,{method:'POST'})).status,403);
        const register=await fetch(`${base}/api/auth/registro`,{method:'POST',headers:{'x-csrf-token':'prueba'}}); assert.equal(register.status,201);
        assert.equal(((await register.json()) as {user:{role:string}}).user.role,'USUARIO');
        const login=await fetch(`${base}/api/auth/login`,{method:'POST',headers:{'x-csrf-token':'prueba'}});
        assert.equal(((await login.json()) as {user:{role:string}}).user.role,'USUARIO');
        process.env.REQUIRE_EMAIL_VERIFICATION='false';
        assert.equal((await fetch(`${base}/api/auth/registro`,{method:'POST',headers:{'x-csrf-token':'prueba'}})).status,503);
    } finally {
        if(original===undefined) delete process.env.REQUIRE_EMAIL_VERIFICATION; else process.env.REQUIRE_EMAIL_VERIFICATION=original;
        await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    }
});
