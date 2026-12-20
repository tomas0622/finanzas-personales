'use client';

import React, { useRef, useState, useEffect } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useScroll } from 'framer-motion';
import { Wifi, RotateCw, ShieldCheck, Play, Sparkles, Compass } from 'lucide-react';
import { useFinance } from '@/context/FinanceContext';
import { formatCop } from '@/domain/financialEngine';

interface NuCard3DProps {
  interactive?: boolean;
}

export function NuCard3D({ interactive = true }: NuCard3DProps) {
  const { state } = useFinance();
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [isFlipped, setIsFlipped] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isCinematicPlaying, setIsCinematicPlaying] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);

  // Hook de Scroll de Framer Motion para vincular la rotación 3D al scroll
  const { scrollY } = useScroll();
  
  // Rotación física suave al hacer scroll
  const scrollRotateY = useTransform(scrollY, [0, 450, 900, 1350], [0, 180, 360, 540]);
  const scrollRotateX = useTransform(scrollY, [0, 350, 700], [10, -10, 8]);
  const scrollScale = useTransform(scrollY, [0, 350, 700], [1, 1.04, 0.98]);
  const scrollGlare = useTransform(scrollY, [0, 700], [25, 80]);

  // Física con resortes suaves al pasar el cursor o dedo
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springConfig = { damping: 22, stiffness: 170 };
  const pointerRotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [14, -14]), springConfig);
  const pointerRotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-20, 20]), springConfig);
  const pointerGlareX = useTransform(mouseX, [-0.5, 0.5], [20, 80]);
  const pointerGlareY = useTransform(mouseY, [-0.5, 0.5], [20, 80]);

  // Entrada suave al cargar
  useEffect(() => {
    const timer = setTimeout(() => {
      setHasEntered(true);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!containerRef.current || !interactive || isFlipped || isCinematicPlaying) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    mouseX.set(0);
    mouseY.set(0);
  };

  const triggerCinematicTour = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCinematicPlaying) return;
    setIsCinematicPlaying(true);
    setIsFlipped(false);
    mouseX.set(0);
    mouseY.set(0);

    setTimeout(() => {
      setIsCinematicPlaying(false);
    }, 3000);
  };

  const totalNuDebt = state.nuCreditPurchases.reduce((acc, p) => acc + p.remainingBalance, 0);

  return (
    <div className="w-full max-w-[460px] mx-auto select-none">
      {/* ── Barra superior limpia y humana ── */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#820ad1] shadow-[0_0_8px_#820ad1]" />
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Tarjeta de Crédito Nu
          </span>
        </div>

        {/* Acciones interactivas */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={triggerCinematicTour}
            disabled={isCinematicPlaying}
            title="Ver rotación de 360 grados"
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[var(--text-primary)] hover:border-[var(--accent-blue)] transition-all active:scale-95 shadow-sm"
          >
            <Play className={`w-3 h-3 text-[var(--accent-blue)] ${isCinematicPlaying ? 'animate-spin' : ''}`} />
            <span>{isCinematicPlaying ? 'Girando...' : 'Giro 360°'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFlipped(!isFlipped)}
            title="Ver el reverso de la tarjeta"
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-active)] transition-all active:scale-95 shadow-sm"
          >
            <RotateCw className="w-3 h-3" />
            <span>{isFlipped ? 'Frente' : 'Reverso'}</span>
          </button>
        </div>
      </div>

      {/* ── Contenedor 3D interactivo y reactivo al scroll ── */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={handlePointerLeave}
        className="perspective-1200 w-full h-[265px] relative cursor-pointer"
        onClick={() => !isCinematicPlaying && setIsFlipped(!isFlipped)}
        title="Toca para voltear o desliza la página para girarla"
      >
        <div className={isCinematicPlaying ? '' : 'animate-card-float'}>
          <motion.div
            initial={{ opacity: 0, scale: 0.9, rotateX: 20, rotateY: -25 }}
            animate={
              isCinematicPlaying
                ? {
                    opacity: 1,
                    rotateY: [0, 180, 360],
                    rotateX: [0, 18, -12, 0],
                    scale: [1, 1.08, 1],
                  }
                : hasEntered
                ? {
                    opacity: 1,
                    scale: 1,
                    rotateY: isFlipped ? 180 : 0,
                  }
                : {}
            }
            style={
              isCinematicPlaying
                ? { transformStyle: 'preserve-3d' }
                : {
                    rotateX: isFlipped ? 0 : isHovered ? pointerRotateX : scrollRotateX,
                    rotateY: isFlipped ? 180 : isHovered ? pointerRotateY : scrollRotateY,
                    scale: scrollScale,
                    transformStyle: 'preserve-3d',
                  }
            }
            transition={
              isCinematicPlaying
                ? { duration: 3.0, ease: [0.33, 1, 0.68, 1] }
                : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }
            }
            className="w-full h-[265px] rounded-[24px] relative preserve-3d shadow-[0_24px_50px_-12px_rgba(0,0,0,0.65)]"
          >
            {/* ══════════ CARA FRONTAL ══════════ */}
            <div
              className="absolute inset-0 rounded-[24px] p-6 flex flex-col justify-between overflow-hidden backface-hidden border border-white/20 bg-gradient-to-br from-[#3b0864] via-[#21023b] to-[#0d0017] text-white shadow-xl"
            >
              {/* Reflejo especular que sigue cursor y scroll */}
              <motion.div
                style={{
                  background: `radial-gradient(circle at ${isHovered ? pointerGlareX : scrollGlare}% ${
                    isHovered ? pointerGlareY : 40
                  }%, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0.06) 45%, transparent 70%)`,
                  opacity: isHovered || isCinematicPlaying ? 1 : 0.5,
                }}
                className="absolute inset-0 pointer-events-none transition-opacity duration-300"
              />

              {/* Destello de luz diagonal viajero */}
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="w-[120%] h-full bg-gradient-to-r from-transparent via-white/15 to-transparent animate-light-streak" />
              </div>

              {/* Encabezado: Logo Nu y Contactless */}
              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center font-bold text-sm tracking-tighter text-white shadow-inner">
                    nu
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-white tracking-wide block">
                      Tarjeta Nu
                    </span>
                    <span className="text-[10px] text-white/60 block font-mono">Mastercard Platinum</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 bg-black/30 px-2.5 py-1 rounded-full border border-white/10 backdrop-blur-sm">
                  <Wifi className="w-3.5 h-3.5 text-white/90 rotate-90" />
                  <span className="text-[10px] font-mono text-white/80">Contactless</span>
                </div>
              </div>

              {/* Chip EMV y número enmascarado */}
              <div className="relative z-10 my-1">
                <div className="w-12 h-9 rounded-md bg-gradient-to-br from-[#F5D061] via-[#D4A017] to-[#8C6207] border border-[#FFE885] p-1 flex flex-col justify-between shadow-[0_2px_8px_rgba(212,160,23,0.4)]">
                  <div className="w-full h-2.5 border-b border-black/35 grid grid-cols-2 gap-1 opacity-70">
                    <div className="border-r border-black/35" />
                    <div />
                  </div>
                  <div className="w-full h-2.5 grid grid-cols-2 gap-1 opacity-70">
                    <div className="border-r border-black/35" />
                    <div />
                  </div>
                </div>

                <div className="mt-2.5 font-mono text-sm text-white/90 tracking-[0.3em] font-medium drop-shadow-sm">
                  •••• •••• •••• 4092
                </div>
              </div>

              {/* Pie de la tarjeta */}
              <div className="relative z-10 pt-2 border-t border-white/15 flex items-end justify-between">
                <div>
                  <span className="text-[9px] uppercase font-mono tracking-wider text-purple-200/70 block">
                    Titular
                  </span>
                  <span className="text-sm font-semibold tracking-wide text-white uppercase font-sans">
                    {state.appTitle}
                  </span>
                </div>

                <div className="text-right">
                  <span className="text-[9px] uppercase font-mono tracking-wider text-purple-200/70 block">
                    Próximo pago (4 Dic)
                  </span>
                  <span className="text-sm font-mono font-bold text-[#00F5A0] drop-shadow-[0_0_8px_rgba(0,245,160,0.5)]">
                    {formatCop(state.nuStatements[0]?.minimumPayment || 995038)}
                  </span>
                </div>
              </div>
            </div>

            {/* ══════════ CARA TRASERA ══════════ */}
            <div
              style={{ transform: 'rotateY(180deg)' }}
              className="absolute inset-0 rounded-[24px] py-6 flex flex-col justify-between overflow-hidden backface-hidden border border-white/20 bg-gradient-to-br from-[#240340] via-[#140024] to-[#07000e] text-white shadow-xl"
            >
              {/* Banda magnética */}
              <div className="w-full h-11 bg-[#050505] border-y border-white/15 mt-1 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-light-streak" />
              </div>

              {/* Tira de firma con CVV */}
              <div className="px-6 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-9 bg-neutral-100 rounded flex items-center px-3 justify-end text-black font-mono text-xs italic tracking-widest shadow-inner">
                    <span className="text-neutral-500 font-sans text-[10px] mr-auto not-italic">Firma autorizada</span>
                    <span className="bg-black text-white px-2 py-0.5 rounded text-[11px] font-bold not-italic font-mono">
                      982
                    </span>
                  </div>
                  <div className="w-10 h-9 rounded bg-[#820AD1]/40 border border-white/20 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-[#FDE08B]" />
                  </div>
                </div>

                <p className="text-[9px] text-neutral-400 font-sans leading-tight">
                  Nu Colombia Compañía de Financiamiento S.A.
                </p>
              </div>

              {/* Pie reverso */}
              <div className="px-6 flex items-center justify-between text-[10px] font-mono text-neutral-300">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00F5A0]" />
                  <span>Apple Pay · CVV 982</span>
                </div>
                <span>Deuda total: {formatCop(totalNuDebt)}</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* ── Guía sutil al pie ── */}
      <div className="mt-3 flex items-center justify-between px-2 text-[11px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
          <span>Gira con tu scroll · O toca para voltear</span>
        </div>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[var(--text-tertiary)]">
          Corte día 15 · Pago día 4
        </span>
      </div>
    </div>
  );
}