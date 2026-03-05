import { create } from 'zustand';
import type { SolanaToken, TokenAlert } from '@zedek/shared';
import { tokenApi } from '../lib/api';

interface TokenState {
  tokens: SolanaToken[];
  alerts: TokenAlert[];
  unreadCount: number;
  isLoadingTokens: boolean;
  isLoadingAlerts: boolean;
  hasMoreTokens: boolean;
  loadTokens: (reset?: boolean) => Promise<void>;
  loadAlerts: (reset?: boolean) => Promise<void>;
  addToken: (token: SolanaToken) => void;
  addAlert: (alert: TokenAlert) => void;
  markAlertRead: (id: string) => Promise<void>;
}

export const useTokenStore = create<TokenState>()((set, get) => ({
  tokens: [], alerts: [], unreadCount: 0,
  isLoadingTokens: false, isLoadingAlerts: false, hasMoreTokens: true,

  loadTokens: async (reset = false) => {
    const offset = reset ? 0 : get().tokens.length;
    set({ isLoadingTokens: true });
    try {
      const res = await tokenApi.list(20, offset);
      set(s => ({ tokens: reset ? res.data : [...s.tokens, ...res.data], hasMoreTokens: res.meta.has_more, isLoadingTokens: false }));
    } catch { set({ isLoadingTokens: false }); }
  },

  loadAlerts: async (reset = false) => {
    const offset = reset ? 0 : get().alerts.length;
    set({ isLoadingAlerts: true });
    try {
      const res = await tokenApi.getAlerts(20, offset);
      set(s => ({ alerts: reset ? res.data : [...s.alerts, ...res.data], unreadCount: res.meta.unread_count, isLoadingAlerts: false }));
    } catch { set({ isLoadingAlerts: false }); }
  },

  addToken: (token) => set(s => ({ tokens: [token, ...s.tokens.filter(t => t.mint !== token.mint)] })),

  addAlert: (alert) => set(s => ({
    alerts: [alert, ...s.alerts.filter(a => a.id !== alert.id)],
    unreadCount: s.unreadCount + 1,
  })),

  markAlertRead: async (id) => {
    await tokenApi.markRead(id);
    set(s => ({
      alerts: s.alerts.map(a => a.id === id ? { ...a, is_read: true } : a),
      unreadCount: Math.max(0, s.unreadCount - 1),
    }));
  },
}));
