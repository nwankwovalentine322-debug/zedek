import { ScoreBreakdown, LiquidityPool, SolanaToken, AlertType } from '@zedek/shared';

export interface ScoringInput {
  token: Partial<SolanaToken> & { created_at?: string };
  pool: Partial<LiquidityPool> | null;
  holderCount?: number;
}

export function scoreToken(input: ScoringInput): ScoreBreakdown {
  const { token, pool } = input;

  // Liquidity (0-25)
  const liq = pool?.liquidity_usd ?? 0;
  const liquidity_score = liq >= 100000 ? 25 : liq >= 50000 ? 20 : liq >= 10000 ? 15 : liq >= 5000 ? 10 : liq >= 1000 ? 5 : 0;

  // Volume (0-20)
  const vol = pool?.volume_24h ?? 0;
  const volume_score = vol >= 500000 ? 20 : vol >= 100000 ? 16 : vol >= 50000 ? 12 : vol >= 10000 ? 8 : vol >= 1000 ? 4 : 0;

  // Social (0-20)
  let social_score = 0;
  if (token?.twitter) social_score += 8;
  if (token?.telegram) social_score += 6;
  if (token?.website) social_score += 4;
  if (token?.description && token.description.length > 50) social_score += 2;

  // Age (0-15) — newer = higher potential
  const ageMs = Date.now() - new Date(token?.created_at ?? Date.now()).getTime();
  const ageHrs = ageMs / 3600000;
  const age_score = ageHrs <= 1 ? 15 : ageHrs <= 6 ? 12 : ageHrs <= 24 ? 8 : ageHrs <= 72 ? 4 : 0;

  // Holders (0-10)
  const holders = input.holderCount ?? 0;
  const holder_score = holders >= 1000 ? 10 : holders >= 500 ? 8 : holders >= 100 ? 5 : holders >= 50 ? 3 : 0;

  // Momentum (0-10)
  const change = pool?.price_change_24h ?? 0;
  const momentum_score = change >= 200 ? 10 : change >= 100 ? 8 : change >= 50 ? 6 : change >= 20 ? 4 : change > 0 ? 2 : 0;

  const total = liquidity_score + volume_score + social_score + age_score + holder_score + momentum_score;
  return { liquidity_score, volume_score, social_score, age_score, holder_score, momentum_score, total };
}

export function determineAlertType(
  breakdown: ScoreBreakdown,
  pool: Partial<LiquidityPool> | null,
  isNew: boolean
): AlertType {
  if (breakdown.total >= 70) return 'high_score';
  if (breakdown.liquidity_score >= 20 && isNew) return 'liquidity_spike';
  if (breakdown.volume_score >= 16) return 'volume_spike';
  return 'new_launch';
}
