import { useState } from 'react';
import {
  Alert,
  Card,
  CardBody,
  CardHeader,
  CenteredLoader,
  FormField,
  Inline,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Text,
} from '@inventory-platform/ui-kit';
import { useStockReportQuery } from '../queries/stock';
import { unitLabel } from '../lib/recipeLabels';
import { formatCountDate, lossLabel } from '../lib/stockLabels';
import type { CafeStockCount } from '../types/stock';

interface CafeStockReportPanelProps {
  /** Newest first, as `GET /cafe/counts` returns them. */
  counts: CafeStockCount[];
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Could not load the report. Try again.';
}

/**
 * Per ingredient between two counts, read-only: received, recipe estimate used, thrown away and
 * loss, all as the API returns them. Starts on the two latest counts.
 */
export function CafeStockReportPanel({ counts }: CafeStockReportPanelProps) {
  const [chosenFrom, setChosenFrom] = useState('');
  const [chosenTo, setChosenTo] = useState('');
  const from = chosenFrom || counts[1]?.id || '';
  const to = chosenTo || counts[0]?.id || '';
  const report = useStockReportQuery(from, to);
  const options = counts.map((c) => ({ value: c.id, label: formatCountDate(c.countedAt) }));

  return (
    <Card>
      <CardHeader>
        <Text as="h2" variant="title">
          Between two counts
        </Text>
      </CardHeader>
      <CardBody>
        {counts.length < 2 ? (
          <Text variant="caption">Save two counts to compare them.</Text>
        ) : (
          <Stack gap="md">
            <Inline gap="md" flexWrap>
              <FormField label="From count" htmlFor="stock-report-from">
                <Select
                  id="stock-report-from"
                  value={from}
                  options={options}
                  onChange={(e) => setChosenFrom(e.target.value)}
                />
              </FormField>
              <FormField label="To count" htmlFor="stock-report-to">
                <Select
                  id="stock-report-to"
                  value={to}
                  options={options}
                  onChange={(e) => setChosenTo(e.target.value)}
                />
              </FormField>
            </Inline>
            {report.isLoading ? (
              <CenteredLoader label="Loading the report…" />
            ) : report.error ? (
              <Alert variant="danger">{errorText(report.error)}</Alert>
            ) : report.data && report.data.lines.length > 0 ? (
              <Table cards aria-label="Stock between two counts">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Ingredient</TableHeaderCell>
                    <TableHeaderCell>Received</TableHeaderCell>
                    <TableHeaderCell>Recipe estimate used</TableHeaderCell>
                    <TableHeaderCell>Thrown away</TableHeaderCell>
                    <TableHeaderCell>Loss</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {report.data.lines.map((line) => {
                    const unit = unitLabel(line.baseUnit);
                    return (
                      <TableRow key={line.productId}>
                        <TableCell label="Ingredient">{line.name}</TableCell>
                        <TableCell label="Received">{`${line.received} ${unit}`}</TableCell>
                        <TableCell label="Recipe estimate used">
                          {`${line.recipeEstimate} ${unit}`}
                        </TableCell>
                        <TableCell label="Thrown away">{`${line.thrownAway} ${unit}`}</TableCell>
                        <TableCell label="Loss">{lossLabel(line.loss, unit)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : report.data ? (
              <Text variant="caption">Nothing moved between these counts.</Text>
            ) : null}
          </Stack>
        )}
      </CardBody>
    </Card>
  );
}
