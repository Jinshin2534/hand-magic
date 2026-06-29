import { describe, it, expect } from 'vitest';
import { classify, fingerStates, Gesture, createGestureSmoother } from '../../src/lib/gesture.js';
import { HANDS, buildHand } from '../helpers/hands.js';

describe('classify', () => {
  it('パー（5本伸展）→ PAR', () => {
    expect(classify(HANDS.par())).toBe(Gesture.PAR);
  });
  it('チョキ（人差し+中指）→ CHOKI', () => {
    expect(classify(HANDS.choki())).toBe(Gesture.CHOKI);
  });
  it('グー（全屈曲）→ GU', () => {
    expect(classify(HANDS.gu())).toBe(Gesture.GU);
  });
  it('ランドマーク不足 → NONE', () => {
    expect(classify([])).toBe(Gesture.NONE);
    expect(classify(null)).toBe(Gesture.NONE);
  });
});

describe('fingerStates', () => {
  it('伸展している指だけ true', () => {
    const f = fingerStates(buildHand({ index: true, pinky: true }));
    expect(f).toEqual({ index: true, middle: false, ring: false, pinky: true });
  });
});

describe('createGestureSmoother', () => {
  it('stableFrames未満の単発ノイズでは確定値が変わらない', () => {
    const push = createGestureSmoother(3);
    expect(push(Gesture.GU)).toBe(Gesture.GU);   // 初回はそのまま確定扱い
    expect(push(Gesture.PAR)).toBe(Gesture.GU);  // 1フレーム目
    expect(push(Gesture.GU)).toBe(Gesture.GU);   // ノイズ解消
  });
  it('stableFrames連続で新しい形に確定する', () => {
    const push = createGestureSmoother(3);
    push(Gesture.GU);
    expect(push(Gesture.PAR)).toBe(Gesture.GU);
    expect(push(Gesture.PAR)).toBe(Gesture.GU);
    expect(push(Gesture.PAR)).toBe(Gesture.PAR); // 3連続で確定
  });
});
