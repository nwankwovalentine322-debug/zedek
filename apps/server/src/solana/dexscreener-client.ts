import axios from 'axios';

const BASE = 'https://api.dexscreener.com/latest/dex';

export interface DexPair {
  chainId: string;
  dexId: string;
  pairAddress: string;
  baseToken: { address: string; name: string; symbol: string };
  quoteToken: { address: string; name: string; symbol: string };
  priceUsd?: string;
  volume: { h24: number; h6: number; h1: number };
  priceChange: { h24: number; h6: number };
  liquidity?: { usd?: number };
  fdv?: number;
  marketCap?: number;
}

export const dexScreenerClient = {
  async getPairs(mint: string): Promise<DexPair[]> {
    try {
      const res = await axios.get<{ pairs: DexPair[] }>(`${BASE}/tokens/${mint}`, { timeout: 8000 });
      return (res.data?.pairs ?? []).filter(p => p.chainId === 'solana');
    } catch { return []; }
  },

  async getBestPool(mint: string): Promise<DexPair | null> {
    const pairs = await this.getPairs(mint);
    if (!pairs.length) return null;
    return pairs.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
  },
};
