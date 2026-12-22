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

export const timelineReturnStyle: CSSProperties = {
  borderColor: 'color-mix(in srgb, var(--sk-color-success) 45%, transparent)',
  background: 'color-mix(in srgb, var(--sk-color-success) 6%, transparent)',
};
