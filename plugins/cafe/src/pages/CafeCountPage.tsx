import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  CenteredLoader,
  EmptyState,
  Inline,
  Input,
  PageHeader,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
} from '@inventory-platform/ui-kit';
import {
  useCountSheetQuery,
  useSaveStockCountMutation,
  useStockCountsQuery,
} from '../queries/stock';
import { keyAfter, newKey } from '../lib/idempotencyAttempt';
import { outcomeOf } from '../queries/outcome';
import { unitLabel } from '../lib/recipeLabels';
import { formatCountDate, isWholeNumber, lossLabel } from '../lib/stockLabels';
import { CafeStockReportPanel } from '../ui/CafeStockReportPanel';
import type { CafeStockCount } from '../types/stock';

export function meta() {
  return [
    { title: 'Stock count - StockKart' },
    { name: 'description', content: 'Count ingredients and record the gap as loss' },
  ];
}

/** What was typed, and the system stock shown when this ingredient was first counted. */
interface CountEntry {
  counted: string;
  systemAtEntry: number;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

interface CountResultProps {
  count: CafeStockCount;
}

/** The API's result: loss (negative = found extra) and what stock actually moved. */
function CountResult({ count }: CountResultProps) {
  return (
    <Card>
      <CardHeader>
        <Text as="h2" variant="title">
          Count saved
        </Text>
      </CardHeader>
      <CardBody>
        <Table cards aria-label="Count result">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Ingredient</TableHeaderCell>
              <TableHeaderCell>Counted</TableHeaderCell>
              <TableHeaderCell>Gap</TableHeaderCell>
              <TableHeaderCell>Stock change</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {count.lines.map((line) => {
              const unit = unitLabel(line.baseUnit);
              return (
                <TableRow key={line.productId}>
                  <TableCell label="Ingredient">{line.productName}</TableCell>
                  <TableCell label="Counted">{`${line.counted} ${unit}`}</TableCell>
                  <TableCell label="Gap">{lossLabel(line.loss, unit)}</TableCell>
                  <TableCell label="Stock change">
                    {`${line.applied > 0 ? '+' : ''}${line.applied} ${unit}`}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardBody>
    </Card>
  );
}

/**
 * Owner / manager only (the shell hides it from anyone else and the API refuses them). Only the
 * counted lines are sent, each with the system stock shown when it was counted; the API applies
 * the difference to current stock and returns the loss.
 */
export function CafeCountPage() {
  const sheet = useCountSheetQuery();
  const counts = useStockCountsQuery();
  const save = useSaveStockCountMutation();
  const [requestId, setRequestId] = useState(newKey);
  const [entries, setEntries] = useState<Record<string, CountEntry>>({});
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CafeStockCount | null>(null);
  const lines = sheet.data?.lines ?? [];
  const counted = lines.filter((l) => entries[l.productId]);
  // Text that is not a whole number stays on screen, flagged, and blocks the save.
  const unreadable = counted.some((l) => !isWholeNumber(entries[l.productId].counted));

  const enter = (productId: string, systemStock: number, value: string) =>
    setEntries((prev) => {
      const { [productId]: old, ...rest } = prev;
      if (value.trim() === '') return rest;
      return {
        ...rest,
        [productId]: { counted: value, systemAtEntry: old?.systemAtEntry ?? systemStock },
      };
    });

  const submit = async () => {
    setError(null);
    try {
      const saved = await save.mutateAsync({
        requestId,
        lines: counted.map((l) => ({
          productId: l.productId,
          systemAtEntry: entries[l.productId].systemAtEntry,
          counted: Number(entries[l.productId].counted.trim()),
        })),
      });
      setResult(saved);
      setEntries({});
      setRequestId(newKey());
    } catch (err) {
      setError(errorText(err));
      // Keep the key while the count may have been applied; after a refusal (409 key reused with
      // other numbers included) the next save is a fresh count. The typed lines stay either way.
      setRequestId(keyAfter(outcomeOf(err), requestId) ?? newKey());
    }
  };

  return (
    <Stack gap="md">
      <PageHeader
        title="Stock count"
        description="Weigh or count some or all ingredients. The gap from system stock is recorded as loss."
      />
      {result ? <CountResult count={result} /> : null}
      {error ? <Alert variant="danger">{error}</Alert> : null}

      {sheet.isLoading ? (
        <CenteredLoader label="Loading the count sheet…" />
      ) : sheet.error && !sheet.data ? (
        <Alert variant="danger">{errorText(sheet.error)}</Alert>
      ) : lines.length === 0 ? (
        <EmptyState
          title="Nothing to count yet"
          description="Ingredients appear here once a recipe uses them."
        />
      ) : (
        <Card>
          <CardBody>
            <Stack gap="md">
              {/* A failed reload never hides what is being typed; the next one retries. */}
              {sheet.error ? (
                <Alert variant="warning">
                  {`Stock may be out of date, trying again shortly. ${errorText(sheet.error)}`}
                </Alert>
              ) : null}
              <Text>
                Best done when the kitchen is quiet. Type each amount right after weighing.
              </Text>
              <Text variant="caption">
                Whole grams, millilitres or pieces. Leave a line empty to skip it.
              </Text>
              <Table cards aria-label="Count sheet">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Ingredient</TableHeaderCell>
                    <TableHeaderCell>System stock</TableHeaderCell>
                    <TableHeaderCell>Counted</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {lines.map((line) => {
                    const unit = unitLabel(line.baseUnit);
                    const entry = entries[line.productId];
                    const bad = entry ? !isWholeNumber(entry.counted) : false;
                    const errorId = `count-${line.productId}-error`;
                    // A counted line shows the system stock it is sent with, not a later reload.
                    const system = entry ? entry.systemAtEntry : line.systemStock;
                    return (
                      <TableRow key={line.productId}>
                        <TableCell label="Ingredient">{line.name}</TableCell>
                        <TableCell label="System stock">{`${system} ${unit}`}</TableCell>
                        <TableCell label="Counted">
                          <Input
                            aria-label={`Counted ${line.name} (${unit})`}
                            inputMode="numeric"
                            hasError={bad}
                            aria-invalid={bad || undefined}
                            aria-describedby={bad ? errorId : undefined}
                            value={entry?.counted ?? ''}
                            onChange={(e) =>
                              enter(line.productId, line.systemStock, e.target.value)
                            }
                          />
                          {bad ? (
                            <Text id={errorId} variant="caption" color="danger" role="alert">
                              Enter a whole number
                            </Text>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <Inline justify="end">
                <Button
                  loading={save.isPending}
                  disabled={counted.length === 0 || unreadable}
                  onClick={() => void submit()}
                >
                  Save count
                </Button>
              </Inline>
            </Stack>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader>
          <Text as="h2" variant="title">
            Past counts
          </Text>
        </CardHeader>
        <CardBody>
          {counts.error ? (
            <Alert variant="danger">{errorText(counts.error)}</Alert>
          ) : (counts.data ?? []).length === 0 ? (
            <Text variant="caption">No counts saved yet.</Text>
          ) : (
            <Stack gap="xs" role="list" aria-label="Past counts">
              {(counts.data ?? []).map((c) => (
                <Text key={c.id} role="listitem">
                  {`${formatCountDate(c.countedAt)} · ${c.lines.length} ingredients`}
                </Text>
              ))}
            </Stack>
          )}
        </CardBody>
      </Card>

      <CafeStockReportPanel counts={counts.data ?? []} />
    </Stack>
  );
}
