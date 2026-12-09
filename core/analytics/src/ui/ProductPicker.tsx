import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, SearchInput, Text, chartChrome } from '@inventory-platform/ui-kit';
import { productApi } from '@inventory-platform/product/api';
import type { ProductSuggestion } from '@inventory-platform/product/types';

interface ProductPickerProps {
  selected: ProductSuggestion | null;
  onSelect: (product: ProductSuggestion | null) => void;
}

const MIN_CHARS = 2;
const DEBOUNCE_MS = 300;

/** Product search for the Product Analytics filter: waits for a pause in typing, reuses the catalog typeahead. */
export function ProductPicker({ selected, onSelect }: ProductPickerProps) {
  const [text, setText] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setDebounced(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [text]);

  const { data: suggestions = [] } = useQuery({
    queryKey: ['analytics', 'product-suggest', debounced],
    queryFn: () => productApi.suggest(debounced),
    enabled: debounced.length >= MIN_CHARS && !selected,
    staleTime: 60_000,
  });

  if (selected) {
    return (
      <Box className={chartChrome.pickerChosen}>
        <Text weight="semibold" className={chartChrome.pickerChosenName} title={selected.name}>
          {selected.name}
        </Text>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            onSelect(null);
            setText('');
          }}
        >
          Clear
        </Button>
      </Box>
    );
  }

  return (
    <Box className={chartChrome.pickerWrap}>
      <SearchInput
        value={text}
        onChange={setText}
        placeholder="Search a product (all products if empty)"
      />
      {suggestions.length > 0 ? (
        <Box className={chartChrome.pickerList} role="listbox" aria-label="Product search results">
          {suggestions.slice(0, 8).map((s) => (
            <Button
              key={s.id}
              variant="ghost"
              className={chartChrome.pickerOption}
              role="option"
              aria-selected={false}
              onClick={() => {
                onSelect(s);
                setText('');
              }}
            >
              {[s.name, s.companyName].filter(Boolean).join(' · ')}
            </Button>
          ))}
        </Box>
      ) : null}
    </Box>
  );
}
