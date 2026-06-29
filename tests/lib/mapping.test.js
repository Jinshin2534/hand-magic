import { describe, it, expect } from 'vitest';
import { mirrorX, toScreen, toNDC, smooth } from '../../src/lib/mapping.js';

describe('mirrorX', () => {
  it('0.25 → 0.75', () => expect(mirrorX(0.25)).toBeCloseTo(0.75));
});

describe('toScreen', () => {
  it('鏡像してピクセルへ', () => {
    expect(toScreen({ x: 0.25, y: 0.5 }, 800, 600)).toEqual({ x: 600, y: 300 });
  });
});

describe('toNDC', () => {
  it('中央は (0,0)', () => {
    const p = toNDC({ x: 0.5, y: 0.5 });
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(0);
  });
  it('左上の入力(0,0)は 鏡像で右上(1,1)', () => {
    const p = toNDC({ x: 0, y: 0 });
    expect(p.x).toBeCloseTo(1);
    expect(p.y).toBeCloseTo(1);
  });
});

describe('smooth', () => {
  it('prev=null は next のコピー', () => {
    expect(smooth(null, { x: 1, y: 2, z: 3 })).toEqual({ x: 1, y: 2, z: 3 });
  });
  it('alphaぶん next へ寄る', () => {
    const r = smooth({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 0.5);
    expect(r.x).toBeCloseTo(5);
  });
});
