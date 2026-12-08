import { describe, expect, it } from 'vitest';
import { labelIndices, niceStep, niceTicks, timeTicks } from './chartScale';

describe('niceStep', () => {
  it('runder til 1, 2, 2,5 eller 5 × 10^k', () => {
    expect(niceStep(6)).toBe(10);
    expect(niceStep(4.2)).toBe(5);
    expect(niceStep(0.8)).toBe(1);
    expect(niceStep(2300)).toBe(2500);
    expect(niceStep(0)).toBe(1);
  });
});

describe('niceTicks', () => {
  it('stolper starter på 0 og slutter på et rundt tall', () => {
    expect(niceTicks(0, 3.2, { zero: true })).toEqual({ domain: [0, 4], ticks: [0, 1, 2, 3, 4] });
    expect(niceTicks(0, 14_630, { zero: true }).ticks).toEqual([0, 5000, 10_000, 15_000]);
  });

  it('linjer følger dataene, med runde steg (ikke 90, 96, 102 …)', () => {
    const { ticks } = niceTicks(93.8, 113.8);
    expect(ticks).toEqual([90, 95, 100, 105, 110, 115]);
  });

  it('hele tall for antall, og luft rundt én enkelt verdi', () => {
    expect(niceTicks(0, 3, { zero: true, integer: true }).ticks.every(Number.isInteger)).toBe(true);
    expect(niceTicks(0, 0, { zero: true, integer: true }).domain).toEqual([0, 4]);
    const one = niceTicks(80, 80);
    expect(one.domain[0]).toBeLessThan(80);
    expect(one.domain[1]).toBeGreaterThan(80);
  });
});

describe('labelIndices', () => {
  it('høyst fem, jevnt fordelt, alltid med den nyeste', () => {
    expect(labelIndices(3)).toEqual([0, 1, 2]);
    expect(labelIndices(13)).toEqual([0, 3, 6, 9, 12]);
    const thirty = labelIndices(30);
    expect(thirty.length).toBeLessThanOrEqual(5);
    expect(thirty.at(-1)).toBe(29);
  });
});

describe('timeTicks', () => {
  it('velger punktene nærmest jevne tidspunkter', () => {
    expect(timeTicks([0, 1, 2, 10, 20, 29, 30])).toEqual([0, 10, 20, 30]);
    expect(timeTicks([5, 5, 6])).toEqual([5, 6]);
  });
});
