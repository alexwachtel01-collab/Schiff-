import { expect, it } from 'vitest';
import { simuliere } from '../src/logik/simulation';

it.each([0.4, 0.6, 0.85])('Balance bei %f Handeffizienz', (e) => {
  const l = simuliere(e);
  expect(l.fertig).toBe(true);
  expect(l.minuten).toBeGreaterThanOrEqual(110);
  expect(l.minuten).toBeLessThanOrEqual(180);
  expect(l.groessteLuecke).toBeLessThanOrEqual(7);
  expect(l.ohneZiel).toBe(0);
}, 60000);
