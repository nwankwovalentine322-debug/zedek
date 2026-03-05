import { EventEmitter } from 'events';
import { PumpFunMonitor } from './pumpfun-monitor';
import { HeliusMonitor } from './helius-monitor';
import { dexScreenerClient } from './dexscreener-client';
import { scoreToken, determineAlertType } from './token-scorer';
import { tokensRepo, poolsRepo, alertsRepo } from '../db/repositories/tokens';
import { SolanaToken, LiquidityPool } from '@zedek/shared';

const SCORE_THRESHOLD = 30;
const POOL_WAIT_MS = 5000;

export class MonitorOrchestrator extends EventEmitter {
  private pumpFun = new PumpFunMonitor();
  private helius  = new HeliusMonitor();
  private processing = new Set<string>();

  constructor() {
    super();
    this.pumpFun.on('new_token', (t: Omit<SolanaToken, 'id' | 'created_at'>) => this.processNewToken(t));
    this.pumpFun.on('connected', () => this.emit('status', { source: 'pump_fun', status: 'connected' }));
    this.helius.on('potential_new_mint', (d: { signature: string }) => this.emit('helius_event', d));
  }

  start() { this.pumpFun.start(); this.helius.start(); console.log('🚀 Monitor orchestrator started'); }
  stop()  { this.pumpFun.stop();  this.helius.stop(); }

  private async processNewToken(raw: Omit<SolanaToken, 'id' | 'created_at'>) {
    if (this.processing.has(raw.mint)) return;
    this.processing.add(raw.mint);
    try {
      const token = await tokensRepo.upsert(raw);
      this.emit('new_token', token);
      console.log(`🪙 New: ${token.symbol} (${token.mint.slice(0,8)}...)`);

      await new Promise(r => setTimeout(r, POOL_WAIT_MS));

      const dexPair = await dexScreenerClient.getBestPool(token.mint);
      let pool: LiquidityPool | null = null;

      if (dexPair) {
        pool = await poolsRepo.upsert({
          token_mint:       token.mint,
          dex:              dexPair.dexId,
          pool_address:     dexPair.pairAddress,
          base_mint:        dexPair.baseToken.address,
          quote_mint:       dexPair.quoteToken.address,
          liquidity_usd:    dexPair.liquidity?.usd ?? 0,
          volume_24h:       dexPair.volume?.h24 ?? 0,
          price_usd:        parseFloat(dexPair.priceUsd ?? '0'),
          price_change_24h: dexPair.priceChange?.h24 ?? 0,
          fdv:              dexPair.fdv ?? 0,
          market_cap:       dexPair.marketCap ?? 0,
        });
        this.emit('token_update', { token, pool });
      }

      const breakdown = scoreToken({ token, pool });
      if (breakdown.total < SCORE_THRESHOLD) {
        console.log(`⬇️  ${token.symbol} scored ${breakdown.total} — below threshold`);
        return;
      }

      const alert = await alertsRepo.create({
        token_mint:      token.mint,
        score:           breakdown.total,
        score_breakdown: breakdown as unknown as Record<string, unknown>,
        alert_type:      determineAlertType(breakdown, pool, true),
        ai_analysis:     `${token.symbol} detected. Score: ${breakdown.total}/100. AI analysis pending...`,
      });
      this.emit('new_alert', { alert, token, pool });
      console.log(`🚨 Alert: ${token.symbol} score=${breakdown.total}`);
    } catch (err) {
      console.error(`Error processing ${raw.mint}:`, err);
    } finally {
      this.processing.delete(raw.mint);
    }
  }

  async analyzeToken(mint: string) {
    const token = await tokensRepo.findByMint(mint);
    if (!token) return { token: null, pool: null, score: 0 };
    const dexPair = await dexScreenerClient.getBestPool(mint);
    let pool: LiquidityPool | null = null;
    if (dexPair) {
      pool = await poolsRepo.upsert({
        token_mint: mint, dex: dexPair.dexId, pool_address: dexPair.pairAddress,
        base_mint: dexPair.baseToken.address, quote_mint: dexPair.quoteToken.address,
        liquidity_usd: dexPair.liquidity?.usd ?? 0, volume_24h: dexPair.volume?.h24 ?? 0,
        price_usd: parseFloat(dexPair.priceUsd ?? '0'), price_change_24h: dexPair.priceChange?.h24 ?? 0,
        fdv: dexPair.fdv ?? 0, market_cap: dexPair.marketCap ?? 0,
      });
    }
    const breakdown = scoreToken({ token, pool });
    return { token, pool, score: breakdown.total };
  }
}
