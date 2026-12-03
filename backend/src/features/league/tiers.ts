/**
 * Legacy lifetime-XP thresholds used only for adoption of existing learners.
 * Ongoing membership and promotion are persisted by the weekly League service.
 */
export type Tier = { key: string; name: string; minXp: number };

export const TIERS: readonly Tier[] = [
  { key: "seedling", name: "Seedling", minXp: 0 },
  { key: "sprout", name: "Sprout", minXp: 15 },
  { key: "bloom", name: "Bloom", minXp: 30 },
  { key: "grove", name: "Grove", minXp: 45 },
  { key: "forest", name: "Forest", minXp: 52 },
];

export function tierFor(totalXp: number): { tier: Tier; nextTier: Tier | null } {
  let index = 0;
  for (const [position, tier] of TIERS.entries()) {
    if (totalXp >= tier.minXp) index = position;
  }
  return { tier: TIERS[index] as Tier, nextTier: TIERS[index + 1] ?? null };
}
