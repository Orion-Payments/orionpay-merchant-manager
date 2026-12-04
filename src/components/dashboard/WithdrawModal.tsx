'use client';

import React, { useMemo, useState } from 'react';
import { Loader2, Wallet, Info, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { WithdrawalService } from '@/services/withdrawal-service';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { useDashboardRevalidator } from '@/hooks/use-dashboard';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const parseCurrencyToNumber = (value: string) => {
  const digits = value.replace(/\D/g, '');
  if (!digits) return 0;
  const cents = Number(digits);
  if (!Number.isFinite(cents)) return 0;
  return cents / 100;
};

const formatCurrencyInput = (raw: string) => {
  const value = parseCurrencyToNumber(raw);
  return formatCurrency(value);
};

export function WithdrawModal({
  open,
  onOpenChange,
  merchantId,
  availableBalance,
  totalBalance,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  merchantId: string;
  availableBalance: number;
  totalBalance: number;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const revalidateDashboard = useDashboardRevalidator();

  const [amountInput, setAmountInput] = useState('');
  const [pixKey, setPixKey] = useState('');
  const [touched, setTouched] = useState(false);
  const [apiError, setApiError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const amount = useMemo(() => parseCurrencyToNumber(amountInput), [amountInput]);
  
  // Usar centavos inteiros para evitar erros de precisão de ponto flutuante (ex: 100.00 > 100.00000001)
  const amountCents = Math.round(amount * 100);
  const availableCents = Math.round(availableBalance * 100);
  
  const exceedsBalance = amountCents > availableCents;
  const futureBalance = Math.max(totalBalance - availableBalance, 0);
  const isPixKeyValid = pixKey.trim().length > 0;
  const isAmountValid = amount > 0 && !exceedsBalance;
  const canSubmit = !!merchantId && isAmountValid && isPixKeyValid && !isSubmitting;

  const resetState = () => {
    setAmountInput('');
    setPixKey('');
    setTouched(false);
    setApiError(undefined);
    setIsSubmitting(false);
  };

  const handleSubmit = async () => {
    setTouched(true);
    setApiError(undefined);
    if (!canSubmit) return;

    setIsSubmitting(true);
    try {
      const response = await WithdrawalService.requestWithdrawal(merchantId, amount, pixKey.trim());
      const status = response.status;
      
      if (status === 200 || status === 201) {
        onOpenChange(false);
        queryClient.invalidateQueries({ queryKey: ['dashboard', merchantId] });
        queryClient.invalidateQueries({ queryKey: ['withdrawals', merchantId] });
        revalidateDashboard(merchantId);
        toast({ 
          title: 'Saque realizado!', 
          description: 'O valor deve cair na sua conta em instantes.', 
          variant: 'success' 
        });
        return;
      }
      
      if (status === 202) {
        onOpenChange(false);
        queryClient.invalidateQueries({ queryKey: ['dashboard', merchantId] });
        queryClient.invalidateQueries({ queryKey: ['withdrawals', merchantId] });
        revalidateDashboard(merchantId);
        toast({ 
          title: 'Solicitação Recebida!', 
          description: 'O banco está processando seu PIX. O status será atualizado em instantes no seu extrato.', 
          variant: 'warning' 
        });
        return;
      }
    } catch (err: any) {
      // Se for timeout do Axios
      if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        onOpenChange(false);
        queryClient.invalidateQueries({ queryKey: ['dashboard', merchantId] });
        queryClient.invalidateQueries({ queryKey: ['withdrawals', merchantId] });
        revalidateDashboard(merchantId);
        toast({ 
          title: 'Banco demorando a responder', 
          description: 'O banco está demorando a responder. Verifique o status no seu extrato em instantes.', 
          variant: 'warning' 
        });
        return;
      }

      // Se for erro de negócio (400 ou 422), NÃO fexamos o modal e mostramos a mensagem
      const status = err.response?.status;
      const backendMessage = err.response?.data?.message;
      
      if (status === 400 || status === 422) {
        setApiError(backendMessage || 'Dados inválidos para o saque. Verifique sua chave Pix e o saldo.');
        return;
      }

      // Outros erros (500, rede) usamos o friendlyMessage ou fallback
      const message =
        err.friendlyMessage ||
        'Não foi possível enviar a solicitação de saque no momento. Tente novamente em instantes.';
      setApiError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) resetState();
      }}
    >
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Solicitação de Saque</DialogTitle>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
            <div className="bg-muted/30 border border-border rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center border border-slate-100">
                  <Wallet size={18} className="text-slate-700" />
                </div>
                <div className="space-y-1">
                  <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Saldo Total</div>
                  <div className="text-sm font-bold text-slate-700">{formatCurrency(totalBalance)}</div>
                  <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-2">
                    Saldo Disponível (Liberado)
                  </div>
                  <div className="text-2xl font-bold text-emerald-600 tracking-tight">{formatCurrency(availableBalance)}</div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 px-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
               <Info size={12} /> Somente o saldo liberado pode ser sacado agora.
            </div>

            {apiError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm font-bold rounded-xl px-4 py-3">
                {apiError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Valor do Saque</label>
              <input
                value={amountInput}
                onChange={(e) => {
                  setTouched(true);
                  setApiError(undefined);
                  setAmountInput(formatCurrencyInput(e.target.value));
                }}
                inputMode="numeric"
                placeholder="R$ 0,00"
                className={cn(
                  "w-full px-4 py-3 bg-muted/40 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm",
                  touched && exceedsBalance ? "border-red-300 focus:ring-red-500/20" : "border-input focus:ring-primary/20"
                )}
              />
              {touched && exceedsBalance && (
                <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 space-y-1">
                  <div className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                    <AlertTriangle size={14} className="text-amber-600" /> Valor indisponível para saque imediato
                  </div>
                  <div className="text-[10px] text-amber-800 font-medium leading-relaxed">
                    Você possui {formatCurrency(futureBalance)} em saldo futuro. Este valor será liberado conforme os prazos de liquidação das suas vendas.
                  </div>
                </div>
              )}
              <div className="text-[11px] text-muted-foreground font-medium">
                Lembre-se: Vendas no Débito liberam em 1 dia útil e Crédito em 30 dias
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Chave Pix</label>
              <input
                value={pixKey}
                onChange={(e) => {
                  setTouched(true);
                  setApiError(undefined);
                  setPixKey(e.target.value);
                }}
                placeholder="Digite sua chave Pix"
                className={cn(
                  "w-full px-4 py-3 bg-muted/40 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm",
                  touched && !isPixKeyValid ? "border-red-300 focus:ring-red-500/20" : "border-input focus:ring-primary/20"
                )}
              />
              {touched && !isPixKeyValid && (
                <div className="text-[11px] font-bold text-red-600">Informe uma chave Pix</div>
              )}
            </div>

            <div className="flex flex-col items-center gap-2 pt-2 w-full">
              <div className="flex justify-end gap-2 w-full">
                <button 
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="px-5 py-2.5 border border-input rounded-xl hover:bg-muted transition-colors text-sm font-bold"
                  disabled={isSubmitting}
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  disabled={!canSubmit}
                  className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors text-sm font-bold disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {isSubmitting && <Loader2 size={16} className="animate-spin" />}
                  {isSubmitting ? 'Enviando...' : 'Confirmar Saque'}
                </button>
              </div>
              {isSubmitting && (
                <span className="text-[10px] font-bold text-amber-600 uppercase tracking-tight animate-pulse text-center">
                  Reservando seu saldo e comunicando com o banco...
                </span>
              )}
            </div>
          </form>
      </DialogContent>
    </Dialog>
  );
}
