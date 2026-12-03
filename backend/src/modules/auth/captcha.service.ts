import { env } from '../../config/env.js';
import { ApiError } from '../../domain.js';

const verifyUrl = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export function captchaConfig() {
    const configured = Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY);
    return {
        enabled: configured,
        required: env.TURNSTILE_REQUIRED || process.env.NODE_ENV === 'production',
        siteKey: env.TURNSTILE_SITE_KEY || null,
    };
}

export type CaptchaAction = 'login' | 'register' | 'recovery' | 'google';

/** Valida el token en Cloudflare y lo vincula a la acción y al dominio previstos. */
export async function verifyCaptcha(token: unknown, action: CaptchaAction) {
    const config = captchaConfig();
    const hasSiteKey = Boolean(env.TURNSTILE_SITE_KEY);
    const hasSecretKey = Boolean(env.TURNSTILE_SECRET_KEY);

    if (!hasSiteKey && !hasSecretKey && !config.required) return;
    if (!hasSiteKey || !hasSecretKey) {
        throw new ApiError(503, 'La verificación CAPTCHA no está configurada correctamente.');
    }
    if (typeof token !== 'string' || token.length < 1 || token.length > 2048) {
        throw new ApiError(400, 'Completa la verificación CAPTCHA e inténtalo de nuevo.');
    }

    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });

    let result: { success?: boolean; action?: string; hostname?: string };
    try {
        const response = await fetch(verifyUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) throw new Error('Turnstile respondió con un error HTTP.');
        result = await response.json() as typeof result;
    } catch {
        throw new ApiError(503, 'La verificación CAPTCHA no está disponible. Inténtalo de nuevo.');
    }

    let expectedHostname: string;
    try {
        expectedHostname = new URL(env.FRONTEND_URL).hostname;
    } catch {
        throw new ApiError(503, 'La configuración del CAPTCHA no es válida.');
    }
    const allowCloudflareTestResponse = env.TURNSTILE_TEST_MODE && process.env.NODE_ENV !== 'production'
        && result.hostname === 'example.com' && result.action === undefined;
    if (result.success !== true || (!allowCloudflareTestResponse && (result.action !== action || result.hostname !== expectedHostname))) {
        throw new ApiError(401, 'La verificación CAPTCHA venció o no es válida. Inténtalo de nuevo.');
    }
}

export const verifyLoginCaptcha = (token: unknown) => verifyCaptcha(token, 'login');

// Permite desplegar backend y frontend por etapas; la protección queda activa por defecto.
export const expandedCaptchaEnabled = () => process.env.AUTH_CAPTCHA_EXPANDED !== 'false';
export async function verifyAdditionalCaptcha(token: unknown, action: Exclude<CaptchaAction, 'login'>) {
    if (expandedCaptchaEnabled()) await verifyCaptcha(token, action);
}
