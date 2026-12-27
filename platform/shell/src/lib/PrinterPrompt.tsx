import { useEffect, useState } from 'react';
import { getDevice, type PrinterChoice } from '@inventory-platform/device';
import { PRINT_TYPE_LABELS, usePrintPromptStore } from '@inventory-platform/session';
import { Button, Modal, Select, Stack, Text } from '@inventory-platform/ui-kit';

const REASONS = {
  'not-chosen': 'Asked once on this computer. Change it later in Profile, Printers.',
  missing: 'The saved printer is not found. Pick the one to use now.',
  virtual: 'The Windows default printer only saves files. Pick a paper printer.',
} as const;

/** "Which printer for bills?", shown the first time each kind of document is printed. */
export function PrinterPrompt() {
  const question = usePrintPromptStore((s) => s.question);
  const answer = usePrintPromptStore((s) => s.answer);
  const [printers, setPrinters] = useState<PrinterChoice[]>([]);
  const [name, setName] = useState('');

  useEffect(() => {
    if (!question) return;
    setName('');
    setPrinters([]);
    void getDevice()
      .printing?.printers()
      .then((list) => {
        setPrinters(list);
        // Nothing is preselected for labels: the default printer is usually the bill printer.
        const fallback = list.find((p) => p.isDefault && !p.isVirtual);
        if (question.type !== 'label' && fallback) setName(fallback.name);
      });
  }, [question]);

  if (!question) return null;
  const heading = `Which printer for ${PRINT_TYPE_LABELS[question.type].toLowerCase()}?`;

  return (
    <Modal open onClose={() => answer(null)}>
      <Modal.Header title={heading} onClose={() => answer(null)} />
      <Modal.Body>
        <Stack gap="sm">
          <Text color="secondary">{REASONS[question.reason]}</Text>
          <Select
            aria-label="Printer"
            value={name}
            onChange={(e) => setName(e.target.value)}
            options={[
              { value: '', label: 'Choose a printer', disabled: true },
              ...printers.map((p) => ({ value: p.name, label: p.name })),
            ]}
          />
        </Stack>
      </Modal.Body>
      <Modal.Footer>
        <Button type="button" variant="outline" onClick={() => answer(null)}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="solid"
          disabled={!name}
          onClick={() => answer({ kind: 'named', name })}
        >
          Print
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
