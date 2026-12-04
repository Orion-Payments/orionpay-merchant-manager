'use client';

import React, { useState, useMemo } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { WithdrawalService } from '@/services/withdrawal-service';
import { AuthService } from '@/services/auth-service';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  Search, 
  Download, 
  Filter, 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Wallet,
  ArrowUpRight,
  Info,
  Calendar,
  X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';

export default function WithdrawalsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [daysFilter, setDaysFilter] = useState<number>(30);
  const merchantId = AuthService.getMerchantId();

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['withdrawals', page, statusFilter, daysFilter],
    queryFn: async () => {
       const res = await WithdrawalService.getWithdrawals({ 
         page, 
         size: 10, 
         status: statusFilter === 'ALL' ? undefined : statusFilter,
         days: daysFilter 
       });
       // Se mudar algo no histórico, devemos garantir que o saldo geral seja atualizado
       queryClient.invalidateQueries({ queryKey: ['dashboard', merchantId] });
       return res;
    },
    enabled: !!merchantId,
    refetchInterval: (query) => {
      const data = query.state.data as any;
      const hasProcessing = data?.items?.some((w: any) => 
        w.status === 'PROCESSING' || w.status === 'WAITING_BANK_CONFIRMATION' || w.status === 'PENDING'
      );
      // Invalida o dashboard (saldo) se detectou uma mudança ou houver processamento
      return hasProcessing ? 10000 : false;
    }
  });

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);

  const maskPixKey = (key: string) => {
    if (!key) return '';
    // Simplificação para o formato solicitado ***.123.456-**
    if (key.length >= 11 && !key.includes('@')) {
       return `***.${key.slice(3, 6)}.${key.slice(6, 9)}-**`;
    }
    // Para e-mail ou outras chaves
    if (key.includes('@')) {
      const [user, domain] = key.split('@');
      return `${user[0]}***@${domain}`;
    }
    return key.slice(0, 3) + '***' + key.slice(-2);
  };

  interface StatusConfig {
    label: string;
    icon: React.ElementType;
    className: string;
    iconClass: string;
    tooltip?: string;
  }

  const statusMap: Record<string, StatusConfig> = {
    SUCCESS: { 
      label: 'CONCLUÍDO', 
      icon: CheckCircle2, 
      className: 'bg-emerald-50 text-emerald-700 border-emerald-100 shadow-sm shadow-emerald-100/50',
      iconClass: 'text-emerald-500'
    },
    COMPLETED: { 
      label: 'CONCLUÍDO', 
      icon: CheckCircle2, 
      className: 'bg-emerald-50 text-emerald-700 border-emerald-100 shadow-sm shadow-emerald-100/50',
      iconClass: 'text-emerald-500'
    },
    WITHDRAWAL_COMPLETED: { 
      label: 'CONCLUÍDO', 
      icon: CheckCircle2, 
      className: 'bg-emerald-50 text-emerald-700 border-emerald-100 shadow-sm shadow-emerald-100/50',
      iconClass: 'text-emerald-500'
    },
    PROCESSING: { 
      label: 'PROCESSANDO', 
      icon: Clock, 
      className: 'bg-amber-50 text-amber-700 border-amber-100 shadow-sm shadow-amber-100/50',
      iconClass: 'text-amber-500 animate-spin',
      tooltip: 'O banco parceiro já recebeu a ordem e está realizando o envio.'
    },
    WAITING_BANK_CONFIRMATION: { 
      label: 'PROCESSANDO', 
      icon: Clock, 
      className: 'bg-amber-50 text-amber-700 border-amber-100 shadow-sm shadow-amber-100/50',
      iconClass: 'text-amber-500 animate-spin',
      tooltip: 'Estamos confirmando o envio com o banco parceiro.'
    },
    FAILED: { 
      label: 'FALHOU', 
      icon: AlertCircle, 
      className: 'bg-red-50 text-red-700 border-red-100 shadow-sm shadow-red-100/50',
      iconClass: 'text-red-500'
    },
    PENDING: { 
        label: 'PROCESSANDO', 
        icon: Clock, 
        className: 'bg-amber-50 text-amber-700 border-amber-100',
        iconClass: 'text-amber-500 animate-spin',
        tooltip: 'Aguardando início da fila de processamento.'
    }
  };

  const rawItems = data?.items || [];
  
  const items = useMemo(() => {
    if (statusFilter === 'ALL') return rawItems;
    return rawItems.filter(p => {
       if (statusFilter === 'COMPLETED') return p.status === 'COMPLETED' || p.status === 'SUCCESS' || p.status === 'WITHDRAWAL_COMPLETED';
       if (statusFilter === 'PROCESSING') return p.status === 'PROCESSING' || p.status === 'WAITING_BANK_CONFIRMATION' || p.status === 'PENDING';
       return p.status === statusFilter;
    });
  }, [rawItems, statusFilter]);

  const totalPages = data?.totalPages || 0;

  return (
    <MainLayout>
      <div className="space-y-6 animate-in fade-in duration-500 text-left">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Extrato de Saques</h1>
            <p className="text-sm text-slate-500">Acompanhe o status e histórico de suas transferências</p>
          </div>
          <div className="flex items-center gap-3">
             <button 
              onClick={() => refetch()}
              disabled={isFetching}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
             >
                <Clock className={cn("inline-block", isFetching && "animate-spin")} size={16} /> {isFetching ? 'Atualizando...' : 'Atualizar'}
             </button>
             <button className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm">
                <Download size={16} /> Exportar CSV
             </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-wrap items-center gap-4">
           <div className="flex items-center gap-2 bg-slate-50 p-1 rounded-xl border border-slate-100">
              {[
                { label: 'Todos', value: 'ALL' },
                { label: 'Sucesso', value: 'COMPLETED' },
                { label: 'Processando', value: 'PROCESSING' },
                { label: 'Falhou', value: 'FAILED' }
              ].map(opt => (
                <button 
                  key={opt.value}
                  onClick={() => { setStatusFilter(opt.value); setPage(0); }}
                  className={cn(
                    "px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all",
                    statusFilter === opt.value ? "bg-slate-900 text-white shadow-md" : "text-slate-500 hover:text-slate-900"
                  )}
                >
                  {opt.label}
                </button>
              ))}
           </div>

           <div className="h-8 w-px bg-slate-100 hidden md:block" />

           <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Período:</span>
              <select 
                value={daysFilter}
                onChange={(e) => { setDaysFilter(Number(e.target.value)); setPage(0); }}
                className="bg-transparent border-none text-xs font-bold text-slate-900 focus:ring-0 cursor-pointer"
              >
                 <option value={7}>Últimos 7 dias</option>
                 <option value={15}>Últimos 15 dias</option>
                 <option value={30}>Últimos 30 dias</option>
                 <option value={90}>Últimos 90 dias</option>
              </select>
           </div>
        </div>

        {/* Tabela */}
        <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden min-h-[400px] flex flex-col">
           {isLoading ? (
             <div className="flex-1 flex flex-col items-center justify-center space-y-4 opacity-50">
                <div className="w-12 h-12 border-4 border-slate-100 border-t-slate-900 rounded-full animate-spin" />
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Carregando histórico...</span>
             </div>
           ) : items.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-6">
                 <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
                    <Wallet size={48} />
                 </div>
                 <div className="space-y-2 max-w-xs transition-all duration-700 animate-in zoom-in-95">
                    <h3 className="text-lg font-bold text-slate-900">Nenhum saque encontrado</h3>
                    <p className="text-sm text-slate-500 font-medium">Você ainda não realizou saques. Quando o fizer, eles aparecerão aqui.</p>
                 </div>
                 <button 
                  onClick={() => window.location.assign('/dashboard')}
                  className="px-6 py-3 bg-slate-900 text-white rounded-2xl text-xs font-bold shadow-lg shadow-slate-200 hover:opacity-90 transition-all flex items-center gap-2"
                 >
                    Ir para Dashboard <ArrowUpRight size={16} />
                 </button>
              </div>
           ) : (
             <>
               <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                       <tr className="border-b border-slate-50">
                          <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-left">Data e Hora</th>
                          <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-left">Valor</th>
                          <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-left">Chave PIX</th>
                          <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-left">Status</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                       {items.map((w) => {
                         const status = statusMap[w.status as keyof typeof statusMap] || statusMap.PENDING;
                         return (
                           <tr key={w.id} className="hover:bg-slate-50/50 transition-colors group">
                              <td className="px-8 py-5 whitespace-nowrap">
                                 <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 bg-slate-100 rounded-xl flex items-center justify-center text-slate-500 group-hover:bg-white transition-colors border border-transparent group-hover:border-slate-100">
                                       <Calendar size={16} />
                                    </div>
                                    <span className="text-sm font-bold text-slate-600">
                                       {format(parseISO(w.createdAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                                    </span>
                                 </div>
                              </td>
                              <td className="px-8 py-5 whitespace-nowrap">
                                 <span className="text-sm font-black text-slate-900">{formatCurrency(w.amount)}</span>
                              </td>
                              <td className="px-8 py-5 whitespace-nowrap">
                                 <code className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">
                                    {maskPixKey(w.pixKey)}
                                 </code>
                              </td>
                              <td className="px-8 py-5 whitespace-nowrap">
                                 <div className="flex items-center gap-2">
                                  <TooltipProvider>
                                     <Tooltip>
                                        <TooltipTrigger asChild>
                                           <div className={cn(
                                             "inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest cursor-default",
                                             status.className
                                           )}>
                                              <status.icon size={14} className={status.iconClass} />
                                              {status.label}
                                           </div>
                                        </TooltipTrigger>
                                        {(status.tooltip && w.status !== 'FAILED') && (
                                           <TooltipContent className="bg-slate-900 text-white border-none rounded-xl p-3 max-w-xs shadow-2xl">
                                              <p className="text-[10px] font-bold leading-relaxed">{status.tooltip}</p>
                                           </TooltipContent>
                                        )}
                                     </Tooltip>
                                     
                                     {w.status === 'FAILED' && (
                                        <Tooltip>
                                           <TooltipTrigger asChild>
                                              <button className="text-slate-400 hover:text-slate-600 transition-colors">
                                                 <Info size={14} />
                                              </button>
                                           </TooltipTrigger>
                                           <TooltipContent className="bg-slate-900 text-white border-none rounded-xl p-3 max-w-xs shadow-2xl">
                                              <p className="text-[10px] font-bold leading-relaxed">
                                                 Motivo: {w.errorReason || 'Erro desconhecido'}
                                              </p>
                                           </TooltipContent>
                                        </Tooltip>
                                     )}
                                  </TooltipProvider>
                                 </div>
                              </td>
                           </tr>
                         );
                       })}
                    </tbody>
                  </table>
               </div>

               <div className="p-6 border-t border-slate-50 bg-slate-50/50 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Página {page + 1} de {totalPages || 1}</span>
                  <div className="flex items-center gap-2">
                     <button 
                        disabled={page === 0}
                        onClick={() => setPage(p => p - 1)}
                        className="p-2 border border-slate-200 rounded-xl hover:bg-white disabled:opacity-30 transition-all text-slate-600 bg-white shadow-sm"
                     >
                        <ChevronLeft size={18} />
                     </button>
                     <button 
                        disabled={page >= totalPages - 1}
                        onClick={() => setPage(p => p + 1)}
                        className="p-2 border border-slate-200 rounded-xl hover:bg-white disabled:opacity-30 transition-all text-slate-600 bg-white shadow-sm"
                     >
                        <ChevronRight size={18} />
                     </button>
                  </div>
               </div>
             </>
           )}
        </div>
      </div>
    </MainLayout>
  );
}
