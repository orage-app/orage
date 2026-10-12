import { getCyclePattern, getPatternSettings } from '../cyclePattern';
import { generatePeople, SimScenario } from '../forecastSim/people';

describe('getCyclePattern', () => {
  it('is learning with fewer than 3 cycles', () => {
    expect(getCyclePattern([])).toBe('learning');
    expect(getCyclePattern([28, 29])).toBe('learning');
  });

  it('reads small, even cycles as steady', () => {
    expect(getCyclePattern([28, 27, 29, 28, 28, 30])).toBe('steady');
  });

  it('is not made variable by one missed log', () => {
    expect(getCyclePattern([28, 27, 29, 56, 28, 28, 29, 27])).toBe('steady');
  });

  it('reads a wide spread as variable', () => {
    expect(getCyclePattern([26, 38, 30, 23, 35, 29, 41, 27])).toBe('variable');
  });

  it('reads cycles over 38 days as long', () => {
    expect(getCyclePattern([60, 72, 65, 58, 70, 66])).toBe('long');
    expect(getCyclePattern([118, 125, 110, 130])).toBe('long');
  });

  it('reads three cycles on one side of the earlier ones as shifting', () => {
    expect(getCyclePattern([28, 28, 29, 27, 28, 40, 41, 39])).toBe('shifting');
  });

  it('reads a steady trend as shifting', () => {
    expect(getCyclePattern([26, 27, 28, 29, 30, 31, 32, 33])).toBe('shifting');
  });

  it('reads long first cycles shrinking back as settling', () => {
    expect(getCyclePattern([52, 40, 28, 29, 28, 27])).toBe('settling');
  });
});

describe('getCyclePattern on made-up people', () => {
  // Share of people read as the expected pattern after n cycles.
  const share = (scenario: SimScenario, n: number, pattern: string) => {
    const people = generatePeople(scenario, 200);
    return people.filter((p) => getCyclePattern(p.lengths.slice(0, n)) === pattern).length / people.length;
  };

  it.each([
    ['regular', 6, 'steady', 0.75],
    ['regular', 12, 'steady', 0.75],
    ['long120', 6, 'long', 0.85], // the rest read shifting or settling: their cycles swing widely
    ['regime28to120', 12, 'shifting', 0.6], // 4 cycles after the change
    ['postpartum', 6, 'settling', 0.5],
  ] as const)('%s after %i cycles: mostly %s', (scenario, n, pattern, atLeast) => {
    expect(share(scenario, n, pattern)).toBeGreaterThanOrEqual(atLeast);
  });

  it('a person settled after a birth reads steady again later', () => {
    expect(share('postpartum', 16, 'steady')).toBeGreaterThanOrEqual(0.75);
  });
});

describe('getPatternSettings', () => {
  it('keeps the defaults while learning', () => {
    expect(getPatternSettings('learning')).toBeNull();
  });

  it('lets changing cycles fade fast, keeps the usual memory otherwise', () => {
    expect(getPatternSettings('shifting')?.halfLife).toBe(3);
    expect(getPatternSettings('settling')?.halfLife).toBe(3);
    expect(getPatternSettings('steady')?.halfLife).toBe(6);
  });

  it('starts variable and long cycles wide, steady ones narrow', () => {
    expect(getPatternSettings('variable')!.spread).toBeGreaterThan(getPatternSettings('steady')!.spread);
    expect(getPatternSettings('long')!.spread).toBeGreaterThan(getPatternSettings('steady')!.spread);
  });
});
