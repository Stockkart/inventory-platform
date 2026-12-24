import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useNotify } from '@inventory-platform/session';
import {
  Alert,
  Button,
  Checkbox,
  ConfirmDialog,
  FormField,
  Icon,
  IconButton,
  Inline,
  Input,
  Modal,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import {
  useDeleteCafeRecipeMutation,
  useIngredientSuggestQuery,
  useSaveCafeRecipeMutation,
} from '../queries/recipes';
import { recipeSlotLabel, unitLabel } from '../lib/recipeLabels';
import type { CafeRecipe } from '../types/recipes';

interface DraftLine {
  productId: string;
  name: string;
  baseUnit: string;
  /** As typed; the API refuses anything but a whole number above 0, with its own message. */
  quantity: string;
}

interface RecipeEditorProps {
  recipe: CafeRecipe;
  onClose: () => void;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

/**
 * Edit what one dish portion or extra option uses. Amounts are whole numbers in the ingredient's
 * base unit (g, ml or pcs); the API checks the units and amounts and its refusal is shown as is.
 */
export function RecipeEditor({ recipe, onClose }: RecipeEditorProps) {
  const { success: notifySuccess } = useNotify;
  const [noIngredients, setNoIngredients] = useState(recipe.noIngredients);
  const [lines, setLines] = useState<DraftLine[]>(() =>
    recipe.lines.map((l) => ({ ...l, quantity: String(l.quantity) })),
  );
  const [term, setTerm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const save = useSaveCafeRecipeMutation();
  const remove = useDeleteCafeRecipeMutation();
  const suggestions = useIngredientSuggestQuery(noIngredients ? '' : term);
  const label = recipeSlotLabel(recipe);

  const offered = (suggestions.data ?? []).filter((s) => !lines.some((l) => l.productId === s.id));

  const submit = async () => {
    setError(null);
    try {
      await save.mutateAsync({
        target: recipe.target,
        noIngredients,
        lines: noIngredients
          ? []
          : lines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity) })),
      });
      notifySuccess('Recipe saved');
      onClose();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const deleteRecipe = async () => {
    setConfirmingDelete(false);
    setError(null);
    try {
      await remove.mutateAsync(recipe.target);
      notifySuccess('Recipe deleted');
      onClose();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <>
      <Modal open onClose={onClose} size="md">
        <Modal.Header title={`Recipe: ${label}`} />
        <Modal.Body>
          <Stack gap="md">
            {error ? <Alert variant="danger">{error}</Alert> : null}
            <Checkbox
              id="recipe-no-ingredients"
              label="No ingredients to track"
              checked={noIngredients}
              onChange={(e) => setNoIngredients(e.target.checked)}
            />
            {noIngredients ? (
              <Text variant="caption">
                Nothing is taken off stock when this is sold, and it no longer shows as missing.
              </Text>
            ) : (
              <>
                <Text variant="caption">
                  Amounts are for one plate, in whole grams, millilitres or pieces.
                </Text>
                {lines.map((line, index) => {
                  const unit = unitLabel(line.baseUnit);
                  return (
                    <Inline key={line.productId} gap="sm" align="end">
                      <FormField
                        label={`Amount of ${line.name} (${unit})`}
                        htmlFor={`recipe-line-${index}`}
                        required
                      >
                        <Input
                          id={`recipe-line-${index}`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          value={line.quantity}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l, i) =>
                                i === index ? { ...l, quantity: e.target.value } : l,
                              ),
                            )
                          }
                        />
                      </FormField>
                      <IconButton
                        label={`Remove ${line.name}`}
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
                      >
                        <Icon icon={Trash2} size="sm" aria-hidden />
                      </IconButton>
                    </Inline>
                  );
                })}
                <FormField label="Find ingredient" htmlFor="recipe-find-ingredient">
                  <Input
                    id="recipe-find-ingredient"
                    value={term}
                    placeholder="Type at least 2 letters"
                    onChange={(e) => setTerm(e.target.value)}
                  />
                </FormField>
                {suggestions.error ? (
                  <Alert variant="warning">{errorText(suggestions.error)}</Alert>
                ) : null}
                {offered.length > 0 ? (
                  <Inline gap="sm" flexWrap>
                    {offered.map((s) => (
                      <Button
                        key={s.id}
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setLines((prev) => [
                            ...prev,
                            {
                              productId: s.id,
                              name: s.name,
                              baseUnit: s.baseUnit ?? '',
                              quantity: '',
                            },
                          ]);
                          setTerm('');
                        }}
                      >
                        {`Add ${s.name} (${unitLabel(s.baseUnit)})`}
                      </Button>
                    ))}
                  </Inline>
                ) : null}
              </>
            )}
          </Stack>
        </Modal.Body>
        <Modal.Footer>
          {recipe.status !== 'MISSING' ? (
            <Button
              variant="outline"
              loading={remove.isPending}
              onClick={() => setConfirmingDelete(true)}
            >
              Delete recipe
            </Button>
          ) : null}
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={save.isPending} onClick={() => void submit()}>
            Save recipe
          </Button>
        </Modal.Footer>
      </Modal>
      <ConfirmDialog
        open={confirmingDelete}
        title="Delete recipe?"
        message={`Delete the recipe for ${label}? Its sales stop taking ingredients off stock.`}
        confirmLabel="Delete"
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => void deleteRecipe()}
      />
    </>
  );
}
