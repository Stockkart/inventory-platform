import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  FormField,
  Inline,
  Input,
  PageHeader,
  Select,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import { useIngredientSuggestQuery } from '../queries/recipes';
import { useThrowAwayMutation } from '../queries/stock';
import { keyAfter, newKey } from '../lib/idempotencyAttempt';
import { outcomeOf } from '../queries/outcome';
import { isWholeNumber } from '../lib/stockLabels';
import { unitLabel } from '../lib/recipeLabels';
import type { CafeWaste, CafeWasteReason } from '../types/stock';

export function meta() {
  return [
    { title: 'Throw away - StockKart' },
    { name: 'description', content: 'Take spoiled or spilled ingredients off stock' },
  ];
}

const REASONS = [
  { value: '', label: 'Choose a reason' },
  { value: 'ROTTEN', label: 'Rotten' },
  { value: 'SPILLED', label: 'Spilled' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'OTHER', label: 'Other' },
] as const;

interface Ingredient {
  id: string;
  name: string;
  baseUnit: string;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Could not save. Try again.';
}

interface ThrownAwayNoticeProps {
  waste: CafeWaste;
}

/** Numbers are the API's: what was taken off and, if stock ran out, how much more was thrown. */
function ThrownAwayNotice({ waste }: ThrownAwayNoticeProps) {
  const unit = unitLabel(waste.baseUnit);
  return (
    <Alert variant={waste.shortfall > 0 ? 'warning' : 'success'}>
      {`${waste.productName}: ${waste.deducted} ${unit} taken off stock.`}
      {waste.shortfall > 0
        ? ` ${waste.shortfall} ${unit} more than the system stock was thrown away; count this ingredient soon.`
        : null}
    </Alert>
  );
}

/**
 * Any staff member. One entry per form: the requestId is made when the form opens, kept on every
 * retry (so a double tap or a lost response is stored once) and replaced only after a stored entry.
 */
export function CafeThrowAwayPage() {
  const [requestId, setRequestId] = useState(newKey);
  const [ingredient, setIngredient] = useState<Ingredient | null>(null);
  const [term, setTerm] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState<CafeWasteReason | ''>('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<CafeWaste | null>(null);
  const throwAway = useThrowAwayMutation();
  const suggestions = useIngredientSuggestQuery(ingredient ? '' : term);
  const unit = ingredient ? unitLabel(ingredient.baseUnit) : '';
  const quantityUnreadable = quantity.trim() !== '' && !isWholeNumber(quantity);

  const submit = async () => {
    if (!ingredient || !reason) return;
    setError(null);
    try {
      const waste = await throwAway.mutateAsync({
        requestId,
        productId: ingredient.id,
        quantity: Number(quantity.trim()),
        reason,
        note: note.trim(),
      });
      setSaved(waste);
      setRequestId(newKey());
      setIngredient(null);
      setTerm('');
      setQuantity('');
      setReason('');
      setNote('');
    } catch (err) {
      setSaved(null);
      setError(errorText(err));
      // Keep the key while the entry may have been stored; after a refusal (409 key reused with
      // other numbers included) the next tap is a fresh entry.
      setRequestId(keyAfter(outcomeOf(err), requestId) ?? newKey());
    }
  };

  return (
    <Stack gap="md">
      <PageHeader
        title="Throw away"
        description="Rotten, spilled or expired ingredients. It comes off stock, earliest expiry first."
      />
      {saved ? <ThrownAwayNotice waste={saved} /> : null}
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <Card>
        <CardBody>
          <Stack gap="md">
            {ingredient ? (
              <Inline gap="sm" align="center" flexWrap>
                <Text variant="title">{ingredient.name}</Text>
                <Button variant="outline" size="sm" onClick={() => setIngredient(null)}>
                  Change
                </Button>
              </Inline>
            ) : (
              <>
                <FormField label="Find ingredient" htmlFor="throw-away-find" required>
                  <Input
                    id="throw-away-find"
                    value={term}
                    placeholder="Type at least 2 letters"
                    onChange={(e) => setTerm(e.target.value)}
                  />
                </FormField>
                {suggestions.error ? (
                  <Alert variant="warning">{errorText(suggestions.error)}</Alert>
                ) : null}
                {suggestions.data && suggestions.data.length > 0 ? (
                  <Inline gap="sm" flexWrap>
                    {suggestions.data.map((s) => (
                      <Button
                        key={s.id}
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setIngredient({ id: s.id, name: s.name, baseUnit: s.baseUnit ?? '' })
                        }
                      >
                        {`Choose ${s.name} (${unitLabel(s.baseUnit)})`}
                      </Button>
                    ))}
                  </Inline>
                ) : null}
              </>
            )}
            <FormField
              label={unit ? `Quantity (${unit})` : 'Quantity'}
              htmlFor="throw-away-quantity"
              hint="A whole number of grams, millilitres or pieces."
              error={quantityUnreadable ? 'Enter a whole number' : undefined}
              required
            >
              <Input
                id="throw-away-quantity"
                inputMode="numeric"
                hasError={quantityUnreadable}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </FormField>
            <FormField label="Reason" htmlFor="throw-away-reason" required>
              <Select
                id="throw-away-reason"
                value={reason}
                options={REASONS}
                onChange={(e) => setReason(e.target.value as CafeWasteReason | '')}
              />
            </FormField>
            <FormField label="Note" htmlFor="throw-away-note">
              <Input id="throw-away-note" value={note} onChange={(e) => setNote(e.target.value)} />
            </FormField>
            <Inline justify="end">
              <Button
                loading={throwAway.isPending}
                disabled={!ingredient || !isWholeNumber(quantity) || !reason}
                onClick={() => void submit()}
              >
                Throw away
              </Button>
            </Inline>
          </Stack>
        </CardBody>
      </Card>
    </Stack>
  );
}
