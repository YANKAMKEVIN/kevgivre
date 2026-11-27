import { newGame } from '../src/sim/state';
import { allSettableFlags } from '../src/sim/interact';
import { getZone } from '../src/sim/world';
import { unreachableEntities } from '../src/world/reach';
import { ZONE_IDS } from '../src/world/types';
const s = newGame(1, 'hiver');
for (const f of allSettableFlags()) s.flags[f] = true;
for (const id of ZONE_IDS) for (const e of getZone(id).ents) s.flags[`open:${e.key}`] = true;
for (const id of ZONE_IDS) {
  const u = unreachableEntities(s, getZone(id));
  console.log(id, u.length ? u.join(' | ') : 'ok');
}
