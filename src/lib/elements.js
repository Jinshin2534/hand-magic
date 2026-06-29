import { Gesture } from './gesture.js';

export const Element = { FIRE: 'FIRE', LIGHTNING: 'LIGHTNING', FROST: 'FROST', NONE: 'NONE' };

const MAP = {
  [Gesture.PAR]: Element.FIRE,
  [Gesture.CHOKI]: Element.LIGHTNING,
  [Gesture.GU]: Element.FROST,
};

export function gestureToElement(gesture) {
  return MAP[gesture] ?? Element.NONE;
}

export function createCaster({ thrustThreshold = 0.04, cooldown = 0.5, lightningInterval = 0.12 } = {}) {
  let charge = 0;
  let cd = 0;
  let ltimer = lightningInterval; // start full so first burst waits one interval

  return function update(gesture, motion = {}, dt) {
    cd = Math.max(0, cd - dt);
    const element = gestureToElement(gesture);
    const speed = motion.speed ?? 0;
    const forward = motion.forward ?? 0;

    if (element === Element.FIRE) {
      charge = 0; ltimer = 0;
      return { element, action: 'stream', power: Math.min(1, 0.4 + speed * 5) };
    }
    if (element === Element.LIGHTNING) {
      charge = 0;
      ltimer = Math.max(0, ltimer - dt);
      if (ltimer === 0) { ltimer = lightningInterval; return { element, action: 'burst', power: 1 }; }
      return { element, action: 'none', power: 0 };
    }
    if (element === Element.FROST) {
      ltimer = 0;
      charge = Math.min(1, charge + dt);
      if (cd === 0 && forward > thrustThreshold && charge > 0.2) {
        const power = charge; charge = 0; cd = cooldown;
        return { element, action: 'burst', power };
      }
      return { element, action: 'none', power: 0 };
    }
    charge = 0; ltimer = 0;
    return { element: Element.NONE, action: 'none', power: 0 };
  };
}
