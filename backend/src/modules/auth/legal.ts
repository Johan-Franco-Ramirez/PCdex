/* PCdex: Validacion y trazabilidad de consentimiento legal en el servidor (terminos y privacidad). */
import { ApiError } from '../../domain.js';

export const TERMS_VERSION = '1.0.0';
export const PRIVACY_VERSION = '1.0.0';
export const LEGAL_UPDATED_AT = '2026-12-09';

export type LegalAcceptanceMethod = 'register' | 'google_oauth' | 'profile_update';

export interface SessionLegalConsent {
    termsVersion: string;
    privacyVersion: string;
    acceptedAt: string;
    method: LegalAcceptanceMethod;
    userId?: string;
}

export interface LegalStatusView {
    termsVersion: string;
    privacyVersion: string;
    updatedAt: string;
    accepted: boolean;
    acceptedTermsVersion: string | null;
    acceptedPrivacyVersion: string | null;
    acceptedAt: string | null;
    method: LegalAcceptanceMethod | null;
    persistedInDatabase: false;
    persistenceNote: string;
}

const FORBIDDEN_CLIENT_LEGAL_FIELDS = [
    'acceptedAt',
    'accepted_at',
    'termsVersion',
    'privacyVersion',
    'version',
    'userId',
    'method',
] as const;

/** Valida que el usuario haya aceptado expresamente ambos documentos sin manipular metadatos del servidor. */
export function assertLegalConsentAccepted(body: Record<string, unknown>): void {
    for (const field of FORBIDDEN_CLIENT_LEGAL_FIELDS) {
        if (field in body) {
            throw new ApiError(
                400,
                'La fecha, versión y titularidad del consentimiento legal son asignadas exclusivamente por el servidor.',
            );
        }
    }
    if (body.acceptTerms !== true) {
        throw new ApiError(400, 'Debes leer y aceptar los Términos y Condiciones de Uso de PCdex.');
    }
    if (body.acceptPrivacy !== true) {
        throw new ApiError(
            400,
            'Debes leer la Política de Privacidad y autorizar el tratamiento de tus datos personales.',
        );
    }
}

/** Genera un registro de consentimiento sellado exclusivamente por el servidor. */
export function createServerLegalConsent(method: LegalAcceptanceMethod, userId?: string): SessionLegalConsent {
    return {
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
        acceptedAt: new Date().toISOString(),
        method,
        ...(userId ? { userId } : {}),
    };
}

/** Construye la vista publica de estado legal para la sesion activa, marcando que MySQL aun requiere migracion aprobada. */
export function legalStatusForSession(
    consent: SessionLegalConsent | undefined,
    activeUserId: string | null,
): LegalStatusView {
    const matchesUser = !activeUserId || !consent?.userId || consent.userId === activeUserId;
    const matchesVersions = !!consent
        && consent.termsVersion === TERMS_VERSION
        && consent.privacyVersion === PRIVACY_VERSION;
    const accepted = !!consent && matchesUser && matchesVersions;

    return {
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
        updatedAt: LEGAL_UPDATED_AT,
        accepted,
        acceptedTermsVersion: accepted && consent ? consent.termsVersion : null,
        acceptedPrivacyVersion: accepted && consent ? consent.privacyVersion : null,
        acceptedAt: accepted && consent ? consent.acceptedAt : null,
        method: accepted && consent ? consent.method : null,
        persistedInDatabase: false,
        persistenceNote:
            'Consentimiento validado por el servidor en la sesión activa. La tabla histórica UserLegalConsent en MySQL permanece propuesta hasta conciliar las migraciones de Prisma.',
    };
}
