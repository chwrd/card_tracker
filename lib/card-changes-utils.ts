import type { CardChangeCategory, CardChangeImpact } from './types';

export const CARD_CHANGE_CATEGORY_OPTIONS: { value: string; label: string }[] = [
  { value: 'all', label: 'All Categories' },
  { value: 'refresh', label: 'Card Overhaul / Refresh' },
  { value: 'annual_fee', label: 'Annual Fee' },
  { value: 'new_benefit', label: 'New Benefits & Credits' },
  { value: 'removed_benefit', label: 'Removed Benefits & Cuts' },
  { value: 'transfer_partner', label: 'Transfer Partners' },
  { value: 'transfer_ratio', label: 'Transfer Ratio Shifts' },
  { value: 'points_devaluation', label: 'Points Devaluations' },
  { value: 'earn_rate', label: 'Earn Multiplier' },
  { value: 'policy', label: 'Policy Updates' },
];

export function getCategoryLabel(category: CardChangeCategory): string {
  switch (category) {
    case 'annual_fee':
      return 'Annual Fee';
    case 'new_benefit':
      return 'New Benefit';
    case 'removed_benefit':
      return 'Removed Benefit';
    case 'transfer_partner':
      return 'Transfer Partner';
    case 'transfer_ratio':
      return 'Ratio Change';
    case 'points_devaluation':
      return 'Points Devaluation';
    case 'earn_rate':
      return 'Earn Multiplier';
    case 'policy':
      return 'Policy Update';
    case 'refresh':
      return 'Card Overhaul';
    default:
      return category;
  }
}

export function getImpactBadgeInfo(impact: CardChangeImpact): {
  label: string;
  variant: 'success' | 'destructive' | 'warning' | 'secondary' | 'outline';
} {
  switch (impact) {
    case 'positive':
      return { label: 'Added Perk', variant: 'success' };
    case 'negative':
      return { label: 'Devaluation', variant: 'destructive' };
    case 'mixed':
      return { label: 'Fee & Perk Overhaul', variant: 'warning' };
    case 'neutral':
      return { label: 'Policy Update', variant: 'secondary' };
  }
}
