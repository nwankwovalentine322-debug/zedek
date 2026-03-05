'use client';
import { useEffect, useRef } from 'react';
import { wsManager } from '../lib/ws';
import { useTokenStore } from '../store/useTokenStore';
import type { SolanaToken, TokenAlert } from '@zedek/shared';

export function useWebSocket() {
  const initialized = useRef(false);
  const addToken    = useTokenStore(s => s.addToken);
  const addAlert    = useTokenStore(s => s.addAlert);

  useEffect(() => {
    if (initialized.current || !wsManager) return;
    initialized.current = true;
    wsManager.connect();

    const offToken = wsManager.on<{ token: SolanaToken }>('new_token', ({ token }) => addToken(token));
    const offAlert = wsManager.on<{ alert: TokenAlert }>('new_alert', ({ alert }) => {
      addAlert(alert);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const sym = (alert as unknown as { token?: { symbol: string } }).token?.symbol ?? 'Token';
        new Notification(`🚨 ${sym} Alert`, {
          body: `Score: ${alert.score}/100 — ${alert.alert_type.replace(/_/g, ' ')}`,
          icon: '/favicon.ico',
        });
      }
    });

    return () => { offToken(); offAlert(); };
  }, [addToken, addAlert]);

  return { isConnected: wsManager?.isConnected ?? false };
}
