import type { CSSProperties } from 'react';

export type BalanceTone = 'collect' | 'pay' | 'advance_customer' | 'advance_vendor' | 'settled';

export const accountBalToneStyle: Record<BalanceTone, CSSProperties> = {
  collect: { color: 'var(--sk-color-success-text)' },
  pay: { color: 'var(--sk-color-warning-text)' },
  advance_customer: { color: 'var(--sk-color-info-text)' },
  advance_vendor: { color: 'var(--sk-color-link)' },
  settled: { color: 'var(--sk-color-text-secondary)' },
};

export const accountBalHeadlineStyle: Record<BalanceTone, CSSProperties> = {
  collect: { color: 'var(--sk-color-success-text)' },
  pay: { color: 'var(--sk-color-warning-text)' },
  advance_customer: { color: 'var(--sk-color-info-text)' },
  advance_vendor: { color: 'var(--sk-color-link)' },
  settled: { color: 'var(--sk-color-text-secondary)', fontWeight: 600 },
};

export const contextBalBlockStyle: Record<BalanceTone, CSSProperties> = {
  collect: {
    borderColor: 'color-mix(in srgb, var(--sk-color-success) 35%, var(--sk-color-border-default))',
    background: 'color-mix(in srgb, var(--sk-color-success) 9%, var(--sk-color-bg-elevated))',
  },
  pay: {
    borderColor: 'color-mix(in srgb, var(--sk-color-warning) 40%, var(--sk-color-border-default))',
    background: 'color-mix(in srgb, var(--sk-color-warning) 10%, var(--sk-color-bg-elevated))',
  },
  advance_customer: {
    borderColor:
      'color-mix(in srgb, var(--sk-color-highlight-alt) 35%, var(--sk-color-border-default))',
    background: 'color-mix(in srgb, var(--sk-color-highlight-alt) 8%, var(--sk-color-bg-elevated))',
  },
  advance_vendor: {
    borderColor: 'color-mix(in srgb, var(--sk-color-link) 40%, var(--sk-color-border-default))',
    background: 'color-mix(in srgb, var(--sk-color-link) 10%, var(--sk-color-bg-elevated))',
  },
  settled: { borderStyle: 'dashed', opacity: 0.95 },
};

export const contextBalLabelStyle: Record<BalanceTone, CSSProperties> = {
  collect: { color: 'var(--sk-color-success-text)' },
  pay: { color: 'var(--sk-color-warning-text)' },
  advance_customer: { color: 'var(--sk-color-info-text)' },
  advance_vendor: { color: 'var(--sk-color-link)' },
  settled: { color: 'var(--sk-color-text-secondary)', fontWeight: 600 },
};

export const actionTabStyle = (active: boolean): CSSProperties => ({
  flex: 1,
  border: 'none',
  borderRadius: 8,
  background: active ? 'var(--sk-color-bg-elevated)' : 'transparent',
  color: active ? 'var(--sk-color-text-primary)' : 'var(--sk-color-text-secondary)',
  boxShadow: active ? 'var(--sk-shadow-sm)' : undefined,
  fontWeight: 600,
  fontSize: '0.78rem',
  padding: '0.45rem 0.4rem',
  cursor: 'pointer',
});

export const timelineReturnStyle: CSSProperties = {
  borderColor: 'color-mix(in srgb, var(--sk-color-success) 45%, transparent)',
  background: 'color-mix(in srgb, var(--sk-color-success) 6%, transparent)',
};

export const accountBtnStyle = (active: boolean): CSSProperties => ({
  width: '100%',
  textAlign: 'left',
  justifyContent: 'flex-start',
  justifyItems: 'start',
  border: active
    ? '1px solid var(--sk-color-highlight)'
    : '1px solid var(--sk-color-border-default)',
  background: active
    ? 'color-mix(in srgb, var(--sk-color-highlight) 8%, transparent)'
    : 'var(--sk-color-bg-elevated)',
  borderRadius: 10,
  padding: '0.65rem 0.7rem',
  cursor: 'pointer',
  display: 'grid',
  gap: '0.2rem',
});
