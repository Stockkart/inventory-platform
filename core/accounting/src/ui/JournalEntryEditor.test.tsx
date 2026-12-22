import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { JournalEntryEditor } from './JournalEntryEditor';

describe('JournalEntryEditor', () => {
  it('exposes debit, credit and memo of each line by accessible name', () => {
    render(
      <JournalEntryEditor
        accounts={[]}
        txnDate="2026-12-01"
        onTxnDateChange={vi.fn()}
        narration=""
        onNarrationChange={vi.fn()}
        lines={[
          { accountCode: '', debit: '', credit: '', memo: '' },
          { accountCode: '', debit: '', credit: '', memo: '' },
        ]}
        onLinesChange={vi.fn()}
        submitLabel="Save"
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getAllByRole('spinbutton', { name: 'Debit' })).toHaveLength(2);
    expect(screen.getAllByRole('spinbutton', { name: 'Credit' })).toHaveLength(2);
    expect(screen.getAllByRole('textbox', { name: 'Memo' })).toHaveLength(2);
  });
});
