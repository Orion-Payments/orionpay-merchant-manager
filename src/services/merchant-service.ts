import api from '../lib/api';
import axios from 'axios';

/**
 * Instância pública do Axios (sem interceptor de auth).
 * Usada para rotas que não exigem autenticação, como o Onboarding.
 */
const publicApi = axios.create({
  baseURL: '/api/v1',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

publicApi.interceptors.request.use((config) => {
  const rand = () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');
  const id = `${rand()}-${rand().slice(0, 4)}-4${rand().slice(0, 3)}-a${rand().slice(0, 3)}-${rand()}${rand().slice(0, 4)}`;
  config.headers['X-Correlation-ID'] = id;
  if (config.method?.toUpperCase() === 'POST' && !config.headers['X-Idempotency-Key']) {
    config.headers['X-Idempotency-Key'] = id;
  }
  return config;
});

publicApi.interceptors.response.use(
  (response) => response,
  (error) => {
    const responseData = error.response?.data;
    const message =
      typeof responseData === 'object' && responseData !== null && typeof responseData.message === 'string'
        ? responseData.message
        : typeof responseData === 'string' && responseData.length < 200 && !responseData.startsWith('<')
          ? responseData
          : error.response?.status
            ? `Erro HTTP ${error.response.status}`
            : 'Falha na requisição. Verifique sua conexão.';
    return Promise.reject({ ...error, friendlyMessage: message });
  }
);

/**
 * Interface que representa os dados de Onboarding enviados ao Backend.
 * Seguindo as regras de negócio de envio apenas de dígitos.
 */
export interface MerchantOnboardingRequest {
  name: string;
  document: string;
  email: string;
  password: string;
  zipCode: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  bankCode: string;
  branch: string;
  account: string;
  accountDigit: string;
  accountType: 'CHECKING' | 'SAVINGS';
}

/**
 * Resposta de sucesso do Backend após o cadastro.
 */
export interface MerchantOnboardingResponse {
  id: string;
  status: 'PENDING_ANALYSIS' | 'ACTIVE' | 'REJECTED';
  created_at: string;
}

/**
 * MerchantService - Camada de Serviço para o Microserviço de Lojistas.
 */
export type ProductType = 'DEBIT' | 'CREDIT_A_VISTA' | 'CREDIT_PARCELADO';

export interface MerchantPricing {
  brand: string | null;
  productType: ProductType;
  productDescription: string;
  mdrPercentage: number | null;
  anticipationFee: number | null;
  settlementDays: number;
  effectiveDate: string | null;
  accepted: boolean;
}

export interface MerchantConfigs {
  acceptance: { productType: ProductType; description: string; accepted: boolean }[];
}

export interface MerchantProfile {
  merchantId: string;
  legalName: string;
  document: string;
  email: string | null;
  status: string | null;
  statusDescription: string | null;
  createdAt: string | null;
  address: {
    street: string | null; number: string | null; complement: string | null; neighborhood: string | null;
    city: string | null; state: string | null; zipCode: string | null;
  } | null;
  bankAccount: { bankCode: string | null; branch: string | null; accountMasked: string; accountType: string | null } | null;
}

export const MerchantService = {
  /**
   * Realiza o cadastro de um novo lojista (Onboarding).
   * Usa instância pública (sem Authorization header).
   * 
   * @param data - Dados do lojista (limpos de máscaras)
   * @returns Resposta de sucesso da API
   */
  async registerOnboarding(data: MerchantOnboardingRequest): Promise<MerchantOnboardingResponse> {
    const response = await publicApi.post<MerchantOnboardingResponse>('/merchants/onboarding', data);
    return response.data;
  },

  /** Taxas vigentes do lojista por produto e bandeira (GET /merchants/{id}/pricing). */
  async getPricing(merchantId: string): Promise<MerchantPricing[]> {
    const response = await api.get<MerchantPricing[]>(`/merchants/${merchantId}/pricing`);
    return response.data;
  },

  /** Gestão de Aceitação: produtos que o lojista aceita (GET /merchants/{id}/configs). */
  async getConfigs(merchantId: string): Promise<MerchantConfigs> {
    const response = await api.get<MerchantConfigs>(`/merchants/${merchantId}/configs`);
    return response.data;
  },

  /** Liga/desliga produtos. Produto desligado é recusado na venda (PATCH /merchants/{id}/configs). */
  async updateConfigs(
    merchantId: string,
    acceptance: { productType: ProductType; accepted: boolean }[],
  ): Promise<MerchantConfigs> {
    const response = await api.patch<MerchantConfigs>(`/merchants/${merchantId}/configs`, { acceptance });
    return response.data;
  },

  /** Dados completos do estabelecimento (GET /merchants/{id}). */
  async getMerchantDetails(merchantId: string): Promise<MerchantProfile> {
    const response = await api.get<MerchantProfile>(`/merchants/${merchantId}`);
    return response.data;
  },

  async getMerchantProfile(merchantId: string): Promise<{ merchantId: string; name: string }> {
    const response = await api.get<unknown>(`/merchants/${merchantId}`);
    const raw = response.data as Record<string, unknown>;
    const id =
      (typeof raw.merchantId === 'string' && raw.merchantId) ||
      (typeof raw.merchant_id === 'string' && raw.merchant_id) ||
      merchantId;
    const name =
      (typeof raw.name === 'string' && raw.name) ||
      (typeof raw.legalName === 'string' && raw.legalName) ||
      (typeof raw.legal_name === 'string' && raw.legal_name) ||
      (typeof raw.businessName === 'string' && raw.businessName) ||
      (typeof raw.business_name === 'string' && raw.business_name) ||
      (typeof raw.tradeName === 'string' && raw.tradeName) ||
      (typeof raw.trade_name === 'string' && raw.trade_name) ||
      '';

    return { merchantId: id, name: String(name) };
  },

  /**
   * Busca o resumo do dashboard para um lojista específico.
   */
  async getDashboardSummary(merchantId: string, period?: string): Promise<DashboardSummaryResponse> {
    const qs = period ? `?period=${period}` : '';
    try {
      const response = await api.get<unknown>(`/dashboard/${merchantId}/summary${qs}`);
      return normalizeDashboardSummary(response.data);
    } catch (err: unknown) {
      const status =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: unknown }).response === 'object' &&
        (err as { response?: { status?: unknown } }).response?.status !== undefined
          ? Number((err as { response: { status: number } }).response.status)
          : null;

      if (status !== 404) throw err;

      const candidates = [
        `/merchants/${merchantId}/dashboard/summary`,
        `/merchants/dashboard/${merchantId}/summary`,
        `/merchants/${merchantId}/summary`,
      ];

      for (const path of candidates) {
        try {
          const response = await api.get<unknown>(`${path}${qs}`);
          return normalizeDashboardSummary(response.data);
        } catch (fallbackErr: unknown) {
          const fallbackStatus =
            typeof fallbackErr === 'object' &&
            fallbackErr !== null &&
            'response' in fallbackErr &&
            typeof (fallbackErr as { response?: unknown }).response === 'object' &&
            (fallbackErr as { response?: { status?: unknown } }).response?.status !== undefined
              ? Number((fallbackErr as { response: { status: number } }).response.status)
              : null;
          if (fallbackStatus === 404) continue;
          throw fallbackErr;
        }
      }

      throw err;
    }
  }
};

const pickFirst = <T>(obj: unknown, keys: string[]): T | undefined => {
  if (typeof obj !== 'object' || obj === null) return undefined;
  const record = obj as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null) return value as T;
  }
  return undefined;
};

const toNumber = (value: unknown): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    // Treat R$ or spaces
    let cleanStr = value.replace(/R\$\s?/gi, '').trim();
    // Support Brazilian format "1.500.000,50" -> remove all dots, then replace comma
    if (cleanStr.includes(',') && cleanStr.includes('.')) {
      cleanStr = cleanStr.replace(/\./g, '').replace(',', '.');
    } else if (cleanStr.includes(',')) {
      cleanStr = cleanStr.replace(',', '.');
    }
    const n = Number(cleanStr);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
};

const toString = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return '';
  return String(value);
};

const toHourNumber = (value: unknown, fallback: number): number => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallback;

    const asNumber = Number(trimmed.replace(',', '.'));
    if (Number.isFinite(asNumber)) return asNumber;

    const match = trimmed.match(/^(\d{1,2})\s*[:h]/i);
    if (match) {
      const h = Number(match[1]);
      return Number.isFinite(h) ? h : fallback;
    }
  }
  return fallback;
};

const normalizeSalesTrend = (raw: unknown): SalesTrendItem[] => {
  const rawTrend =
    pickFirst<unknown>(raw, ['salesTrend', 'sales_trend', 'sales_trends', 'trend']) ??
    pickFirst<unknown>(raw, ['data', 'content']);

  const arr: unknown[] = Array.isArray(rawTrend)
    ? rawTrend
    : typeof rawTrend === 'object' && rawTrend !== null
      ? Object.values(rawTrend as Record<string, unknown>)
      : [];

  return arr
    .map((item, index) => {
      const hourRaw = pickFirst<unknown>(item, ['hour', 'h', 'time', 'label']);
      const hour = toHourNumber(hourRaw, index);

      const today = toNumber(
        pickFirst<unknown>(item, ['today', 'current', 'todayValue', 'today_value', 'todayAmount', 'today_amount'])
      );
      const yesterday = toNumber(
        pickFirst<unknown>(item, ['yesterday', 'previous', 'yesterdayValue', 'yesterday_value', 'yesterdayAmount', 'yesterday_amount'])
      );

      return { hour, today, yesterday };
    })
    .sort((a, b) => a.hour - b.hour);
};

const normalizeBrandDistribution = (raw: unknown): BrandDistributionItem[] => {
  const arr = pickFirst<unknown[]>(raw, ['brandDistribution', 'brand_distribution', 'brands', 'distribution']) ?? [];
  if (!Array.isArray(arr)) return [];

  const mapped = arr.map((item) => {
    const brand = toString(pickFirst<unknown>(item, ['brand', 'flag', 'scheme', 'cardBrand'])).trim();
    const value = toNumber(pickFirst<unknown>(item, ['value', 'amount', 'tpv']));
    const percentage = toNumber(pickFirst<unknown>(item, ['percentage', 'percent', 'share']));
    return { brand, value, percentage };
  });

  const total = mapped.reduce((acc, x) => acc + (Number.isFinite(x.value) ? x.value : 0), 0);

  return mapped.map((x) => ({
    ...x,
    brand: x.brand || '--',
    percentage: x.percentage > 0 ? x.percentage : total > 0 ? (x.value / total) * 100 : 0,
  }));
};

const normalizeDashboardSummary = (raw: unknown): DashboardSummaryResponse => {
  const tpv = toNumber(pickFirst<unknown>(raw, ['totalTpv', 'total_tpv', 'tpv', 'tpv_value', 'totalVolume']));
  const netRevenue = toNumber(pickFirst<unknown>(raw, [
    'totalNetRevenue', 'total_net_revenue', 'netRevenue', 'net_revenue', 'net', 'netRevenueAmount', 'receitaLiquida', 'totalNet'
  ]));
  const approvalRate = toNumber(pickFirst<unknown>(raw, ['approvalRate', 'approval_rate', 'approval', 'taxaAprovacao']));
  const activeTerminals = toNumber(pickFirst<unknown>(raw, ['activeTerminals', 'active_terminals', 'terminaisAtivos']));
  const availableBalance = toNumber(pickFirst<unknown>(raw, ['availableBalance', 'available_balance', 'balance', 'saldoDisponivel']));
  const futureReceivables = toNumber(
    pickFirst<unknown>(raw, ['totalGrossToAnticipate', 'totalNetToReceive', 'futureReceivables', 'future_receivables', 'recebiveis', 'pendingReceivables', 'totalAnticipation'])
  );
  const averageTicket = toNumber(pickFirst<unknown>(raw, [
    'ticketMedia', 'ticket_media', 'averageTicket', 'average_ticket', 'ticketMedio'
  ]));
  const approvedTransactions = toNumber(pickFirst<unknown>(raw, ['countTransactions', 'count_transactions', 'approvedTransactions', 'approved_transactions', 'approvedCount']));
  const rejectedTransactions = toNumber(pickFirst<unknown>(raw, ['rejectedTransactions', 'rejected_transactions', 'rejectedCount', 'rejected_count']));
  const salesTrend = normalizeSalesTrend(raw);
  const brandDistribution = normalizeBrandDistribution(raw);

  // Extract percentualComparison
  const percentObj = (pickFirst<Record<string, unknown>>(raw, ['percentualComparison', 'percentual_comparison']) || {}) as Record<string, any>;
  
  // TPV Trend
  const tpvComparison = percentObj.tpvComparison ?? percentObj.tpvVariation;
  const trendTpv = {
    value: Math.abs(toNumber(tpvComparison ?? 0)),
    isPositive: toNumber(tpvComparison ?? 0) >= 0,
  };

  // Net Revenue Trend
  const netRevenueComparison = percentObj.netRevenueComparison ?? percentObj.netRevenueVariation;
  const trendNetRevenue = {
    value: Math.abs(toNumber(netRevenueComparison ?? 0)),
    isPositive: toNumber(netRevenueComparison ?? 0) >= 0,
  };

  // Average Ticket Trend
  const ticketMediaComparison = percentObj.ticketMediaComparison ?? percentObj.ticketMediaVariation;
  const trendAverageTicket = {
    value: Math.abs(toNumber(ticketMediaComparison ?? 0)),
    isPositive: toNumber(ticketMediaComparison ?? 0) >= 0,
  };

  const countTransactionsComparison = percentObj.countTransactionsComparison ?? percentObj.countTransactionsVariation;
  const trendApprovedTransactions = {
    value: Math.abs(toNumber(countTransactionsComparison ?? 0)),
    isPositive: toNumber(countTransactionsComparison ?? 0) >= 0,
  };

  const historicalAverageTicket = toNumber(pickFirst<unknown>(raw, ['historicalAverageTicket', 'historical_average_ticket'])) || (averageTicket);

  const pendingWithdrawalRaw = pickFirst<any>(raw, ['pendingWithdrawal', 'pending_withdrawal']);
  const pendingWithdrawal = pendingWithdrawalRaw ? {
    id: toString(pendingWithdrawalRaw.id),
    amount: toNumber(pendingWithdrawalRaw.amount),
    status: toString(pendingWithdrawalRaw.status) as any,
    pixKey: toString(pendingWithdrawalRaw.pixKey),
    createdAt: toString(pendingWithdrawalRaw.createdAt),
    updatedAt: toString(pendingWithdrawalRaw.updatedAt),
  } : undefined;

  const withdrawalHistoryRaw = (
    pickFirst<any[]>(raw, ['withdrawalHistory', 'withdrawal_history', 'withdrawals']) || 
    []
  );

  const withdrawalHistory = withdrawalHistoryRaw.map(w => ({
    id: toString(w.id || w.payoutId || ''),
    amount: toNumber(w.amount || 0),
    status: toString(w.status || 'PENDING') as any,
    pixKey: toString(w.pixKey || w.pix_key || w.destination || ''),
    createdAt: toString(w.createdAt || w.created_at || new Date().toISOString()),
    updatedAt: toString(w.updatedAt || w.updated_at || new Date().toISOString()),
  }));

  return {
    tpv,
    netRevenue,
    approvalRate,
    activeTerminals,
    availableBalance,
    futureReceivables,
    averageTicket,
    approvedTransactions,
    rejectedTransactions,
    trendTpv,
    trendNetRevenue,
    trendAverageTicket,
    trendApprovedTransactions,
    historicalAverageTicket,
    salesTrend,
    brandDistribution,
    pendingWithdrawal,
    withdrawalHistory,
  };
};

/**
 * Interfaces para o Dashboard
 */
export interface DashboardSummaryResponse {
  tpv: number;
  netRevenue: number;
  approvalRate: number;
  activeTerminals: number;
  availableBalance: number;
  futureReceivables: number;
  averageTicket: number;
  approvedTransactions: number;
  rejectedTransactions: number;
  trendTpv: { value: number; isPositive: boolean };
  trendNetRevenue: { value: number; isPositive: boolean };
  trendAverageTicket: { value: number; isPositive: boolean };
  trendApprovedTransactions: { value: number; isPositive: boolean };
  historicalAverageTicket: number;
  salesTrend: SalesTrendItem[];
  brandDistribution: BrandDistributionItem[];
  pendingWithdrawal?: import('@/types').Withdrawal;
  withdrawalHistory: import('@/types').Withdrawal[];
}

export interface SalesTrendItem {
  hour: number;
  today: number;
  yesterday: number;
}

export interface BrandDistributionItem {
  brand: string;
  value: number;
  percentage: number;
}
