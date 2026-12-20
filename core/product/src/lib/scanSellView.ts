/** Cart view on the sell screen: cards always show the list view; the saved choice is never written. */
export function scanSellEntryView(
  entry: 'grid' | 'cards',
  saved: 'list' | 'grid',
): 'list' | 'grid' {
  return entry === 'cards' ? 'list' : saved;
}
