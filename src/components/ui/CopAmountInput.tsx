'use client';

import React from 'react';

interface CopAmountInputProps {
  id?: string;
  value: string;
  onValueChange: (rawNumeric: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

/**
 * Formats integer COP amounts with thousands separators (`4.134.000`) live while typing,
 * while emitting clean numeric strings (`"4134000"`) to state handlers.
 */
export function CopAmountInput({
  id,
  value,
  onValueChange,
  placeholder = 'Monto COP',
  className = '',
  ariaLabel,
}: CopAmountInputProps) {
  const digits = value.replace(/[^0-9]/g, '');
  const formatted = digits
    ? new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(digits))
    : '';

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      value={formatted}
      onChange={(e) => {
        const nextDigits = e.target.value.replace(/[^0-9]/g, '');
        onValueChange(nextDigits);
      }}
      placeholder={placeholder}
      className={`tabular-nums ${className}`}
    />
  );
}
