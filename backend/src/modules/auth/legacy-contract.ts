import type { RequestHandler } from 'express';

/**
 * Conserva nombres de rutas usados por main sin saltar la sesión ni CSRF.
 * El cliente antiguo debe obtener el token CSRF antes de enviar escrituras.
 */
export const legacyAuthContract: RequestHandler = (req, res, next) => {
    const originalPath = req.path;
    const aliases: Record<string, string> = {
        '/sesion':'/session',
        '/registro':'/register',
        '/verificacion/correo':'/verification/email',
    };
    const target = aliases[originalPath];
    if (originalPath === '/registro' && process.env.REQUIRE_EMAIL_VERIFICATION !== 'true') {
        return res.status(503).json({success:false,error:{message:'La verificación por correo aún no está activada.',mensaje:'La verificación por correo aún no está activada.',codigo:'VERIFICACION_NO_DISPONIBLE'}});
    }
    if (target) req.url = target + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '');
    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
        if (!body || typeof body !== 'object' || Array.isArray(body)) return originalJson(body);
        const payload = body as Record<string, unknown>;
        const data = payload.data && typeof payload.data === 'object' ? payload.data as Record<string, unknown> : undefined;
        const user = data?.user && typeof data.user === 'object' ? data.user as Record<string, unknown> : undefined;
        const error = payload.error && typeof payload.error === 'object' ? payload.error as Record<string, unknown> : undefined;
        if (originalPath === '/sesion' && !user && res.statusCode < 400) {
            res.status(401);
            return originalJson({...payload,error:{message:'Inicia sesión para continuar.',mensaje:'Inicia sesión para continuar.',codigo:'SIN_SESION'}});
        }
        const roles = Array.isArray(user?.roles) ? user.roles : [];
        const legacyUser = user && typeof user.username === 'string' && typeof user.email === 'string'
            ? {username:user.username,email:user.email,role:roles.includes('ADMIN') && user.mfa === true ? 'ADMIN' : 'USUARIO'}
            : undefined;
        // No se infiere hasPassword para cuentas Google con contraseñas aleatorias históricas.
        const legacyError = error ? {...error,mensaje:error.message ?? error.mensaje,codigo:error.codigo ?? 'ERROR_HTTP'} : undefined;
        return originalJson({...payload,...(legacyUser ? {user:legacyUser} : {}),...(data?.csrfToken ? {csrfToken:data.csrfToken} : {}),...(data?.loggedOut ? {ok:true} : {}),...(legacyError ? {error:legacyError} : {})});
    };
    next();
};
