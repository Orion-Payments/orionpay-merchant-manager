'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Sidebar } from './Sidebar';
import { useTransactionRealtimeNotifications } from '@/hooks/use-transaction-realtime-notifications';
import { AuthService } from '@/services/auth-service';
import { MerchantService } from '@/services/merchant-service';

export function MainLayout({ children }: { children: React.ReactNode }) {
  // Começa vazio, igual ao HTML do servidor (que não tem localStorage). Ler o storage aqui fazia o primeiro render
  // do navegador diferir do servidor ("Bem-vindo de volta, {nome}") e o React acusava erro de hidratação.
  // O efeito abaixo preenche id e nome logo depois da montagem.
  const [merchantId, setMerchantId] = useState<string>('');
  const [merchantName, setMerchantName] = useState<string>('');

  useTransactionRealtimeNotifications(merchantId);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncFromStorage = () => {
      const storedId = AuthService.getMerchantId() ?? '';
      const storedName = AuthService.getMerchantName() ?? '';
      
      let changed = false;
      if (storedId && storedId !== merchantId) {
        setMerchantId(storedId);
        changed = true;
      }
      if (storedName && storedName !== merchantName) {
        setMerchantName(storedName);
        changed = true;
      }
      return changed;
    };

    // 1. Tenta sincronizar do storage imediatamente
    syncFromStorage();

    // 2. Busca ativa na API baseada nas informações que temos
    const idToUse = merchantId || AuthService.getMerchantId();
    const nameToUse = merchantName || AuthService.getMerchantName();

    if (idToUse && !nameToUse) {
      // Temos ID mas não temos o nome, consultamos o perfil
      MerchantService.getMerchantProfile(idToUse)
        .then((profile) => {
          const name = profile?.name?.trim() ?? '';
          if (name) {
            setMerchantName(name);
            try { localStorage.setItem('auth:merchantName', name); } catch {}
          }
        })
        .catch(() => {
          // Backup: Se falhar perfil, tenta chamar o /me para obter nome
          AuthService.me().then((data: any) => {
            const rec = data || {};
            const n = rec.merchantName || rec.merchant?.name || rec.user?.name || '';
            if (n) {
              setMerchantName(n);
              try { localStorage.setItem('auth:merchantName', n); } catch {}
            }
          }).catch(() => {});
        });
    } else if (!idToUse) {
      // Não temos nem ID nem Nome, precisamos forçar uma chamada de /me urgente
      AuthService.me().then((data: any) => {
        const rec = data || {};
        const resolvedId = rec.merchantId || rec.merchant?.id || rec.user?.merchantId || '';
        const n = rec.merchantName || rec.merchant?.name || rec.user?.name || '';
        
        if (resolvedId) {
          setMerchantId(resolvedId);
          try { localStorage.setItem('auth:merchantId', resolvedId); } catch {}
        }
        if (n) {
          setMerchantName(n);
          try { localStorage.setItem('auth:merchantName', n); } catch {}
        }
      }).catch(() => {});
    }

    // 3. Listeners para sincronismo instantâneo durante navegação de abas ou fluxos async
    window.addEventListener('storage', syncFromStorage);
    const interval = setInterval(syncFromStorage, 1500);

    return () => {
      window.removeEventListener('storage', syncFromStorage);
      clearInterval(interval);
    };
  }, [merchantId, merchantName]);

  const initials = useMemo(() => {
    const src = (merchantName || 'Orion Enterprise').trim();
    const parts = src.split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? 'O';
    const second = parts[1]?.[0] ?? (parts[0]?.[1] ?? 'E');
    return `${first}${second}`.toUpperCase();
  }, [merchantName]);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-8 h-full scroll-smooth">
        <header className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-primary tracking-tight">Portal do Lojista</h1>
            <p className="text-muted-foreground text-sm">
              Bem-vindo de volta{merchantName ? `, ${merchantName}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-card border border-border px-4 py-2 rounded-lg flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              <span className="text-sm font-medium">Sistema Online</span>
            </div>
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold">
              {initials}
            </div>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
