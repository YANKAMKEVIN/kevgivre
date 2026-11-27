import type { ZoneDef, ZoneId } from '../../world/types';
import { CHAPELLE } from './chapelle';
import { CHAUFFERIE } from './chaufferie';
import { COEUR } from './coeur';
import { COUR } from './cour';
import { ENFANTS } from './enfants';
import { LABO } from './labo';
import { PAVILLON } from './pavillon';
import { SOINS } from './soins';

export const ZONE_DEFS: Readonly<Record<ZoneId, ZoneDef>> = {
  cour: COUR,
  pavillon: PAVILLON,
  soins: SOINS,
  enfants: ENFANTS,
  chaufferie: CHAUFFERIE,
  chapelle: CHAPELLE,
  labo: LABO,
  coeur: COEUR,
};
