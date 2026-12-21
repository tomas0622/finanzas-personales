'use client';

import React from 'react';
import { Home, Receipt, CreditCard, TrendingUp, Plus } from 'lucide-react';

export type MobileTabId = 'hoy' | 'gastos' | 'tarjeta' | 'futuro';

interface BottomTabBarProps {
  activeTab: MobileTabId;
  onSelectTab: (tab: MobileTabId) => void;
  onQuickAdd: () => void;
}

export function BottomTabBar({ activeTab, onSelectTab, onQuickAdd }: BottomTabBarProps) {
  const TabButton = ({
    id,
    label,
    icon,
  }: {
    id: MobileTabId;
    label: string;
    icon: React.ReactNode;
  }) => {
    const active = activeTab === id;
    return (
      <button
        type="button"
        onClick={() => onSelectTab(id)}
        className={`flex-1 min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-2xl transition-all active:scale-95 ${
          active
            ? 'text-[var(--text-primary)] font-semibold'
            : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
        }`}
      >
        <div
          className={`transition-transform ${
            active ? 'scale-110 text-[var(--accent-blue)]' : ''
          }`}
        >
          {icon}
        </div>
        <span className="text-[11px] tracking-tight">{label}</span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--header-bg)] backdrop-blur-xl border-t border-[var(--header-border)] px-3 pt-1.5 safe-bottom"
    >
      <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
        <TabButton id="hoy" label="Hoy" icon={<Home className="w-5 h-5" />} />
        <TabButton id="gastos" label="Gastos" icon={<Receipt className="w-5 h-5" />} />

        {/* Botón Central Rápido (+) en Thumb Zone */}
        <button
          type="button"
          onClick={onQuickAdd}
          aria-label="Registrar gasto rápido"
          className="w-12 h-12 -mt-4 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] flex items-center justify-center shadow-lg border border-[var(--border-primary)] active:scale-90 transition-transform shrink-0"
        >
          <Plus className="w-6 h-6" />
        </button>

        <TabButton id="tarjeta" label="Tarjetas" icon={<CreditCard className="w-5 h-5" />} />
        <TabButton id="futuro" label="Futuro" icon={<TrendingUp className="w-5 h-5" />} />
      </div>
    </nav>
  );
}
