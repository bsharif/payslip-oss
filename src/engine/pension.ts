import type { TaxYearConfig } from "./types.js";

export interface PensionInput {
  /** Pensionable pay (usually basic pay, excluding some enhancements). */
  readonly pensionablePay: number;
  /** Scheme key in the config; defaults to the NHS scheme. */
  readonly scheme?: string;
  readonly config: TaxYearConfig;
}

export interface PensionResult {
  readonly rate: number;
  readonly contribution: number;
  readonly tierIndex: number;
}

/**
 * Employee pension contribution, banded on pensionable pay.
 * The first tier whose ceiling is null or >= pay wins; otherwise the last tier.
 */
export function calculatePensionContribution(input: PensionInput): PensionResult {
  const { pensionablePay, scheme = "nhs", config } = input;
  const tiers = config.pensionTiers[scheme] ?? [];

  if (tiers.length === 0) {
    return { rate: 0, contribution: 0, tierIndex: -1 };
  }

  for (let i = 0; i < tiers.length; i += 1) {
    const tier = tiers[i];
    if (!tier) continue;
    if (tier.upTo === null || pensionablePay <= tier.upTo) {
      return { rate: tier.rate, contribution: pensionablePay * tier.rate, tierIndex: i };
    }
  }

  const last = tiers.length - 1;
  const lastTier = tiers[last];
  if (!lastTier) return { rate: 0, contribution: 0, tierIndex: -1 };

  return {
    rate: lastTier.rate,
    contribution: pensionablePay * lastTier.rate,
    tierIndex: last,
  };
}
