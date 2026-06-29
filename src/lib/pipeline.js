import { classify } from './gesture.js';
import { Element } from './elements.js';
import { coneHits, chainHits, radiusHits } from './hit.js';
import { updateField } from './targets.js';

export function hitsForIntent(intent, origin, dir, targets) {
  if (!intent || intent.action === 'none') return [];
  if (intent.element === Element.FIRE) return coneHits(origin, dir, targets);
  if (intent.element === Element.LIGHTNING) return chainHits(origin, targets);
  if (intent.element === Element.FROST) return radiusHits(origin, targets, 1.5 + intent.power * 2);
  return [];
}

export function computeFrame(hands, field, dt, deps) {
  const fingertipIndex = deps.fingertipIndex ?? 8;
  const hitList = [];
  const handOut = [];

  for (const h of hands) {
    const raw = classify(h.landmarks);
    const gesture = h.smoother ? h.smoother(raw) : raw;
    const tip = h.landmarks?.[fingertipIndex];
    const origin = tip ? deps.unproject(tip) : null;
    const dir = deps.handDir ? deps.handDir(h.landmarks) : { x: 0, y: 0, z: -1 };
    const motion = deps.motion ? deps.motion(h) : { speed: 0, forward: 0 };
    const intent = h.caster(gesture, motion, dt);

    if (origin) {
      for (const hit of hitsForIntent(intent, origin, dir, field.targets)) {
        hitList.push({ ...hit, element: intent.element, power: intent.power });
      }
    }
    handOut.push({ gesture, element: intent.element, origin, dir, intent });
  }

  const events = updateField(field, dt, hitList);
  return { hands: handOut, hits: hitList, events };
}
