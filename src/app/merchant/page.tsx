'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { MainLayout } from '@/components/layout/MainLayout';
import { Building2, MapPin, Mail, CheckCircle2, Building, AlertCircle, Clock, CalendarDays } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMerchantId } from '@/hooks/use-merchant-id';
import { MerchantService } from '@/services/merchant-service';
import { OrionInlineLoading } from '@/components/ui/orion-loader';

/** CNPJ (14) ou CPF (11) com máscara; outros valores como vieram. */
const formatDocument = (doc: string) => {
  const d = doc.replace(/\D/g, '');
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  return doc;
};

const formatZip = (zip: string | null) => (zip && /^\d{8}$/.test(zip) ? `${zip.slice(0, 5)}-${zip.slice(5)}` : zip ?? '');

const ACCOUNT_TYPES: Record<string, string> = { CHECKING: 'Conta corrente', SAVINGS: 'Poupança', PAYMENT: 'Conta de pagamento' };

export default function MerchantPage() {
  const merchantId = useMerchantId();
  const { data: profile, isLoading, isError } = useQuery({
    queryKey: ['merchant-profile', merchantId],
    queryFn: () => MerchantService.getMerchantDetails(merchantId),
    enabled: !!merchantId,
  });

  const active = profile?.status === 'ACTIVE';
  const address = profile?.address;
  const bank = profile?.bankAccount;

  return (
    <MainLayout>
      <div className="space-y-8 max-w-5xl mx-auto">
        <div className="flex justify-between items-end">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-primary tracking-tight">Dados do Estabelecimento</h2>
            <p className="text-muted-foreground text-sm">Informações cadastrais e domicílio bancário do lojista.</p>
          </div>
          {profile?.statusDescription && (
            <div
              className={cn(
                'flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border',
                active ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
              )}
            >
              {active ? <CheckCircle2 size={14} /> : <Clock size={14} />}
              {profile.statusDescription}
            </div>
          )}
        </div>

        {isLoading && <OrionInlineLoading text="Carregando os dados do estabelecimento..." />}
        {isError && (
          <p className="text-sm text-red-600 font-medium">Não foi possível carregar os dados do estabelecimento agora.</p>
        )}

        {profile && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Dados cadastrais */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-card p-8 rounded-3xl border border-border shadow-sm space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center">
                    <Building size={32} className="text-primary" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-primary">{profile.legalName}</h3>
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                      {profile.document.replace(/\D/g, '').length === 11 ? 'CPF' : 'CNPJ'}: {formatDocument(profile.document)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="flex items-start gap-3">
                    <MapPin size={18} className="text-muted-foreground shrink-0 mt-0.5" />
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase">Endereço Comercial</span>
                      {address ? (
                        <>
                          <span className="text-sm font-medium text-primary">
                            {[address.street, address.number].filter(Boolean).join(', ')}
                            {address.complement ? ` - ${address.complement}` : ''}
                            {address.neighborhood ? ` - ${address.neighborhood}` : ''}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {[address.city, address.state].filter(Boolean).join(' - ')} | {formatZip(address.zipCode)}
                          </span>
                        </>
                      ) : (
                        <span className="text-sm text-muted-foreground">Não informado</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <Mail size={18} className="text-muted-foreground shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">E-mail</span>
                        <span className="text-sm font-medium text-primary">{profile.email ?? 'Não informado'}</span>
                      </div>
                    </div>
                    {profile.createdAt && (
                      <div className="flex items-start gap-3">
                        <CalendarDays size={18} className="text-muted-foreground shrink-0 mt-0.5" />
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase">Cliente desde</span>
                          <span className="text-sm font-medium text-primary">
                            {new Date(profile.createdAt).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Domicílio bancário (conta de destino dos saques, mascarada pelo backend) */}
              <div className="bg-card p-8 rounded-3xl border border-border shadow-sm space-y-6 relative overflow-hidden">
                <div className="absolute right-[-20px] top-[-20px] opacity-5">
                  <Building2 size={160} />
                </div>
                <div className="relative z-10 flex items-center justify-between">
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-primary">Domicílio Bancário</h3>
                    <p className="text-xs text-muted-foreground font-medium">Conta onde você recebe seus saques.</p>
                  </div>
                  <div className="p-3 bg-primary/5 rounded-2xl">
                    <Building2 size={24} className="text-primary" />
                  </div>
                </div>

                {bank ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
                    <div className="p-4 bg-muted/20 rounded-2xl border border-border">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Banco</span>
                      <span className="text-sm font-bold text-primary">{bank.bankCode ?? '—'}</span>
                    </div>
                    <div className="p-4 bg-muted/20 rounded-2xl border border-border">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Agência</span>
                      <span className="text-sm font-bold text-primary">{bank.branch ?? '—'}</span>
                    </div>
                    <div className="p-4 bg-muted/20 rounded-2xl border border-border">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">
                        {ACCOUNT_TYPES[bank.accountType ?? ''] ?? 'Conta'}
                      </span>
                      <span className="text-sm font-bold text-primary">{bank.accountMasked}</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Nenhuma conta bancária cadastrada.</p>
                )}

                <div className="pt-2 flex items-center gap-2 text-[10px] font-bold text-amber-600 bg-amber-50 px-3 py-2 rounded-lg border border-amber-100">
                  <AlertCircle size={14} />
                  Para alterar os dados cadastrais ou a conta bancária, fale com o suporte da OrionPay.
                </div>
              </div>
            </div>

            {/* Situação do cadastro */}
            <div className="space-y-6">
              <div className="bg-primary p-6 rounded-3xl text-primary-foreground space-y-4 shadow-xl shadow-primary/20">
                <span className="text-primary-foreground/60 text-[10px] uppercase font-bold tracking-widest block">
                  Situação do cadastro
                </span>
                <div className="flex items-center gap-2">
                  {active ? <CheckCircle2 size={20} className="text-accent" /> : <Clock size={20} className="text-amber-300" />}
                  <span className="text-xl font-bold tracking-tight">{profile.statusDescription ?? profile.status}</span>
                </div>
                <p className="text-xs text-primary-foreground/70 leading-relaxed">
                  {active
                    ? 'Cadastro aprovado: o estabelecimento pode vender e receber normalmente.'
                    : 'Seu cadastro ainda está em análise pela OrionPay.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
