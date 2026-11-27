import type { ZoneDef, ZoneId } from '../../world/types';
import { AUBERGE } from './auberge';
import { BARRAGE } from './barrage';
import { CENTRALE } from './centrale';
import { CHAPELLE } from './chapelle';
import { CHAUFFERIE } from './chaufferie';
import { COEUR } from './coeur';
import { COUR } from './cour';
import { ENFANTS } from './enfants';
import { FUNICULAIRE } from './funiculaire';
import { LABO } from './labo';
import { MINE } from './mine';
import { PAVILLON } from './pavillon';
import { SOINS } from './soins';
import { VILLAGE } from './village';

export const ZONE_DEFS: Readonly<Record<ZoneId, ZoneDef>> = {
  cour: COUR,
  pavillon: PAVILLON,
  soins: SOINS,
  enfants: ENFANTS,
  chaufferie: CHAUFFERIE,
  chapelle: CHAPELLE,
  labo: LABO,
  coeur: COEUR,
  funiculaire: FUNICULAIRE,
  village: VILLAGE,
  auberge: AUBERGE,
  mine: MINE,
  centrale: CENTRALE,
  barrage: BARRAGE,
};
