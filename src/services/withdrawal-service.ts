import api from '@/lib/api';
import { Withdrawal, WithdrawalPageResponse } from '@/types';

export const WithdrawalService = {
  async requestWithdrawal(merchantId: string, amount: number, pixKey: string): Promise<any> {
    const response = await api.post(
      `/merchants/withdrawals`,
      { merchantId, amount, pixKey },
      { 
        timeout: 30000,
        headers: { 
          'X-Idempotency-Key': typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `wd-${Date.now()}-${Math.random().toString(16).slice(2)}` 
        } 
      }
    );
    return response;
  },

  async getWithdrawals(
    params: { page?: number; size?: number; status?: string; days?: number; merchantId?: string }
  ): Promise<WithdrawalPageResponse> {
    const merchantId = params.merchantId || (typeof window !== 'undefined' ? localStorage.getItem('auth:merchantId') : null);
    const finalParams = { ...params, merchantId };

    const response = await api.get(`/merchants/withdrawals/history`, { 
      params: finalParams 
    });
    
    const raw = response.data;
    if (process.env.NODE_ENV === 'development') {
        console.log('[DEBUG] Withdrawal History Raw:', raw);
    }

    const itemsRaw = (
      (Array.isArray(raw) ? raw : null) ||
      (raw && typeof raw === 'object' ? (raw.items || raw.content || raw.data || raw.payouts || raw.withdrawals || []) : [])
    ) as any[];

    const items: Withdrawal[] = itemsRaw.map(w => {
      // Normalização de status ultra-resiliente
      const rawStatus = String(w.status || w.withdrawalStatus || w.state || 'PENDING').toUpperCase();
      let finalStatus: any = rawStatus;

      // Mapeamento de variações de Sucesso/Concluído
      if (['SUCCESS', 'COMPLETED', 'WITHDRAWAL_COMPLETED', 'PAID', 'FINISHED', 'SETTLED', 'CONCLUIDO'].includes(rawStatus)) {
        finalStatus = 'COMPLETED';
      } 
      // Mapeamento de variações de Falha
      else if (['FAILED', 'ERROR', 'DENIED', 'REJECTED', 'CANCELED', 'CANCELLED', 'FALHOU'].includes(rawStatus)) {
        finalStatus = 'FAILED';
      }
      // Mapeamento de variações de Processamento
      else if (['PROCESSING', 'WAITING_BANK_CONFIRMATION', 'PENDING', 'SCHEDULED', 'AWAITING'].includes(rawStatus)) {
        finalStatus = 'PROCESSING';
      }

      return {
        id: String(w.id || w.payoutId || w.externalId || ''),
        amount: Number(w.amount || 0),
        status: finalStatus,
        pixKey: String(w.pixKey || w.pix_key || w.destination || ''),
        errorReason: String(w.errorReason || w.errorMessage || w.error_reason || w.message || ''),
        createdAt: String(w.createdAt || w.created_at || new Date().toISOString()),
        updatedAt: String(w.updatedAt || w.updated_at || new Date().toISOString()),
      };
    });

    return {
      items,
      totalPages: Number(raw?.page?.totalPages ?? raw?.totalPages ?? raw?.total_pages ?? 1),
      totalElements: Number(raw?.page?.totalElements ?? raw?.totalElements ?? raw?.total_elements ?? items.length),
      size: Number(raw?.page?.size ?? raw?.size ?? 10),
      number: Number(raw?.page?.number ?? raw?.number ?? raw?.page ?? 0),
    };
  },
};
