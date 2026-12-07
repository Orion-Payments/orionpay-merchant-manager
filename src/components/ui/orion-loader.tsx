'use client';

import React from 'react';
import { cn } from '@/lib/utils';

/*
 * Carregamento no padrão do SoftPOS (app): a marca OrionPay (ponto esmeralda em órbita) dentro de um disco
 * translúcido, com dois arcos girando em sentidos opostos e pontos que acompanham os arcos.
 *  - OrionLoadingOverlay: tela cheia, borra e escurece o que está por trás (login, troca de página).
 *  - OrionInlineLoading: marca pequena girando + texto, no lugar do conteúdo que está chegando.
 *  - OrionButtonSpinner: versão mínima para dentro de botões.
 */

const RING = '#CBD5E1';
const EMERALD = '#10B981';
const NAVY = '#0A192F';

export function OrionOrbitLoader({ size = 132, showName = true }: { size?: number; showName?: boolean }) {
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }} role="status" aria-label="Carregando">
      {/* Arco externo: 250° com um ponto na ponta, sentido horário */}
      <svg className="absolute inset-0" viewBox="0 0 100 100" style={{ animation: 'orion-spin 1.4s linear infinite' }}>
        <circle cx="50" cy="50" r="45" fill="none" stroke={RING} strokeWidth="2.5" strokeLinecap="round"
          strokeDasharray={`${(250 / 360) * 2 * Math.PI * 45} 999`} transform="rotate(-80 50 50)" />
        <circle cx="50" cy="5" r="4.5" fill={RING} />
        <circle cx="95" cy="50" r="3" fill={RING} opacity="0.7" />
      </svg>
      {/* Arco interno: mais fino, sentido anti-horário */}
      <svg className="absolute" viewBox="0 0 100 100"
        style={{ width: size * 0.82, height: size * 0.82, animation: 'orion-spin 2.2s linear infinite reverse' }}>
        <circle cx="50" cy="50" r="47" fill="none" stroke={RING} strokeOpacity="0.8" strokeWidth="1.2" strokeLinecap="round"
          strokeDasharray={`${(200 / 360) * 2 * Math.PI * 47} 999`} transform="rotate(110 50 50)" />
        <circle cx="50" cy="99" r="3.2" fill={RING} />
      </svg>
      {/* Miolo: disco translúcido com a marca e o nome */}
      <div className="flex flex-col items-center justify-center rounded-full bg-white/10 animate-pulse"
        style={{ width: size * 0.58, height: size * 0.58 }}>
        <div className="flex items-center justify-center rounded-full" style={{ width: size * 0.24, height: size * 0.24, background: `${EMERALD}40` }}>
          <div className="rounded-full" style={{ width: size * 0.11, height: size * 0.11, background: EMERALD }} />
        </div>
        {showName && (
          <span className="mt-0.5 font-semibold text-white" style={{ fontSize: Math.max(10, size * 0.085) }}>OrionPay</span>
        )}
      </div>
    </div>
  );
}

export function OrionLoadingOverlay({ visible, message, className }: { visible: boolean; message?: string; className?: string }) {
  if (!visible) return null;
  return (
    <div
      className={cn(
        'fixed inset-0 z-[100] flex flex-col items-center justify-center backdrop-blur-md animate-in fade-in duration-200',
        className
      )}
      style={{ background: 'rgba(6, 16, 31, 0.62)' }}
      aria-busy="true"
    >
      <OrionOrbitLoader size={132} />
      {message && <p className="mt-6 text-[15px] font-medium text-white/80">{message}</p>}
    </div>
  );
}

export function OrionInlineLoading({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn('flex items-center justify-center gap-3 py-10', className)} role="status">
      <span className="relative flex h-[30px] w-[30px] items-center justify-center">
        <svg className="absolute inset-0" viewBox="0 0 30 30" style={{ animation: 'orion-spin 1.1s linear infinite' }}>
          <circle cx="15" cy="15" r="12.5" fill="none" stroke={EMERALD} strokeWidth="2.5" strokeLinecap="round"
            strokeDasharray={`${(220 / 360) * 2 * Math.PI * 12.5} 999`} transform="rotate(-90 15 15)" />
        </svg>
        <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full" style={{ background: NAVY }}>
          <span className="h-[7px] w-[7px] rounded-full" style={{ background: EMERALD }} />
        </span>
      </span>
      <span className="text-base text-slate-500">{text}</span>
    </div>
  );
}

export function OrionButtonSpinner({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" style={{ animation: 'orion-spin 0.9s linear infinite' }} aria-hidden>
      <circle cx="10" cy="10" r="8" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"
        strokeDasharray={`${(260 / 360) * 2 * Math.PI * 8} 999`} transform="rotate(-90 10 10)" />
      <circle cx={10 + 8 * Math.cos((170 * Math.PI) / 180)} cy={10 + 8 * Math.sin((170 * Math.PI) / 180)} r="2" fill={color} />
    </svg>
  );
}
