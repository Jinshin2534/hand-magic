import { describe, it, expect } from 'vitest';
import { coneHits, chainHits, radiusHits } from '../../src/lib/hit.js';

const T = (id, x, y, z) => ({ id, pos: { x, y, z } });

describe('coneHits', () => {
  it('正面・範囲内のみヒット、横や遠方は外れる', () => {
    const origin = { x: 0, y: 0, z: 0 };
    const dir = { x: 0, y: 0, z: -1 };
    const targets = [
      T('front', 0, 0, -3),   // 正面
      T('side', 3, 0, -0.2),  // ほぼ真横
      T('far', 0, 0, -50),    // 遠すぎ
    ];
    const ids = coneHits(origin, dir, targets).map(h => h.id);
    expect(ids).toContain('front');
    expect(ids).not.toContain('side');
    expect(ids).not.toContain('far');
  });
});

describe('chainHits', () => {
  it('最寄りから近接ターゲットへ連鎖する', () => {
    const origin = { x: 0, y: 0, z: 0 };
    const targets = [
      T('a', 0, 0, -1),    // 最寄り
      T('b', 1, 0, -1),    // a から距離1
      T('c', 2, 0, -1),    // b から距離1
      T('far', 20, 0, -1), // 連鎖外
    ];
    const ids = chainHits(origin, targets, { chainRadius: 1.5, maxChain: 4 }).map(h => h.id);
    expect(ids).toEqual(['a', 'b', 'c']);
  });
  it('範囲内に何も無ければ空', () => {
    expect(chainHits({ x: 0, y: 0, z: 0 }, [T('x', 0, 0, -100)], { range: 5 })).toEqual([]);
  });
});

describe('radiusHits', () => {
  it('半径内のみ、押し出し方向は外向き', () => {
    const origin = { x: 0, y: 0, z: 0 };
    const targets = [T('near', 1, 0, 0), T('out', 10, 0, 0)];
    const hits = radiusHits(origin, targets, 2);
    expect(hits.map(h => h.id)).toEqual(['near']);
    expect(hits[0].push.x).toBeCloseTo(1);
  });
});
