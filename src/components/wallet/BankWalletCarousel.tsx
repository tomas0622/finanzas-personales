'use client';

import React, { useRef, useState, useEffect } from 'react';
import { CreditCardAccount } from '@/types/finance';
import { BANK_THEMES } from '@/data/banks';
import { useFinance } from '@/context/FinanceContext';
import { getConsolidatedCards, formatCop } from '@/domain/financialEngine';
import { CardEditorSheet } from '@/components/wallet/CardEditorSheet';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { Plus, Wifi, ChevronLeft, ChevronRight, Pencil, Layers } from 'lucide-react';

interface BankWalletCarouselProps {
  compact?: boolean;
}

export function BankWalletCarousel({ compact = false }: BankWalletCarouselProps) {
  const { state, setActiveCard } = useFinance();
  const cards = getConsolidatedCards(state);
  const trackRef = useRef<HTMLDivElement>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [liveStatus, setLiveStatus] = useState('');
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CreditCardAccount | null>(null);
  const [detailCard, setDetailCard] = useState<CreditCardAccount | null>(null);

  const totalMinimumAll = cards.reduce((acc, c) => acc + (c.minimumPayment || 0), 0);
  const totalDebtAll = cards.reduce((acc, c) => acc + (c.totalDebt || 0), 0);

  // Sincronizar índice cuando cambia la tarjeta activa externamente
  useEffect(() => {
    const idx = cards.findIndex((c) => c.id === state.activeCardId);
    if (idx >= 0) setCurrentIndex(idx);
  }, [state.activeCardId, cards]);

  // Escucha de scroll con debounced fallback (MWG Carousel guide)
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    const handleSettle = () => {
      const slideNodes = Array.from(track.children) as HTMLElement[];
      if (slideNodes.length === 0) return;

      const trackCenter = track.scrollLeft + track.clientWidth / 2;
      let nearestIdx = 0;
      let minDist = Infinity;

      slideNodes.forEach((node, idx) => {
        const nodeCenter = node.offsetLeft + node.offsetWidth / 2;
        const dist = Math.abs(nodeCenter - trackCenter);
        if (dist < minDist) {
          minDist = dist;
          nearestIdx = idx;
        }
      });

      if (nearestIdx !== currentIndex && cards[nearestIdx]) {
        setCurrentIndex(nearestIdx);
        setActiveCard(cards[nearestIdx].id);
        setLiveStatus(`Tarjeta ${nearestIdx + 1} de ${cards.length}: ${cards[nearestIdx].alias}`);
      }
    };

    const onScroll = () => {
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(handleSettle, 120);
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      track.removeEventListener('scroll', onScroll);
      if (settleTimer) clearTimeout(settleTimer);
    };
  }, [cards, currentIndex, setActiveCard]);

  const scrollToSlide = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const bounded = Math.max(0, Math.min(cards.length - 1, index));
    const slide = track.children[bounded] as HTMLElement | undefined;
    if (slide) {
      const offset = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
      track.scrollTo({ left: Math.max(0, offset), behavior: 'smooth' });
      setCurrentIndex(bounded);
      if (cards[bounded]) {
        setActiveCard(cards[bounded].id);
        setLiveStatus(`Tarjeta ${bounded + 1} de ${cards.length}: ${cards[bounded].alias}`);
      }
    }
  };

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="Mis tarjetas y bancos"
      className="space-y-3"
    >
      {/* Cabecera simple de Wallet */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight">
            Mis Tarjetas ({cards.length})
          </h2>
          <p className="text-xs text-[var(--text-secondary)] tabular-nums">
            Total mes: <strong className="text-[var(--text-primary)]">{formatCop(totalMinimumAll)}</strong> · Deuda: {formatCop(totalDebtAll)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCard(null);
            setIsEditorOpen(true);
          }}
          className="min-h-[38px] px-3.5 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[var(--border-active)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
        >
          <Plus className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
          <span>Agregar banco</span>
        </button>
      </div>

      {/* Carrusel CSS Scroll Snap */}
      <div className="relative">
        <div
          ref={trackRef}
          tabIndex={0}
          role="group"
          aria-label="Tarjetas registradas"
          className="wallet-carousel-track no-scrollbar py-1"
        >
          {cards.map((card, idx) => {
            const bank = BANK_THEMES[card.bankId] || BANK_THEMES.custom;
            const isSelected = card.id === state.activeCardId;
            return (
              <div
                key={card.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} de ${cards.length}`}
                onClick={() => setDetailCard(card)}
                style={{ background: bank.gradientCss }}
                className={`wallet-carousel-slide shrink-0 cursor-pointer rounded-[22px] p-5 text-white bg-gradient-to-br ${
                  bank.gradientClass
                } border transition-transform active:scale-[0.98] ${
                  compact ? 'w-[86%] sm:w-[340px]' : 'w-[88%] sm:w-[360px]'
                } ${isSelected ? 'border-white/35 shadow-lg' : 'border-white/15 opacity-90'}`}
              >
                {/* Fila superior: Banco + Contactless */}
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-white/15 border border-white/25 flex items-center justify-center font-bold text-xs tracking-tight">
                      {bank.logoText}
                    </div>
                    <div>
                      <span className="text-sm font-semibold block leading-tight">{card.alias}</span>
                      <span className="text-[11px] text-white/70 font-mono">
                        {card.bankName} · •••• {card.last4}
                      </span>
                    </div>
                  </div>
                  <Wifi className="w-4 h-4 text-white/75 rotate-90" />
                </div>

                {/* Fila inferior: Solo 3 datos clave */}
                <div className="flex items-end justify-between pt-3 border-t border-white/15">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-white/70 block">
                      Pago mínimo mes
                    </span>
                    <span className="text-xl font-mono font-bold tabular-nums">
                      {formatCop(card.minimumPayment)}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-white/70 block font-mono">
                      Corte {card.cutDay} · Pago {card.payDay}
                    </span>
                    <span className={`text-xs font-semibold ${bank.badgeTextClass}`}>
                      Tocar para detalle
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Controles + Marcadores cuando hay más de 1 tarjeta */}
        {cards.length > 1 && (
          <div className="flex items-center justify-between mt-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Tarjeta anterior"
                onClick={() => scrollToSlide(currentIndex - 1)}
                disabled={currentIndex === 0}
                className="min-w-[36px] min-h-[36px] rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Siguiente tarjeta"
                onClick={() => scrollToSlide(currentIndex + 1)}
                disabled={currentIndex === cards.length - 1}
                className="min-w-[36px] min-h-[36px] rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <nav aria-label="Elegir tarjeta" className="flex items-center gap-1">
              {cards.map((c, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`Ir a ${c.alias}`}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => scrollToSlide(idx)}
                    className="p-2 flex items-center justify-center"
                  >
                    <span
                      className={`h-2 rounded-full transition-all ${
                        isActive
                          ? 'w-6 bg-[var(--accent-blue)]'
                          : 'w-2 bg-[var(--border-active)]'
                      }`}
                    />
                  </button>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* Región de estado accesible */}
      <p className="sr-only" role="status" aria-live="polite">
        {liveStatus}
      </p>

      {/* Sheet de Detalle de Tarjeta Seleccionada */}
      <BottomSheet
        isOpen={Boolean(detailCard)}
        onClose={() => setDetailCard(null)}
        title={detailCard?.alias || 'Detalle de tarjeta'}
        subtitle={
          detailCard
            ? `${detailCard.bankName} •••• ${detailCard.last4} · Corte día ${detailCard.cutDay} / Pago día ${detailCard.payDay}`
            : ''
        }
      >
        {detailCard && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
                <span className="text-[11px] text-[var(--text-secondary)] block">Pago mínimo del mes</span>
                <span className="text-lg font-mono font-bold text-[var(--text-primary)] tabular-nums">
                  {formatCop(detailCard.minimumPayment)}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
                <span className="text-[11px] text-[var(--text-secondary)] block">Deuda total tarjeta</span>
                <span className="text-lg font-mono font-bold text-[var(--text-primary)] tabular-nums">
                  {formatCop(detailCard.totalDebt)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                  Compras en cuotas ({detailCard.purchases.length})
                </span>
              </div>

              {detailCard.purchases.length === 0 ? (
                <p className="text-xs text-[var(--text-tertiary)] p-3 rounded-xl bg-[var(--surface-sunken)]">
                  Sin compras diferidas registradas en esta tarjeta.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {detailCard.purchases.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[var(--text-primary)] block">{p.merchant}</span>
                        <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                          Cuota {p.currentInstallment}/{p.totalInstallments} · {p.interestRateMv}% M.V.
                        </span>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <span className="font-bold text-[var(--text-primary)] block">
                          {formatCop(p.monthlyAmount)}/m
                        </span>
                        <span className="text-[10px] text-[var(--text-tertiary)]">
                          Resta {formatCop(p.remainingBalance)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = detailCard;
                  setDetailCard(null);
                  setEditingCard(target);
                  setIsEditorOpen(true);
                }}
                className="min-h-[44px] px-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-2 active:scale-95 transition-transform"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar tarjeta y corte</span>
              </button>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Sheet Editor / Creador de Tarjeta */}
      <CardEditorSheet
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        editingCard={editingCard}
      />
    </section>
  );
}
