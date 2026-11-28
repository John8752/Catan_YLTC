import { describe, expect, it } from 'vitest';
import { movementFrame } from './movement.js';
describe('race movement presentation', () => {
  it('waits for the die, then visits every space before landing', () => {
    expect(movementFrame(2, 5, 600).space).toBe(2);
    expect(movementFrame(2, 5, 1700 + 420).space).toBe(3);
    expect(movementFrame(2, 5, 1700 + 840).space).toBe(4);
    expect(movementFrame(2, 5, 2960)).toMatchObject({space:5, progress:1, hop:0});
    expect(movementFrame(2, 5, 1910).hop).toBeGreaterThan(.4);
  });
  it('moves backwards and respects reduced motion', () => {
    expect(movementFrame(9, 6, 2120).space).toBe(8);
    expect(movementFrame(9, 6, 0, true)).toMatchObject({space:6,progress:1,hop:0});
  });
});
it('visits the boo tile before returning to the same starting space', () => {
  const sample = (elapsed: number) => movementFrame(2, 2, elapsed, false, 1700, 3, true);
  expect(sample(2120)).toMatchObject({ space: 3, tileActive: true, stackProgress: 0 });
  expect(sample(2420).space).toBe(3);
  expect(sample(2930).space).toBeGreaterThan(2);
  expect(sample(2930).space).toBeLessThan(3);
  expect(sample(3140)).toMatchObject({space:2, progress:1, tileActive:false, stackProgress:1});
});
