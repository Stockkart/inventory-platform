/** Product list on the entry screen: cards show the accordion (list); the saved choice is never written. */
export function productEntryView(entry: 'grid' | 'cards', saved: 'list' | 'grid'): 'list' | 'grid' {
  return entry === 'cards' ? 'list' : saved;
}
