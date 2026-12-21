export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
} as const;

export type BreakpointToken = keyof typeof breakpoints;

export const media = {
  phone: '(max-width: 767.98px)',
  belowLaptop: '(max-width: 1023.98px)',
  touch: '(pointer: coarse)',
  entryCards: '(max-width: 1023.98px), (pointer: coarse)',
} as const;
