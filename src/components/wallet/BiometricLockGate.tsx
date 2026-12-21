'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { isBiometricLockEnabled, verifyBiometricUnlock } from '@/lib/biometricAuth';
import { Fingerprint, ShieldCheck, Lock } from 'lucide-react';

export function BiometricLockGate({ children }: { children: React.ReactNode }) {
  const [checked, setChecked] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const attemptUnlock = useCallback(async () => {
    setIsVerifying(true);
    setErrorMsg(null);
    const res = await verifyBiometricUnlock();
    setIsVerifying(false);
    if (res.ok) {
      setIsLocked(false);
    } else {
      setErrorMsg(res.error || 'No se pudo desbloquear.');
    }
  }, []);

  useEffect(() => {
    const enabled = isBiometricLockEnabled();
    setIsLocked(enabled);
    setChecked(true);
    if (enabled) {
      void attemptUnlock();
    }
  }, [attemptUnlock]);

  if (!checked) {
    return null;
  }

  if (isLocked) {
    return (
      <div className="min-h-screen bg-[var(--surface-base)] text-[var(--text-primary)] flex flex-col items-center justify-center p-6 text-center">
        <div
          style={{ boxShadow: 'var(--card-shadow)' }}
          className="w-full max-w-sm bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[28px] p-8 space-y-6"
        >
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--border-accent)] flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              Acceso Protegido
            </h1>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Verifica tu <strong>Face ID, Touch ID o Huella</strong> para ver tus saldos y movimientos.
            </p>
          </div>

          {errorMsg && (
            <p className="text-xs text-[var(--accent-rose)] bg-[var(--accent-rose-soft)] border border-[var(--accent-rose)]/25 rounded-xl p-3">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            onClick={() => void attemptUnlock()}
            disabled={isVerifying}
            className="w-full min-h-[48px] rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-50 shadow-sm"
          >
            <Fingerprint className="w-5 h-5" />
            <span>{isVerifying ? 'Verificando...' : 'Desbloquear ahora'}</span>
          </button>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-tertiary)]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
            <span>Verificación local en tu dispositivo</span>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
