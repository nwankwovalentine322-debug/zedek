import { ollamaClient } from './ollama-client';
import { SolanaToken, LiquidityPool, AnalysisResult } from '@zedek/shared';
import { scoreToken } from '../solana/token-scorer';
import { alertsRepo } from '../db/repositories/tokens';

export async function analyzeTokenWithAI(token: SolanaToken, pool: LiquidityPool | null): Promise<AnalysisResult> {
  const breakdown = scoreToken({ token, pool });

  const prompt = `Analyze this Solana token for trading potential and risk:

Token: ${token.name} (${token.symbol}) — Mint: ${token.mint}
Source: ${token.source} | Created: ${token.created_at}
Social: Twitter=${token.twitter||'None'} Telegram=${token.telegram||'None'} Website=${token.website||'None'}
Description: ${token.description || 'None'}

Pool: ${pool ? `DEX:${pool.dex} Liquidity:$${pool.liquidity_usd.toLocaleString()} Volume24h:$${pool.volume_24h.toLocaleString()} Price:$${pool.price_usd} Change24h:${pool.price_change_24h}% MCap:$${pool.market_cap.toLocaleString()}` : 'No pool yet'}

Score: ${breakdown.total}/100 (liq:${breakdown.liquidity_score} vol:${breakdown.volume_score} social:${breakdown.social_score} age:${breakdown.age_score} holders:${breakdown.holder_score} momentum:${breakdown.momentum_score})

Provide 3-4 sentence analysis covering: key signals, risk factors (rug/honeypot/liquidity risk), final call.
End with exactly: "Recommendation: STRONG_BUY" or "Recommendation: BUY" or "Recommendation: WATCH" or "Recommendation: AVOID" or "Recommendation: RUG_RISK"`;

  let analysis = '';
  let recommendation: AnalysisResult['recommendation'] = 'watch';

  try {
    analysis = await ollamaClient.chat([
      { role: 'system', content: 'You are a concise Solana DeFi analyst. Be direct, data-driven. Always flag rug risks.' },
      { role: 'user', content: prompt },
    ], 0.3);

    const m = analysis.match(/Recommendation:\s*(STRONG_BUY|BUY|WATCH|AVOID|RUG_RISK)/i);
    if (m) {
      const r = m[1].toUpperCase();
      if (r === 'STRONG_BUY') recommendation = 'strong_buy';
      else if (r === 'BUY') recommendation = 'buy';
      else if (r === 'AVOID') recommendation = 'avoid';
      else if (r === 'RUG_RISK') recommendation = 'rug_risk';
      else recommendation = 'watch';
    }
  } catch (err) {
    console.error('AI analysis error:', (err as Error).message);
    analysis = `${token.symbol} scored ${breakdown.total}/100. AI analysis unavailable (Ollama offline?).`;
  }

  const flags: string[] = [];
  if (!token.twitter && !token.telegram) flags.push('NO_SOCIAL');
  if (!pool) flags.push('NO_POOL_YET');
  if (pool && pool.liquidity_usd < 5000) flags.push('LOW_LIQUIDITY');
  if (pool && pool.price_change_24h > 500) flags.push('EXTREME_PUMP');
  if (recommendation === 'rug_risk') flags.push('RUG_RISK');

  return { token_mint: token.mint, score: breakdown.total, score_breakdown: breakdown, analysis, recommendation, flags };
}

export async function updateAlertAnalysis(alertId: string, token: SolanaToken, pool: LiquidityPool | null): Promise<void> {
  try {
    const result = await analyzeTokenWithAI(token, pool);
    await alertsRepo.updateAnalysis(alertId, result.analysis);
  } catch (err) {
    console.error('Failed to update alert analysis:', err);
  }
}
