'use client';

import { useSyncExternalStore } from 'react';
import { AuthService } from '@/services/auth-service';

const noopSubscribe = () => () => {};

/**
 * Id do lojista logado, guardado no localStorage pelo login. Devolve '' no servidor e durante a hidratação, e o id
 * de verdade logo depois: ler o storage direto no render fazia o HTML do servidor e o primeiro render do navegador
 * divergirem (erro de hidratação).
 */
export function useMerchantId(): string {
  return useSyncExternalStore(noopSubscribe, () => AuthService.getMerchantId() ?? '', () => '');
}
