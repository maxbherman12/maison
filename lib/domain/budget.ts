import { formatMoneyWhole } from './money';

export interface BudgetStanding {
  /** How full the bar is, 0 to 1. */
  fill: number;
  over: boolean;
  label: string;
}

/**
 * How a project's spend compares with its budget. Spend is everything
 * committed: invoiced, paid or not, plus work waiting to be invoiced.
 * Null when the project has no budget.
 */
export function budgetStanding(
  budgetCents: number | null,
  committedCents: number
): BudgetStanding | null {
  if (!budgetCents) return null;
  const overCents = committedCents - budgetCents;
  if (overCents > 0) {
    return { fill: 1, over: true, label: `${formatMoneyWhole(overCents)} over budget` };
  }
  const share = committedCents / budgetCents;
  return {
    fill: share,
    over: false,
    label: `${Math.round(share * 100)}% of ${formatMoneyWhole(budgetCents)} budget`,
  };
}
