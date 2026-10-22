import { cssGradientLine } from '../cssGradientLine';

// Where a point falls on the gradient: 0 at its start, 1 at its end.
function at(line: ReturnType<typeof cssGradientLine>, x: number, y: number) {
  const vx = line.x2 - line.x1;
  const vy = line.y2 - line.y1;
  return ((x - line.x1) * vx + (y - line.y1) * vy) / (vx * vx + vy * vy);
}

describe('cssGradientLine', () => {
  it('follows CSS for the straight angles', () => {
    const [w, h] = [400, 300];
    const close = (line: ReturnType<typeof cssGradientLine>) =>
      Object.values(line).map((v) => Math.round(v * 1e6) / 1e6 + 0);
    expect(close(cssGradientLine(180, w, h))).toEqual([200, 0, 200, 300]); // to bottom
    expect(close(cssGradientLine(0, w, h))).toEqual([200, 300, 200, 0]); // to top
    expect(close(cssGradientLine(90, w, h))).toEqual([0, 150, 400, 150]); // to right
  });

  // The sky wash (243deg): clear at the top right, white towards the bottom left, where the title is.
  it.each([
    [411, 364],
    [360, 300],
    [402, 360],
  ])('puts the far corners on 0%% and 100%% (%i × %i)', (w, h) => {
    const line = cssGradientLine(243, w, h);
    expect(at(line, w, 0)).toBeCloseTo(0); // top right
    expect(at(line, 0, h)).toBeCloseTo(1); // bottom left
    expect(at(line, w / 2, h / 2)).toBeCloseTo(0.5);
    expect(at(line, 0, 0)).toBeGreaterThan(0);
    expect(at(line, 0, 0)).toBeLessThan(1);
  });
});
