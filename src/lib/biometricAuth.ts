const BIOMETRIC_CRED_KEY = 'mi_finanza_biometric_cred_v1';

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function isBiometricAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    return false;
  }
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export function isBiometricLockEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(localStorage.getItem(BIOMETRIC_CRED_KEY));
  } catch {
    return false;
  }
}

export function disableBiometricLock(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(BIOMETRIC_CRED_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function enableBiometricLock(): Promise<{ ok: boolean; error?: string }> {
  const available = await isBiometricAvailable();
  if (!available) {
    return {
      ok: false,
      error: 'Tu navegador o dispositivo no soporta Face ID / Huella sobre esta conexión.',
    };
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'Mi Finanza',
          id: window.location.hostname,
        },
        user: {
          id: userId,
          name: 'propietario@mifinanza.local',
          displayName: 'Propietario',
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },   // ES256 (iOS / Android)
          { alg: -257, type: 'public-key' }, // RS256 (Windows Hello / fallback)
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, error: 'No se completó el registro biométrico.' };
    }

    localStorage.setItem(BIOMETRIC_CRED_KEY, toBase64Url(credential.rawId));
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Verificación cancelada';
    return {
      ok: false,
      error: message.includes('NotAllowedError') || message.includes('cancel')
        ? 'Cancelaste la verificación biométrica.'
        : 'No se pudo activar Face ID / Huella en este dispositivo.',
    };
  }
}

export async function verifyBiometricUnlock(): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    return { ok: false, error: 'WebAuthn no disponible.' };
  }

  const storedId = localStorage.getItem(BIOMETRIC_CRED_KEY);
  if (!storedId) {
    return { ok: true };
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const credBytes = fromBase64Url(storedId);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            id: credBytes.buffer as ArrayBuffer,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    if (!assertion) {
      return { ok: false, error: 'No se pudo validar tu identidad.' };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Verificación cancelada o no reconocida. Toca el botón para intentar de nuevo.',
    };
  }
}
