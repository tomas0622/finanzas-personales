'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  isBiometricLockEnabled,
  isBiometricAvailable,
  enableBiometricLock,
  verifyBiometricUnlock,
} from '@/lib/biometricAuth';
import { Fingerprint, ShieldCheck, Lock, KeyRound } from 'lucide-react';

const LOCAL_PIN_KEY = 'mi_finanza_local_pin_v1';
const SESSION_UNLOCK_KEY = 'mi_finanza_session_unlocked';

async function hashPin(pin: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return pin;
}

export function BiometricLockGate({ children }: { children: React.ReactNode }) {
  const [checked, setChecked] = useState(false);
  const [isLocked, setIsLocked] = useState(true);
  const [serverPinRequired, setServerPinRequired] = useState(false);
  const [hasLocalPin, setHasLocalPin] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [offerBiometricSetup, setOfferBiometricSetup] = useState(false);

  const [pinInput, setPinInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const attemptBiometric = useCallback(async () => {
    setIsVerifying(true);
    setErrorMsg(null);
    const res = await verifyBiometricUnlock();
    setIsVerifying(false);
    if (res.ok) {
      try {
        sessionStorage.setItem(SESSION_UNLOCK_KEY, '1');
      } catch {
        // ignore
      }
      setIsLocked(false);
    } else {
      setErrorMsg(res.error || 'No se pudo verificar biometría. Usa tu PIN.');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function initLock() {
      const bioOn = isBiometricLockEnabled();
      const bioSupport = await isBiometricAvailable();
      let localHash = '';
      let unlockedSession = false;
      try {
        localHash = localStorage.getItem(LOCAL_PIN_KEY) || '';
        unlockedSession = sessionStorage.getItem(SESSION_UNLOCK_KEY) === '1';
      } catch {
        // ignore
      }

      let serverAuth = false;
      let serverReq = false;
      try {
        const res = await fetch('/api/auth', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { authenticated?: boolean; serverPinRequired?: boolean };
          serverAuth = Boolean(data.authenticated);
          serverReq = Boolean(data.serverPinRequired);
        }
      } catch {
        // offline fallback
      }

      if (cancelled) return;
      setServerPinRequired(serverReq);
      setHasLocalPin(Boolean(localHash));
      setBiometricEnabled(bioOn);
      setBiometricSupported(bioSupport);

      if (serverReq) {
        setIsLocked(!serverAuth);
        if (!serverAuth && bioOn) {
          // On server-PIN mode, biometric still needs server session if expired
          setIsLocked(true);
        }
      } else if (localHash) {
        const locked = !unlockedSession;
        setIsLocked(locked);
        if (locked && bioOn) {
          void attemptBiometric();
        }
      } else {
        // First visit without server PIN: prompt to create a local PIN for privacy
        setIsLocked(true);
      }
      setChecked(true);
    }

    void initLock();
    return () => {
      cancelled = true;
    };
  }, [attemptBiometric]);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (cleaned.length < 4) {
      setErrorMsg('El PIN debe tener al menos 4 dígitos.');
      return;
    }
    setIsVerifying(true);
    setErrorMsg(null);

    try {
      if (serverPinRequired) {
        const res = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: cleaned }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          setErrorMsg(err.error || 'PIN incorrecto.');
          setIsVerifying(false);
          return;
        }
      } else {
        const hashed = await hashPin(cleaned);
        const existing = localStorage.getItem(LOCAL_PIN_KEY);
        if (!existing) {
          localStorage.setItem(LOCAL_PIN_KEY, hashed);
          setHasLocalPin(true);
        } else if (existing !== hashed) {
          setErrorMsg('PIN incorrecto.');
          setIsVerifying(false);
          return;
        }
        // Also establish session cookie if available
        await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: cleaned }),
        }).catch(() => null);
      }

      try {
        sessionStorage.setItem(SESSION_UNLOCK_KEY, '1');
      } catch {
        // ignore
      }
      setPinInput('');
      setIsVerifying(false);
      setIsLocked(false);

      if (biometricSupported && !biometricEnabled) {
        setOfferBiometricSetup(true);
      }
    } catch {
      setErrorMsg('Error validando el PIN.');
      setIsVerifying(false);
    }
  };

  const handleEnableBiometrics = async () => {
    const res = await enableBiometricLock();
    if (res.ok) {
      setBiometricEnabled(true);
    }
    setOfferBiometricSetup(false);
  };

  if (!checked) {
    return null;
  }

  if (isLocked) {
    const isSetupMode = !serverPinRequired && !hasLocalPin;
    return (
      <div className="min-h-screen bg-[var(--surface-base)] text-[var(--text-primary)] flex flex-col items-center justify-center p-6 text-center">
        <div
          style={{ boxShadow: 'var(--card-shadow)' }}
          className="w-full max-w-sm bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[28px] p-7 sm:p-8 space-y-5"
        >
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--border-accent)] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {isSetupMode ? 'Crea tu PIN privado' : 'Acceso Protegido'}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isSetupMode
                ? 'Define un PIN de 4+ dígitos para proteger tus finanzas. Luego podrás activar Face ID / Huella.'
                : 'Ingresa tu PIN personal para acceder a tus saldos, cajitas y movimientos.'}
            </p>
          </div>

          {errorMsg && (
            <p className="text-xs text-[var(--accent-rose)] bg-[var(--accent-rose-soft)] border border-[var(--accent-rose)]/25 rounded-xl p-3">
              {errorMsg}
            </p>
          )}

          <form onSubmit={handlePinSubmit} className="space-y-3">
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder={isSetupMode ? 'Nuevo PIN (ej. 4+ dígitos)' : 'Ingresa tu PIN'}
                className="w-full min-h-[48px] pl-10 pr-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-center font-mono text-base tracking-[0.25em] text-[var(--text-primary)]"
              />
            </div>

            <button
              type="submit"
              disabled={isVerifying || pinInput.trim().length < 4}
              className="w-full min-h-[48px] rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-40 shadow-sm"
            >
              <span>{isVerifying ? 'Verificando...' : isSetupMode ? 'Guardar PIN y entrar' : 'Desbloquear con PIN'}</span>
            </button>
          </form>

          {biometricEnabled && !serverPinRequired && (
            <button
              type="button"
              onClick={() => void attemptBiometric()}
              disabled={isVerifying}
              className="w-full min-h-[44px] rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              <Fingerprint className="w-4 h-4 text-[var(--accent-blue)]" />
              <span>Usar Face ID / Huella</span>
            </button>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-tertiary)]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
            <span>Privacidad protegida por PIN{biometricSupported ? ' + Face ID' : ''}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {offerBiometricSetup && (
        <div className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-md bg-[var(--surface-raised)] border border-[var(--border-accent)] rounded-2xl p-4 shadow-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Fingerprint className="w-5 h-5 text-[var(--accent-blue)] shrink-0" />
            <div className="text-xs">
              <p className="font-semibold text-[var(--text-primary)]">¿Activar Face ID / Huella?</p>
              <p className="text-[11px] text-[var(--text-secondary)]">Desbloquea más rápido en tu próximo ingreso.</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleEnableBiometrics()}
              className="px-3 py-1.5 rounded-full bg-[var(--accent-blue)] text-white text-xs font-semibold"
            >
              Activar
            </button>
            <button
              type="button"
              onClick={() => setOfferBiometricSetup(false)}
              className="px-2.5 py-1.5 rounded-full text-xs text-[var(--text-secondary)]"
            >
              Luego
            </button>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
