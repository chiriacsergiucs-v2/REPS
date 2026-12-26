// The range names of the long-term trends (F-125), once for the web and the Expo app (ADR-041).
import type { TrendRange } from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import { tTrends } from '@reps/i18n/trends';

const RANGE_KEY = {
  7: 'charts.range.7',
  30: 'charts.range.30',
  90: 'charts.range.90',
} as const satisfies Record<Exclude<TrendRange, 365>, MessageKey>;

export const trendRangeText = (days: TrendRange): string =>
  days === 365 ? tTrends('food.trends.year') : t(RANGE_KEY[days]);
