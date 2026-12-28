import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, SearchInput, Text, chartChrome } from '@inventory-platform/ui-kit';
import { customersApi } from '@inventory-platform/user/customers';

export interface PickedCustomer {
  customerId: string;
  /** Unknown when the customer came from a link. */
  name?: string;
}

interface CustomerPickerProps {
  selected: PickedCustomer | null;
  /** Name to show for the picked customer. */
  selectedName: string;
  onSelect: (customer: PickedCustomer | null) => void;
}

const MIN_CHARS = 2;
const DEBOUNCE_MS = 300;
const MAX_RESULTS = 8;

/** Customer search for the Customer Analytics filter: waits for a pause in typing. */
export function CustomerPicker({ selected, selectedName, onSelect }: CustomerPickerProps) {
  const [text, setText] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setDebounced(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [text]);

  const { data: customers, isError } = useQuery({
    queryKey: ['analytics', 'customer-search', debounced],
    queryFn: () => customersApi.search(debounced, MAX_RESULTS),
    enabled: debounced.length >= MIN_CHARS && !selected,
    staleTime: 60_000,
  });

  if (selected) {
    return (
      <Box className={chartChrome.pickerChosen}>
        <Text weight="semibold" className={chartChrome.pickerChosenName} title={selectedName}>
          {selectedName}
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

  const searched = debounced.length >= MIN_CHARS;

  return (
    <Box className={chartChrome.pickerWrap}>
      <SearchInput
        value={text}
        onChange={setText}
        placeholder="Search a customer by name or phone (all if empty)"
      />
      {searched && customers && customers.length > 0 ? (
        <Box className={chartChrome.pickerList} role="listbox" aria-label="Customer search results">
          {customers.map((c) => (
            <Button
              key={c.customerId}
              variant="ghost"
              className={chartChrome.pickerOption}
              role="option"
              aria-selected={false}
              onClick={() => {
                onSelect({ customerId: c.customerId, name: c.name });
                setText('');
              }}
            >
              {[c.name, c.phone].filter(Boolean).join(' · ')}
            </Button>
          ))}
        </Box>
      ) : null}
      {searched && customers?.length === 0 ? (
        <Text variant="caption" color="secondary">
          No customer found
        </Text>
      ) : null}
      {searched && isError ? (
        <Text variant="caption" color="secondary">
          Customers could not be searched
        </Text>
      ) : null}
    </Box>
  );
}
