/**
 * Format an estimated cost.
 * @param usd - US dollars.
 * @returns the amount to the cent; a smaller one reads as less than a cent.
 */
export function formatCost(usd: number): string {
  return usd > 0 && usd < 0.01 ? '<$0.01' : `$${usd.toFixed(2)}`
}
