import { ZONE_DEFS } from '../src/data/zones';
import { parseZone } from '../src/world/zone';
for (const def of Object.values(ZONE_DEFS)) {
  try {
    const z = parseZone(def);
    const lens = new Set(def.map.map((r) => r.length));
    console.log(def.id, z.w, 'x', z.h, lens.size > 1 ? 'LONGUEURS: ' + [...lens].join(',') : 'ok');
  } catch (e) {
    console.log('ERREUR', (e as Error).message);
  }
}
