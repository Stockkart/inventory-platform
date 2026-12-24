import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CenteredLoader,
  EmptyState,
  Inline,
  PageHeader,
  Stack,
  Switch,
  Text,
} from '@inventory-platform/ui-kit';
import { useCafeRecipesQuery } from '../queries/recipes';
import { RecipeEditor } from '../ui/RecipeEditor';
import { recipeSlotLabel, unitLabel } from '../lib/recipeLabels';
import type { CafeRecipe } from '../types/recipes';

export function meta() {
  return [
    { title: 'Recipes - StockKart' },
    { name: 'description', content: 'What each dish and extra takes off ingredient stock' },
  ];
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Could not load the recipes. Try again.';
}

interface StatusBadgeProps {
  recipe: CafeRecipe;
}

function StatusBadge({ recipe }: StatusBadgeProps) {
  if (recipe.status === 'MISSING') return <Badge variant="warning">Missing recipe</Badge>;
  if (recipe.status === 'NO_INGREDIENTS') return <Badge>No ingredients to track</Badge>;
  return <Badge variant="success">Recipe set</Badge>;
}

/**
 * Owner / manager only (the shell hides the page from anyone else and the API refuses them).
 * Each dish portion and extra option says which ingredients one plate takes off stock.
 */
export function CafeRecipesPage() {
  const [missingOnly, setMissingOnly] = useState(false);
  const [editing, setEditing] = useState<CafeRecipe | null>(null);
  const list = useCafeRecipesQuery(missingOnly);
  const entries = list.data?.entries ?? [];

  return (
    <Stack gap="md">
      <PageHeader
        title="Recipes"
        description="What one plate of each dish and extra uses. Selling it takes that off ingredient stock."
      />
      <Inline gap="sm" flexWrap>
        <Switch
          id="recipes-missing-only"
          label="Missing recipe only"
          checked={missingOnly}
          onChange={(e) => setMissingOnly(e.target.checked)}
        />
        {list.data ? (
          <Badge variant={list.data.missingCount > 0 ? 'warning' : 'success'}>
            {`${list.data.missingCount} missing`}
          </Badge>
        ) : null}
      </Inline>

      {list.isLoading ? (
        <CenteredLoader label="Loading recipes…" />
      ) : list.error ? (
        <Alert variant="danger">{errorText(list.error)}</Alert>
      ) : entries.length === 0 ? (
        <EmptyState
          title={missingOnly ? 'Nothing missing' : 'No dishes yet'}
          description={
            missingOnly
              ? 'Every dish and extra has a recipe.'
              : 'Add dishes on the Menu page, then give each one a recipe here.'
          }
        />
      ) : (
        <Stack gap="sm" role="list" aria-label="Recipes">
          {entries.map((recipe) => {
            const label = recipeSlotLabel(recipe);
            return (
              <Card key={recipe.target} role="listitem" aria-label={label}>
                <CardBody>
                  <Inline gap="sm" justify="between" flexWrap>
                    <Stack gap="none">
                      <Text variant="title">{label}</Text>
                      {recipe.lines.length > 0 ? (
                        <Text variant="caption">
                          {recipe.lines
                            .map((l) => `${l.name} ${l.quantity} ${unitLabel(l.baseUnit)}`)
                            .join(', ')}
                        </Text>
                      ) : null}
                    </Stack>
                    <Inline gap="sm">
                      <StatusBadge recipe={recipe} />
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Edit ${label}`}
                        onClick={() => setEditing(recipe)}
                      >
                        Edit
                      </Button>
                    </Inline>
                  </Inline>
                </CardBody>
              </Card>
            );
          })}
        </Stack>
      )}

      {editing ? <RecipeEditor recipe={editing} onClose={() => setEditing(null)} /> : null}
    </Stack>
  );
}
