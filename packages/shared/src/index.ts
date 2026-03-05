// ─── Thread / Chat Types ──────────────────────────────────────────────
export interface Thread {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message?: string;
}

export interface Message {
  id: string;
  thread_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface ChatRequest {
  thread_id: string;
  message: string;
}

// ─── Solana / Token Types ─────────────────────────────────────────────
export interface SolanaToken {
  id: string;
  mint: string;
  name: string;
  symbol: string;
  description?: string;
  image_url?: string;
  website?: string;
  twitter?: string;
  telegram?: string;
  created_at: string;
  source: 'pump_fun' | 'raydium' | 'jupiter';
  metadata?: Record<string, unknown>;
}

export interface LiquidityPool {
  id: string;
  token_mint: string;
  dex: string;
  pool_address: string;
  base_mint: string;
  quote_mint: string;
  liquidity_usd: number;
  volume_24h: number;
  price_usd: number;
  price_change_24h: number;
  fdv: number;
  market_cap: number;
  created_at: string;
  updated_at: string;
}

export interface ScoreBreakdown {
  liquidity_score: number;
  volume_score: number;
  social_score: number;
  age_score: number;
  holder_score: number;
  momentum_score: number;
  total: number;
}

export type AlertType = 'new_launch' | 'liquidity_spike' | 'volume_spike' | 'high_score' | 'rug_risk';

export interface TokenAlert {
  id: string;
  token_mint: string;
  token?: SolanaToken;
  pool?: LiquidityPool;
  score: number;
  score_breakdown: ScoreBreakdown;
  alert_type: AlertType;
  ai_analysis: string;
  is_read: boolean;
  created_at: string;
}

export interface AnalysisResult {
  token_mint: string;
  score: number;
  score_breakdown: ScoreBreakdown;
  analysis: string;
  recommendation: 'strong_buy' | 'buy' | 'watch' | 'avoid' | 'rug_risk';
  flags: string[];
}

// ─── WebSocket Types ──────────────────────────────────────────────────
export type WSMessageType =
  | 'new_token' | 'token_update' | 'new_alert'
  | 'chat_chunk' | 'chat_done'
  | 'error' | 'ping' | 'pong'
  | 'connected' | 'disconnected'
  | 'subscribe' | 'unsubscribe';

export interface WSMessage<T = unknown> {
  type: WSMessageType;
  payload: T;
  timestamp: string;
  id?: string;
}

// ─── API Types ────────────────────────────────────────────────────────
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}
