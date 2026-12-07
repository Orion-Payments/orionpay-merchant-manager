'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { AuthService } from '@/services/auth-service';
import { format, parseISO, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { 
  Zap, 
  TrendingUp, 
  Check, 
  Loader2, 
  Calendar,
  DollarSign,
  AlertCircle,
  ArrowRight,
  PieChart,
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  Info,
  ChevronRight,
  Clock,
  Lock,
  Percent,
  Headset
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useDashboardRevalidator } from '@/hooks/use-dashboard';

interface AnticipationItem {
  settlementId: string;
  originalSettlementDate: string;
  grossAmount: number;
  netAmount: number; // Valor líquido original (após MDR)
  anticipationCost: number; // Custo específico da antecipação
  daysToAnticipate: number;
  isBlocked?: boolean;
  status?: string;
  reason?: string;
}

interface AnticipationResponse {
  totalGrossToAnticipate: number;
  totalCost: number;
  totalNetToReceive: number;
  items: AnticipationItem[];
}

export default function AnticipationPage() {
  const [isMounted, setIsMounted] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const router = useRouter();
  const revalidateDashboard = useDashboardRevalidator();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const merchantId = AuthService.getMerchantId();

  // 1. Busca de Dados: GET /api/v1/merchants/{id}/anticipation/available
  const { data: anticipationData, isLoading, isError, error, refetch } = useQuery<AnticipationResponse, any>({
    queryKey: ['anticipation-available', merchantId],
    queryFn: async () => {
      if (!merchantId) return { totalGrossToAnticipate: 0, totalCost: 0, totalNetToReceive: 0, items: [] };
      const response = await api.get(`/merchants/${merchantId}/anticipation/available`);
      return response.data;
    },
    enabled: !!merchantId && isMounted,
    staleTime: 1000 * 60 * 5,
    retry: (failureCount, error: any) => {
      if (error?.response?.status === 400 || error?.response?.status === 401 || error?.response?.status === 403) return false;
      return failureCount < 3;
    }
  });

  // "Taxa não configurada" só quando o backend diz isso (400 PRICING_NOT_FOUND, só a mensagem vem no corpo). Antes
  // qualquer erro (inclusive sessão expirada, 401) aparecia como taxa não configurada.
  const errorStatus: number | undefined = error?.response?.status;
  const errorMessage: string = error?.response?.data?.message ?? '';
  const isFeeMissing = isError && errorStatus === 400 && /taxa de antecipa/i.test(errorMessage);
  const loadErrorMessage = errorStatus === 401
    ? 'Sua sessão expirou. Entre novamente para continuar.'
    : errorMessage || 'O serviço não respondeu. Tente novamente em instantes.';

  // 2. Execução da Antecipação: POST /api/v1/merchants/{id}/anticipation/execute
  const executeMutation = useMutation({
    mutationFn: async (settlementIds: string[]) => {
      return await api.post(`/merchants/${merchantId}/anticipation/execute`, { settlementIds });
    },
    onSuccess: () => {
      toast({
        title: 'Antecipação realizada!',
        description: 'Os valores foram liberados e seu saldo será atualizado em instantes.',
        variant: 'success',
      });
      
      if (merchantId) {
        revalidateDashboard(merchantId);
      }
      queryClient.invalidateQueries({ queryKey: ['anticipation-available', merchantId] });
      setSelectedIds(new Set());
      refetch();
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || 'Não foi possível processar a antecipação. Verifique se os itens ainda estão disponíveis.';
      toast({
        title: 'Falha na Antecipação',
        description: message,
        variant: 'destructive',
      });
    }
  });

  const items = anticipationData?.items || [];

  const simulation = useMemo(() => {
    const selectedItems = items.filter(item => selectedIds.has(item.settlementId));
    const originalNet = selectedItems.reduce((acc, curr) => acc + curr.netAmount, 0);
    const cost = selectedItems.reduce((acc, curr) => acc + curr.anticipationCost, 0);
    const net = originalNet - cost;

    return { originalNet, cost, net, count: selectedItems.length };
  }, [selectedIds, items]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = parseISO(dateStr);
      if (isValid(date)) return format(date, 'dd/MM/yyyy');
      return '--/--/----';
    } catch {
      return '--/--/----';
    }
  };

  const toggleSelect = (id: string, isBlocked?: boolean) => {
    if (isBlocked) return;
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const toggleSelectAll = () => {
    const allEnabled = items.filter(i => !i.isBlocked && !['BLOCKED', 'COMMITTED', 'LINKED_TO_GUARANTEE', 'ANTICIPATED'].includes(i.status || ''));
    if (selectedIds.size === allEnabled.length && allEnabled.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(allEnabled.map(i => i.settlementId)));
    }
  };

  const handleConfirm = () => {
    if (selectedIds.size === 0) return;
    executeMutation.mutate(Array.from(selectedIds));
  };

  const handleSupportRedirect = () => {
    const message = encodeURIComponent(`Olá, gostaria de solicitar a configuração da minha taxa de antecipação. Meu ID de Lojista é: ${merchantId}`);
    router.push(`/support?openTicket=true&category=taxas&subject=Configurar%20Taxa%20de%20Antecipacao&message=${message}`);
  };

  if (!isMounted) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="animate-spin text-primary w-10 h-10" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
        {/* Header de Título */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-[24px] border border-slate-100 shadow-sm">
          <div className="space-y-1 text-left">
            <h2 className="text-xl font-bold text-primary tracking-tight flex items-center gap-2">
              <Zap size={22} className="text-[#0A2540] fill-[#0A2540]/10" />
              Antecipação de Recebíveis
            </h2>
            <p className="text-slate-500 text-sm font-medium">Selecione os lançamentos que deseja antecipar para hoje.</p>
          </div>
          <div className="bg-[#0A2540] text-white px-5 py-3 rounded-xl flex items-center gap-3 shadow-lg">
            <TrendingUp size={18} className="text-white/70" />
            <div className="flex flex-col text-left">
              <span className="text-[9px] font-bold text-white/50 uppercase tracking-widest leading-none mb-1">Status da Conta</span>
              <span className="text-sm font-bold leading-none">Habilitado</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-left">
          {/* Coluna da Esquerda: Lista de Itens */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex justify-between items-center px-2">
              <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                <Calendar size={12} /> Lançamentos Disponíveis
              </h3>
              <button 
                onClick={toggleSelectAll} 
                className="text-[10px] font-bold text-[#0A2540] hover:underline uppercase tracking-tight"
              >
                {selectedIds.size > 0 ? 'Limpar Seleção' : 'Selecionar Todos'}
              </button>
            </div>

            <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-50 bg-slate-50/50">
                      <th className="w-16 px-6 py-4">
                        <div 
                          onClick={toggleSelectAll}
                          className={cn(
                            "w-5 h-5 rounded-md border-2 flex items-center justify-center cursor-pointer transition-all",
                            selectedIds.size > 0 ? "bg-[#0A2540] border-[#0A2540]" : "bg-white border-slate-200"
                          )}
                        >
                          {selectedIds.size > 0 && <Check size={12} className="text-white" />}
                        </div>
                      </th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">ID / Vencimento</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Líquido Original (MDR)</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Antecipado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {isLoading ? (
                      Array.from({ length: 6 }).map((_, i) => (
                        <tr key={i}><td className="px-6 py-4" colSpan={4}><div className="h-12 bg-slate-100 animate-pulse rounded-lg" /></td></tr>
                      ))
                    ) : isError && !isFeeMissing ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-20 text-center">
                          <h4 className="text-lg font-bold text-slate-900 mb-2 tracking-tight">Não foi possível carregar os lançamentos</h4>
                          <p className="text-sm font-medium text-slate-500 max-w-sm mx-auto mb-8 leading-relaxed">
                            {loadErrorMessage}
                          </p>
                          <button
                            onClick={() => refetch()}
                            className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#0A2540] text-white rounded-xl text-sm font-bold hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-black/10"
                          >
                            Tentar novamente <ArrowRight size={16} />
                          </button>
                        </td>
                      </tr>
                    ) : isFeeMissing ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-20 text-center animate-in fade-in zoom-in-95 duration-500">
                          <div className="w-20 h-20 bg-rose-50 rounded-full flex items-center justify-center mx-auto mb-6 border-8 border-rose-50/50">
                            <Headset size={32} className="text-rose-500" />
                          </div>
                          <h4 className="text-lg font-bold text-slate-900 mb-2 tracking-tight">Taxa não configurada</h4>
                          <p className="text-sm font-medium text-slate-500 max-w-sm mx-auto mb-8 leading-relaxed">
                            {(error as any)?.friendlyMessage || 'Você ainda não possui uma taxa de antecipação configurada.'} Para começar a antecipar seus recebíveis, entre em contato com nosso suporte.
                          </p>
                          <button 
                            onClick={handleSupportRedirect}
                            className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#0A2540] text-white rounded-xl text-sm font-bold hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-black/10"
                          >
                            Falar com Suporte <ArrowRight size={16} />
                          </button>
                        </td>
                      </tr>
                    ) : items.length > 0 ? (
                      items.map((item) => {
                        const isSelected = selectedIds.has(item.settlementId);
                        const isDisabled = item.isBlocked || ['BLOCKED', 'COMMITTED', 'LINKED_TO_GUARANTEE', 'ANTICIPATED'].includes(item.status || '');
                        
                        return (
                          <tr 
                            key={item.settlementId} 
                            onClick={() => toggleSelect(item.settlementId, isDisabled)}
                            className={cn(
                              "group transition-all cursor-pointer",
                              isDisabled ? "opacity-40 grayscale cursor-not-allowed bg-slate-50/20" : "hover:bg-slate-50/50",
                              isSelected && "bg-[#0A2540]/5"
                            )}
                          >
                            <td className="px-6 py-5">
                              <div className={cn(
                                "w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all",
                                isSelected ? "bg-[#0A2540] border-[#0A2540]" : "bg-white border-slate-200 group-hover:border-slate-300"
                              )}>
                                {isSelected && <Check size={12} className="text-white" />}
                              </div>
                            </td>
                            <td className="px-6 py-5">
                              <div className="flex flex-col">
                                <span className="text-sm font-bold text-slate-900 leading-tight">#optr_{item.settlementId.slice(-8).toUpperCase()}</span>
                                <span className="text-[10px] font-bold text-slate-400 mt-1 uppercase">{formatDate(item.originalSettlementDate)}</span>
                              </div>
                            </td>
                            <td className="px-6 py-5 text-right">
                              <span className="text-sm font-bold text-slate-900">{formatCurrency(item.netAmount)}</span>
                            </td>
                            <td className="px-6 py-5 text-right">
                              <div className="flex flex-col items-end">
                                <span className="text-sm font-bold text-emerald-600">{formatCurrency(item.netAmount - item.anticipationCost)}</span>
                                <span className="text-[9px] font-bold text-rose-500 uppercase tracking-tight">Custo: {formatCurrency(item.anticipationCost)}</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={4} className="px-6 py-20 text-center">
                          <XCircle size={40} className="mx-auto text-slate-200 mb-4" />
                          <p className="text-sm font-bold text-slate-500 uppercase">Nenhum lançamento disponível</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Coluna da Direita: Card de Simulação (Sticky) */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-6">
              <div className="bg-[#0A2540] border border-border rounded-[32px] shadow-2xl overflow-hidden flex flex-col text-left">
                <div className="p-8 pb-6 border-b border-white/5">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 bg-white/10 rounded-2xl flex items-center justify-center text-white">
                      <TrendingUp size={20} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">Resumo da Simulação</h3>
                      <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">{selectedIds.size} Itens Selecionados</p>
                    </div>
                  </div>
                </div>

                <div className="p-8 space-y-6">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl">
                      <span className="text-xs font-bold text-white/50 uppercase tracking-widest">Líquido Original (MDR)</span>
                      <span className="text-base font-bold text-white">{formatCurrency(simulation.originalNet)}</span>
                    </div>
                    <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl">
                      <span className="text-xs font-bold text-white/50 uppercase tracking-widest">Custo Operação</span>
                      <span className="text-base font-bold text-rose-400">-{formatCurrency(simulation.cost)}</span>
                    </div>
                    
                    <div className="pt-6 mt-4 border-t border-dashed border-white/10">
                      <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest block mb-1 text-center">Líquido Final p/ Hoje</span>
                      <p className="text-4xl font-black text-emerald-400 tracking-tighter text-center">
                        {formatCurrency(simulation.net)}
                      </p>
                    </div>
                  </div>

                  <button 
                    onClick={handleConfirm}
                    disabled={selectedIds.size === 0 || executeMutation.isPending}
                    className={cn(
                      "w-full py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-3 transition-all",
                      selectedIds.size > 0 
                        ? "bg-white text-[#0A2540] hover:scale-[1.02] active:scale-95 shadow-xl shadow-black/20" 
                        : "bg-white/10 text-white/20 cursor-not-allowed"
                    )}
                  >
                    {executeMutation.isPending ? (
                      <Loader2 className="animate-spin" size={18} />
                    ) : (
                      <>Confirmar Antecipação <ArrowRight size={18} /></>
                    )}
                  </button>
                </div>

                <div className="p-6 bg-black/20 border-t border-white/5 flex gap-4 items-start translate-y-px">
                  <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-400">
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-white/80 uppercase tracking-tight">Garantia OrionPay</span>
                    <p className="text-[10px] text-white/40 leading-relaxed font-medium mt-0.5">Operação segura com liquidação imediata em sua conta bancária cadastrada.</p>
                  </div>
                </div>
              </div>

              {/* Dica Adicional */}
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-start gap-4">
                <div className="p-3 bg-amber-50 rounded-2xl text-amber-600">
                  <Info size={18} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-tight">Aviso Importante</h4>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">As solicitações realizadas após as 16h (Horário de Brasília) serão liquidadas no próximo dia útil.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
