import { describe, expect, it } from 'vitest';
import { CONTROLS_WIDTH, MARGIN, previewGeometry } from '../src/geometry';

/** The preview's on-screen box, given RN scales around the view's center. */
function box(size: { width: number; height: number }, top: number, bottom = 0) {
  const g = previewGeometry(size, top, bottom);
  const w = size.width * g.scale;
  const h = size.height * g.scale;
  const left = size.width / 2 + g.translateX - w / 2;
  const y = size.height / 2 + g.translateY - h / 2;
  return { g, left, top: y, right: left + w, bottom: y + h };
}

describe('previewGeometry', () => {
  for (const size of [
    { width: 390, height: 844 }, // iPhone 15
    { width: 375, height: 667 }, // iPhone SE
    { width: 1024, height: 768 }, // tablet, landscape
  ]) {
    it(`keeps the preview clear of controls and sheet at ${size.width}x${size.height}`, () => {
      const b = box(size, 50, 20);
      expect(b.left).toBeGreaterThanOrEqual(MARGIN - 0.01);
      expect(b.top).toBeCloseTo(50 + MARGIN);
      expect(b.right).toBeLessThanOrEqual(size.width - CONTROLS_WIDTH - MARGIN * 2 + 0.01);
      expect(b.bottom).toBeLessThanOrEqual(size.height - b.g.sheetHeight - MARGIN + 0.01);
    });
  }

  it('makes room for the bottom inset in the sheet', () => {
    const size = { width: 390, height: 844 };
    expect(previewGeometry(size, 50, 34).sheetHeight).toBe(previewGeometry(size, 50).sheetHeight + 34);
  });

  it('never returns a scale below 0.1', () => {
    expect(previewGeometry({ width: 300, height: 260 }, 50).scale).toBeGreaterThanOrEqual(0.1);
  });
});
