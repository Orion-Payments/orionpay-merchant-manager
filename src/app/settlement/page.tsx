'use client';

import React, { useState, useMemo, useRef } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Settlement } from '@/types';
import { AuthService } from '@/services/auth-service';
import { format, startOfMonth, endOfMonth, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  ArrowUpRight, 
  CheckCircle2, 
  Clock, 
  Wallet,
  Download,
  ShieldCheck,
  Search,
  CircleDollarSign,
  AlertCircle,
  ChevronDown,
  Lock,
  X,
  CreditCard,
  Hash,
  ShieldAlert,
  Upload,
  FileText,
  Check,
  Loader2,
  Trash2,
  MoreHorizontal,
  Eye,
  ArrowRight
} from 'lucide-react';
import { cn } from '@/lib/utils';

// --- Modal de Contestação (Stepper Completo Restaurado) ---
interface DisputeModalProps {
  settlement: Settlement;
  onClose: () => void;
  onSuccess: () => void;
}

const DisputeModal = ({ settlement, onClose, onSuccess }: DisputeModalProps) => {
  const [step, setStep] = useState(1);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const disputeReasons = [
    { id: 'FRAUD', label: 'Fraude Suspeita' },
    { id: 'NOT_DELIVERED', label: 'Mercadoria Não Entregue' },
    { id: 'SERVICE_NOT_PROVIDED', label: 'Serviço Não Prestado' },
    { id: 'AMOUNT_ERROR', label: 'Erro no Valor Cobrado' },
    { id: 'DUPLICATE', label: 'Cobrança Duplicada' }
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setFiles(prev => [...prev, ...Array.from(e.target.files!)]);
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    setIsUploading(true);
    setUploadProgress(20);
    
    // Simulação do Fluxo Completo de Upload
    setTimeout(() => {
      setUploadProgress(60);
      setTimeout(() => {
        setUploadProgress(100);
        setTimeout(() => {
          onSuccess();
          onClose();
        }, 500);
      }, 1000);
    }, 1000);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  return (
    <div className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-xl overflow-hidden animate-in zoom-in-95 duration-300">
        
        {/* Header */}
        <div className="p-6 pb-4 flex justify-between items-start border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-lg flex items-center justify-center">
              <ShieldAlert size={20} />
            </div>
            <div className="text-left">
              <h2 className="text-lg font-bold text-primary tracking-tight">Contestação Preventiva</h2>
              <p className="text-[10px] text-muted-foreground font-bold font-mono tracking-widest uppercase">
                ID: optr_{settlement.id.slice(-10).toUpperCase()}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-full text-muted-foreground transition-all">
            <X size={20} />
          </button>
        </div>

        {/* Stepper Progress */}
        <div className="px-8 pt-6 flex items-center gap-4">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2 flex-1">
              <div className={cn(
                "w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold transition-all",
                step >= s ? "bg-[#0A2540] text-white shadow-lg" : "bg-muted text-muted-foreground"
              )}>
                {step > s ? <Check size={12} /> : s}
              </div>
              <div className={cn("h-0.5 flex-1 rounded-full", step > s ? "bg-[#0A2540]" : "bg-muted")} />
            </div>
          ))}
        </div>

        {/* Form Content */}
        <div className="p-8 min-h-[350px]">
          
          {/* Passo 1: Motivo */}
          {step === 1 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="space-y-3 text-left">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Qual o motivo da disputa?</label>
                <div className="relative group">
                  <select
                    className="w-full bg-muted/30 border border-input rounded-xl p-4 pr-12 text-sm font-medium text-primary appearance-none focus:ring-2 focus:ring-primary/10 transition-all cursor-pointer"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  >
                    <option value="" disabled>Selecione uma opção...</option>
                    {disputeReasons.map((r) => (
                      <option key={r.id} value={r.id}>{r.label}</option>
                    ))}
                  </select>
                  <ChevronDown size={18} className="absolute right-5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none transition-all" />
                </div>
              </div>
              <div className="space-y-2 text-left">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Observações Adicionais</label>
                <textarea 
                  className="w-full bg-muted/30 border border-input rounded-xl p-4 focus:ring-2 focus:ring-primary/10 h-28 text-sm text-primary"
                  placeholder="Explique detalhadamente o ocorrido (Opcional)..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Passo 2: Provas */}
          {step === 2 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="space-y-1 text-left">
                <h3 className="text-sm font-bold text-primary">Anexar Provas de Defesa</h3>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-tight">NF-e, Comprovante de Entrega ou conversas no WhatsApp</p>
              </div>

              <div 
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-border rounded-xl p-10 flex flex-col items-center justify-center gap-3 bg-muted/10 hover:bg-muted/20 transition-all cursor-pointer group"
              >
                <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-muted-foreground group-hover:text-primary shadow-sm transition-all border border-border">
                  <Upload size={24} />
                </div>
                <div className="text-center">
                  <p className="text-sm font-bold text-primary">Clique para selecionar arquivos</p>
                  <p className="text-[10px] text-muted-foreground font-bold tracking-tight">PDF, PNG, JPG (Máx. 10MB)</p>
                </div>
                <input type="file" multiple hidden ref={fileInputRef} onChange={handleFileChange} />
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border border-border">
                    <div className="flex items-center gap-3">
                      <FileText size={16} className="text-muted-foreground" />
                      <span className="text-xs font-bold text-primary truncate max-w-[200px]">{f.name}</span>
                    </div>
                    <button onClick={() => removeFile(i)} className="text-muted-foreground hover:text-destructive transition-all">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Passo 3: Resumo */}
          {step === 3 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300 text-left">
              <div className="bg-muted/30 rounded-xl p-6 space-y-4">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b border-border pb-3">
                  <span>Resumo da Transação</span>
                  <span className="text-primary">Defesa Prévia</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase">Valor</span>
                    <p className="text-sm font-bold text-primary">{formatCurrency(settlement.amount_net)}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase">Data Liq.</span>
                    <p className="text-sm font-bold text-primary">{format(parseISO(settlement.settlement_date), 'dd/MM/yyyy')}</p>
                  </div>
                </div>
                <div className="space-y-1 pt-2">
                  <span className="text-[10px] text-muted-foreground font-bold uppercase">Motivo da Disputa</span>
                  <p className="text-sm font-bold text-amber-600 uppercase tracking-tight">{disputeReasons.find(r => r.id === reason)?.label}</p>
                </div>
              </div>

              <div className="bg-emerald-50 text-emerald-700 p-4 rounded-xl flex items-center gap-3 border border-emerald-100">
                <CheckCircle2 size={20} />
                <p className="text-[10px] font-bold leading-relaxed">
                  Você está anexando <strong>{files.length} documento(s)</strong> de defesa. Isso aumenta significativamente a chance de evitar o Chargeback definitivo pelo banco.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Upload Progress Bar */}
        {isUploading && (
          <div className="px-8 pb-4 space-y-2 animate-in fade-in">
            <div className="flex justify-between text-[10px] font-bold text-primary uppercase">
              <span>Sincronizando Provas...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-1 w-full bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="p-8 pt-0 flex gap-3">
          {step > 1 && !isUploading && (
            <button 
              onClick={() => setStep(s => s - 1)}
              className="px-6 py-3 border border-input rounded-xl text-xs font-bold hover:bg-muted transition-all text-muted-foreground uppercase tracking-widest"
            >
              Voltar
            </button>
          )}
          
          <button 
            disabled={isUploading || (step === 1 && !reason) || (step === 2 && files.length === 0)}
            onClick={() => {
              if (step < 3) setStep(s => s + 1);
              else handleSubmit();
            }}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:opacity-90 disabled:opacity-30 transition-all shadow-md uppercase tracking-widest"
          >
            {isUploading ? (
              <Loader2 className="animate-spin" size={18} />
            ) : step === 3 ? (
              <>Enviar Contestação <ArrowRight size={16} /></>
            ) : (
              'Próximo Passo'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

const DailyCard = ({
  date,
  daySummary,
  formatCurrency,
}: {
  date: string;
  daySummary: any;
  formatCurrency: (v: number) => string;
}) => {
  return (
    <div className="bg-card border border-border rounded-xl shadow-sm text-left mb-4 overflow-hidden">
      <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 bg-card gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-muted/50 rounded-xl flex flex-col items-center justify-center border border-border shadow-sm flex-shrink-0">
            <span className="text-[10px] font-bold text-muted-foreground uppercase">{format(parseISO(date), 'MMM', { locale: ptBR })}</span>
            <span className="text-sm font-bold text-primary">{format(parseISO(date), 'dd')}</span>
          </div>
          <div className="flex flex-col text-left">
            <span className="text-sm font-bold text-primary capitalize">{format(parseISO(date), "EEEE, dd 'de' MMMM", { locale: ptBR })}</span>
            <span className="text-xs text-muted-foreground font-medium">{daySummary.transactionCount} lançamento(s)</span>
            <div className="flex gap-1 mt-1 flex-wrap">
               {(daySummary.status_summary || []).map((st: string) => (
                  <span key={st} className="text-[9px] px-1.5 py-0.5 rounded bg-muted font-bold text-muted-foreground uppercase">{st}</span>
               ))}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between w-full sm:w-auto gap-6 mt-2 sm:mt-0">
          <div className="flex border-r border-border pr-6 flex-col text-left sm:text-right">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Bruto do Dia</span>
            <span className="text-sm font-medium text-slate-500">{formatCurrency(daySummary.total_gross)}</span>
          </div>
          <div className="flex flex-col text-left sm:text-right">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Líquido do Dia</span>
            <span className="text-lg font-bold text-primary">{formatCurrency(daySummary.total_net)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}


export default function SettlementPage() {
  const queryClient = useQueryClient();
  const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 10;
  
  const [selectedSettlementId, setSelectedSettlementId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDisputeModalOpen, setIsDisputeModalOpen] = useState(false);
  const [settlementToDispute, setSettlementToDispute] = useState<Settlement | null>(null);

  const merchantId = AuthService.getMerchantId();

  const { data, isLoading } = useQuery({
    queryKey: ['agenda', startDate, endDate, statusFilter, merchantId, page],
    queryFn: async () => {
      if (!merchantId) return { items: [], summary: { totalGrossAmount: 0, totalCommittedAmount: 0, totalAvailableAmount: 0 }, totalPages: 0, totalElements: 0 };
      const response = await api.get(`/settlements/schedule`, { 
        params: { 
          merchantId,
          startDate,
          endDate,
          status: statusFilter || undefined,
          page, 
          size: pageSize 
        } 
      });
      // Suporte para múltiplos wrappers de resposta, dependendo se o Back-end
      // retorna um array puro ou um Page<T> do Spring Boot (.content)
      let itemsList = [];
      if (Array.isArray(response.data)) {
        itemsList = response.data;
      } else if (response.data && Array.isArray(response.data.items)) {
        itemsList = response.data.items;
      } else if (response.data && Array.isArray(response.data.content)) {
        itemsList = response.data.content;
      } else if (response.data && Array.isArray(response.data.data)) {
        itemsList = response.data.data;
      } else if (response.data && Array.isArray(response.data.schedule)) {
        itemsList = response.data.schedule;
      }

      return { 
        items: itemsList, 
        summary: response.data.summary || { 
          totalGrossAmount: parseFloat(response.data.totalPeriodGross || '0'), 
          totalCommittedAmount: 0, // Mock ou se vier da API futura
          totalAvailableAmount: parseFloat(response.data.totalPeriodNet || '0') 
        }, 
        totalPages: response.data.totalPages || 1, 
        totalElements: response.data.totalElements || response.data.totalTransactionsInPeriod || 0 
      };
    },
    enabled: !!merchantId,
  });

  const { data: detail, isLoading: isLoadingDetail } = useQuery({
    queryKey: ['settlement-detail', selectedSettlementId],
    queryFn: async () => {
      if (!selectedSettlementId) return null;
      const response = await api.get(`/merchants/agenda/${selectedSettlementId}/detail`);
      return response.data;
    },
    enabled: !!selectedSettlementId && isModalOpen,
  });

  const { data: anticipationData, isLoading: isLoadingAnticipation } = useQuery({
    queryKey: ['anticipation-available', merchantId],
    queryFn: async () => {
      if (!merchantId) return null;
      const response = await api.get(`/merchants/${merchantId}/anticipation/available`);
      return response.data;
    },
    enabled: !!merchantId,
    retry: (failureCount, error: any) => {
      if (error?.response?.status === 400 || error?.response?.status === 401 || error?.response?.status === 403) return false;
      return failureCount < 3;
    }
  });

  const scheduleDays = Array.isArray(data?.items) ? data.items : [];

  const summary = data?.summary || { totalGrossAmount: 0, totalCommittedAmount: 0, totalAvailableAmount: 0 };

  const filteredData = useMemo(() => {
    // Se o backend já enviou agrupado corretamente (espera props como date, expected_settlement_date, etc)
    if (scheduleDays.length > 0 && (scheduleDays[0].expected_settlement_date || scheduleDays[0].expectedSettlementDate || scheduleDays[0].date)) {
      return scheduleDays.map((d: any) => ({
        ...d,
        expected_settlement_date: d.expected_settlement_date || d.expectedSettlementDate || d.date,
        total_gross: d.total_gross || d.totalGross || 0,
        total_net: d.total_net || d.totalNet || 0,
        status_summary: d.status_summary || d.statusSummary || [],
        transactionCount: d.transactionCount || d.transaction_count || 1,
      }));
    }

    // Fallback absoluto: Se o backend estiver enviando uma lista "bruta" de transações
    // (como o JSON mostrado, com createdAt, amount e netAmount)
    const groups: Record<string, any> = {};
    
    scheduleDays.forEach((s: any) => {
       // Pega a data (tenta settlementDate, createdAt ou uma data genérica)
       const rawDate = s.settlementDate || s.settlement_date || s.createdAt || s.created_at || new Date().toISOString();
       const dateKey = rawDate.split('T')[0];
       
       if (!groups[dateKey]) {
         groups[dateKey] = {
           expected_settlement_date: dateKey,
           total_gross: 0,
           total_net: 0,
           status_summary: new Set<string>(),
           transactionCount: 0
         };
       }
       
       const gross = Number(s.amount_gross || s.grossAmount || s.amount || 0);
       const net = Number(s.amount_net || s.netAmount || s.net_amount || 0);
       
       groups[dateKey].total_gross += gross;
       groups[dateKey].total_net += net;
       groups[dateKey].transactionCount += 1;
       
       const st = s.status || 'PENDING';
       groups[dateKey].status_summary.add(st);
    });

    // Converter para array e ordenar da data mais recente para a mais antiga
    return Object.values(groups)
      .map(g => ({
         ...g,
         status_summary: Array.from(g.status_summary)
      }))
      .sort((a,b) => new Date(b.expected_settlement_date).getTime() - new Date(a.expected_settlement_date).getTime());
      
  }, [scheduleDays]);
  const formatCurrency = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  return (
    <MainLayout>
      <div className="space-y-6 animate-in fade-in pb-20">
        
        {/* Header Section */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="space-y-1 text-left">
            <h2 className="text-xl font-bold text-primary tracking-tight">Agenda Financeira</h2>
            <p className="text-muted-foreground text-sm">Acompanhe suas liquidações agrupadas por dia.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-card border border-border p-1.5 rounded-xl shadow-sm">
              <span className="text-xs font-bold text-muted-foreground px-2 uppercase tracking-widest">Início</span>
              <input type="date" className="bg-muted/30 border-none text-sm font-bold text-primary focus:ring-0 rounded-lg p-1.5" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div className="flex items-center gap-2 bg-card border border-border p-1.5 rounded-xl shadow-sm">
              <span className="text-xs font-bold text-muted-foreground px-2 uppercase tracking-widest">Fim</span>
              <input type="date" className="bg-muted/30 border-none text-sm font-bold text-primary focus:ring-0 rounded-lg p-1.5" value={endDate} onChange={e => setEndDate(e.target.value)} />
            </div>
          </div>
        </div>

        {/* KPIs Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="bg-[#0A2540] border border-border p-6 rounded-xl shadow-sm text-white">
            <span className="text-[10px] font-bold text-white/60 uppercase tracking-widest flex items-center gap-1.5 mb-1"><CalendarIcon size={14} /> Agenda Futura Líquida</span>
            <span className="text-2xl font-bold tracking-tight">
              {isLoadingAnticipation ? <Loader2 className="animate-spin text-white/60" size={24} /> : formatCurrency(anticipationData?.items?.reduce((acc: number, item: any) => acc + (item.netAmount || 0), 0) || 0)}
            </span>
            <p className="text-[10px] font-medium text-white/40 mt-2 leading-tight">Valor líquido total a receber das vendas futuras.</p>
          </div>
          <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5 mb-1"><Lock size={14} /> Comprometido / Bloqueado</span>
            <span className="text-2xl font-bold text-rose-600 tracking-tight">{formatCurrency(summary.totalCommittedAmount)}</span>
            <p className="text-[10px] font-medium text-muted-foreground mt-2 leading-tight">Valores travados por CERC/TAG em garantias.</p>
          </div>
          <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5 mb-1"><CircleDollarSign size={14} /> Livre p/ Antecipar</span>
            <span className="text-2xl font-bold text-emerald-600 tracking-tight">
              {isLoadingAnticipation ? <Loader2 className="animate-spin text-emerald-600/60" size={24} /> : formatCurrency(anticipationData?.totalNetToReceive || 0)}
            </span>
            <p className="text-[10px] font-medium text-muted-foreground mt-2 leading-tight">Valor líquido estimado disponível para antecipação hoje.</p>
          </div>
        </div>

        {/* Search Section */}
        <div className="flex flex-col md:flex-row gap-4 justify-between items-center bg-card p-4 rounded-xl border border-border shadow-sm text-left">
          <div className="flex items-center gap-4 w-full md:w-auto">
             <div className="relative w-full md:w-64">
               <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted-foreground">Status</div>
               <select className="w-full pl-16 pr-8 py-2 bg-muted/30 border border-input rounded-lg text-sm font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/10 appearance-none" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                 <option value="">Todos</option>
                 <option value="AGENDADO">Agendado</option>
                 <option value="PAGO">Pago</option>
                 <option value="ANTECIPADO">Antecipado</option>
                 <option value="BLOQUEADO">Bloqueado</option>
               </select>
               <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={16} />
             </div>
          </div>
          <button className="w-full md:w-auto flex items-center justify-center gap-2 px-4 py-2 border border-input rounded-lg hover:bg-muted transition-colors text-sm font-bold text-muted-foreground uppercase tracking-widest">
            <Download size={16} /> Exportar CSV
          </button>
        </div>

        {/* Main List */}
        <div className="space-y-0 text-left">
          {isLoading ? (
            <div className="p-12 text-center text-sm font-bold text-muted-foreground animate-pulse border border-border bg-card rounded-xl">Carregando lançamentos da agenda...</div>
          ) : filteredData.length === 0 ? (
            <div className="p-12 text-center bg-card border border-border rounded-xl shadow-sm">
               <p className="text-sm font-semibold text-muted-foreground">Nenhum lançamento encontrado para os filtros e data selecionados.</p>
            </div>
          ) : (
            filteredData.map((daySummary: any) => (
              <DailyCard 
                key={daySummary.expected_settlement_date} 
                date={daySummary.expected_settlement_date} 
                daySummary={daySummary} 
                formatCurrency={formatCurrency}
              />
            ))
          )}
          
          {!isLoading && filteredData.length > 0 && (
            <div className="p-4 border border-border rounded-xl flex items-center justify-between bg-card mt-4 shadow-sm">
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest text-left">Página {page + 1} de {data?.totalPages || 1}</div>
              <div className="flex gap-2">
                <button disabled={page <= 0} onClick={() => setPage(p => p - 1)} className="px-4 py-2 border border-input rounded-lg text-xs font-bold disabled:opacity-50 transition-all hover:bg-muted/50 bg-muted/20">Anterior</button>
                <button disabled={page >= (data?.totalPages || 1) - 1} onClick={() => setPage(p => p + 1)} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-bold disabled:opacity-50 transition-all hover:opacity-90 shadow-sm">Próximo</button>
              </div>
            </div>
          )}
        </div>

        {/* Modal de Detalhes */}
        {isModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in transition-all text-left">
            <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-sm p-6 animate-in zoom-in-95">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-lg font-bold text-primary tracking-tight">Detalhes</h3>
                  <p className="text-[10px] font-mono text-muted-foreground font-bold tracking-widest uppercase">optr_{selectedSettlementId?.slice(-10).toUpperCase()}</p>
                  {detail && (
                    <div className={cn(
                      "inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold border mt-2",
                      detail.titularidade === 'DISPONÍVEL' ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-amber-100 text-amber-800 border-amber-200"
                    )}>
                      {detail.titularidade === 'DISPONÍVEL' ? 'LIVRE PARA USO' : 'TRAVADO EM GARANTIA'}
                    </div>
                  )}
                </div>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-muted rounded-full transition-all text-muted-foreground"><X size={20} /></button>
              </div>
              {isLoadingDetail ? <Loader2 className="animate-spin mx-auto my-12 text-primary/20" /> : detail && (
                <div className="space-y-6">
                  <div className="bg-muted/30 p-4 rounded-xl space-y-3">
                    <div className="flex justify-between text-sm font-medium"><span className="text-muted-foreground">Bruto</span><span className="text-emerald-600 font-bold">+{formatCurrency(detail.grossAmount)}</span></div>
                    <div className="flex justify-between text-sm font-medium"><span className="text-muted-foreground">Taxa MDR</span><span className="text-rose-600 font-bold">-{formatCurrency(detail.mdrAmount)}</span></div>
                    <div className="h-px bg-border my-2" />
                    <div className="flex justify-between text-base font-bold text-primary"><span>Líquido</span><span>{formatCurrency(detail.netAmount)}</span></div>
                  </div>
                  <div className="bg-blue-50 border border-blue-100 p-3 rounded-lg flex items-center gap-2">
                    <ShieldCheck size={16} className="text-blue-600" />
                    <span className="text-[10px] font-bold text-blue-800 uppercase tracking-tight">NSU: {detail.nsu} • Parcela {detail.installmentLabel}</span>
                  </div>
                  <button className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-bold text-sm shadow-sm hover:opacity-90 flex items-center justify-center gap-2 transition-all"><Download size={18} /> Baixar PDF</button>
                </div>
              )}
            </div>
          </div>
        )}

        {isDisputeModalOpen && settlementToDispute && <DisputeModal settlement={settlementToDispute} onClose={() => setIsDisputeModalOpen(false)} onSuccess={() => queryClient.invalidateQueries({ queryKey: ['agenda'] })} />}
      </div>
    </MainLayout>
  );
}
