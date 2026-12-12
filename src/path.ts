export interface Stroke {
  /** Flat list of x, y pairs in the coordinates of the full-size app. */
  points: number[];
  color: string;
  width: number;
}

/** A smoothed SVG path through the points (quadratic curves via midpoints). */
export function strokeToPath(p: number[]): string {
  const n = p.length / 2;
  if (n === 0) return '';
  if (n <= 2) {
    // A tap draws a dot: a zero-length line with round caps.
    return `M${p[0]} ${p[1]}L${p[p.length - 2]} ${p[p.length - 1]}`;
  }
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 1; i < n - 1; i++) {
    const x = p[i * 2];
    const y = p[i * 2 + 1];
    const mx = (x + p[i * 2 + 2]) / 2;
    const my = (y + p[i * 2 + 3]) / 2;
    d += `Q${x} ${y} ${mx} ${my}`;
  }
  return d + `L${p[p.length - 2]} ${p[p.length - 1]}`;
}
