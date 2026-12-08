import { describe, expect, it } from 'vitest';
import { hashString, mulberry32 } from './seed';

describe('seed', () => {
  it('hashString детерминирован', () => {
    expect(hashString('курица')).toBe(hashString('курица'));
    expect(hashString('курица')).not.toBe(hashString('говядина'));
  });
  it('mulberry32 выдаёт стабильную последовательность', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect(a()).toBe(b());
    expect(a()).toBe(b());
  });
});
