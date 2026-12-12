import { describe, expect, it } from 'vitest';
import { strokeToPath } from '../src/path';

describe('strokeToPath', () => {
  it('is empty for no points', () => {
    expect(strokeToPath([])).toBe('');
  });

  it('draws a dot for a single tap', () => {
    expect(strokeToPath([4, 5])).toBe('M4 5L4 5');
  });

  it('draws a straight line for two points', () => {
    expect(strokeToPath([0, 0, 10, 10])).toBe('M0 0L10 10');
  });

  it('smooths longer strokes with quadratic curves through midpoints', () => {
    expect(strokeToPath([0, 0, 10, 10, 20, 0, 30, 10])).toBe(
      'M0 0Q10 10 15 5Q20 0 25 5L30 10',
    );
  });
});
