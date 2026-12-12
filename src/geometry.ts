export interface Size {
  width: number;
  height: number;
}

export const CONTROLS_WIDTH = 52;
export const MARGIN = 12;

export interface PreviewGeometry {
  scale: number;
  translateX: number;
  translateY: number;
  /** Height of the sheet when collapsed. */
  sheetHeight: number;
  /** Space between the top inset and the collapsed sheet. */
  availableHeight: number;
}

/**
 * Where the shrunken app sits: left of the controls column, below the top
 * inset and above the collapsed sheet. RN scales around the view's center,
 * so the translation moves that center to the target box's center.
 */
export function previewGeometry(
  size: Size,
  topInset: number,
  bottomInset = 0,
): PreviewGeometry {
  const { width: W, height: H } = size;
  const sheetHeight = Math.max(200, Math.round(H * 0.28)) + bottomInset;
  const availableWidth = W - CONTROLS_WIDTH - MARGIN * 3;
  const availableHeight = H - topInset - sheetHeight - MARGIN * 2;
  const scale = Math.max(0.1, Math.min(availableWidth / W, availableHeight / H));
  const left = MARGIN + (availableWidth - W * scale) / 2;
  const top = topInset + MARGIN;
  return {
    scale,
    translateX: left + (W * scale) / 2 - W / 2,
    translateY: top + (H * scale) / 2 - H / 2,
    sheetHeight,
    availableHeight,
  };
}
