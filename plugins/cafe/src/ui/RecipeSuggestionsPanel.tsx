import {
  Alert,
  Box,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  EmptyState,
  Inline,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import { useNotify } from '@inventory-platform/session';
import {
  useAcceptRecipeSuggestionMutation,
  useIgnoreRecipeSuggestionMutation,
  useRecipeSuggestionsQuery,
} from '../queries/recipes';
import { recipeSlotLabel, unitLabel } from '../lib/recipeLabels';
import type { CafeRecipeSuggestion, CafeRecipeSuggestionLine } from '../types/recipes';

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function day(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

interface SuggestionLineRowProps {
  suggestion: CafeRecipeSuggestion;
  line: CafeRecipeSuggestionLine;
}

/** One recipe of the card. Accept and Ignore answer only this recipe; nothing changes on its own. */
function SuggestionLineRow({ suggestion, line }: SuggestionLineRowProps) {
  const { success: notifySuccess } = useNotify;
  const accept = useAcceptRecipeSuggestionMutation();
  const ignore = useIgnoreRecipeSuggestionMutation();
  const label = recipeSlotLabel(line);
  const unit = unitLabel(suggestion.baseUnit);
  const action = {
    countId: suggestion.closingCountId,
    target: line.target,
    productId: suggestion.productId,
  };
  const busy = accept.isPending || ignore.isPending;
  const failure = accept.error ?? ignore.error;

  function onAccept() {
    ignore.reset();
    accept.mutate(action, {
      onSuccess: (recipe) => {
        const saved = recipe.lines.find((l) => l.productId === suggestion.productId);
        notifySuccess(
          saved
            ? `${recipeSlotLabel(recipe)} now uses ${saved.name} ${saved.quantity} ${unitLabel(
                saved.baseUnit,
              )}`
            : `${recipeSlotLabel(recipe)} saved`,
        );
      },
    });
  }

  function onIgnore() {
    accept.reset();
    ignore.mutate(action, {
      onSuccess: () => notifySuccess(`${label} ignored until the next count`),
    });
  }

  return (
    <Box role="listitem" aria-label={label}>
      <Stack gap="xs">
        <Inline gap="sm" justify="between" flexWrap>
          <Stack gap="none">
            <Text>{label}</Text>
            <Text variant="caption">{`Now ${line.current} ${unit}, suggested ${line.suggested} ${unit}`}</Text>
          </Stack>
          <Inline gap="sm">
            <Button
              size="sm"
              aria-label={`Accept ${label}`}
              loading={accept.isPending}
              disabled={busy}
              onClick={onAccept}
            >
              Accept
            </Button>
            <Button
              size="sm"
              aria-label={`Ignore ${label}`}
              loading={ignore.isPending}
              disabled={busy}
              onClick={onIgnore}
            >
              Ignore
            </Button>
          </Inline>
        </Inline>
        {failure ? (
          <Alert variant="danger">{errorText(failure, 'Could not save. Try again.')}</Alert>
        ) : null}
      </Stack>
    </Box>
  );
}

/**
 * Recipe amount suggestions from the API, one card per ingredient. Every number shown is the
 * API's; the owner accepts or ignores each recipe on its own.
 */
export function RecipeSuggestionsPanel() {
  const list = useRecipeSuggestionsQuery();
  const suggestions = list.data?.suggestions ?? [];

  if (list.isLoading) return <CenteredLoader label="Comparing counts with recipes…" />;
  if (list.error && !list.data) {
    return (
      <Alert variant="danger">
        {errorText(list.error, 'Could not load the suggestions. Try again.')}
      </Alert>
    );
  }
  if (suggestions.length === 0) {
    return (
      <EmptyState
        title="No suggestions right now"
        description="A suggestion shows for an ingredient once it has two stock counts in the last 90 days, at least 20 plates of dishes using it were sold between them, and its real use is more than 15% off what the recipes asked for. None shows while a dish or extra sold in that time without a recipe (No ingredients to track counts as a recipe), or when one of its recipes changed after the dish was sold. Recipes you already accepted or ignored stay hidden until a newer count of the ingredient, and a time between counts that starts before the shop's first recipe is skipped."
      />
    );
  }

  return (
    <Stack gap="sm">
      {list.error ? (
        <Alert variant="warning">
          {errorText(list.error, 'Could not reload the suggestions. Try again.')}
        </Alert>
      ) : null}
      <Stack gap="sm" role="list" aria-label="Recipe suggestions">
        {suggestions.map((s) => {
          const unit = unitLabel(s.baseUnit);
          return (
            <Card key={`${s.productId}|${s.closingCountId}`} role="listitem" aria-label={s.name}>
              <CardBody>
                <Stack gap="sm">
                  <Stack gap="none">
                    <Text variant="title">{`${s.name}: recipe ${s.expected} ${unit}, real use ~${s.realUse} ${unit}`}</Text>
                    <Text variant="caption">{`Counts of ${day(s.from)} and ${day(s.to)} · ${
                      s.plates
                    } plates`}</Text>
                  </Stack>
                  {s.note ? <Text>{s.note}</Text> : null}
                  <Stack gap="sm" role="list" aria-label={`Recipes using ${s.name}`}>
                    {s.lines.map((line) => (
                      <SuggestionLineRow key={line.target} suggestion={s} line={line} />
                    ))}
                  </Stack>
                </Stack>
              </CardBody>
            </Card>
          );
        })}
      </Stack>
    </Stack>
  );
}
