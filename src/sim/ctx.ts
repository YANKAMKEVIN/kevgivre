import type { Rng } from '../core/rng';
import type { Zone } from '../world/zone';
import type { DifficultyDef } from './difficulty';
import type { GameEvent, GameState } from './types';

/** Contexte partagé par les sous-systèmes de la simulation. */
export interface Ctx {
  readonly s: GameState;
  readonly rng: Rng;
  readonly zone: Zone;
  readonly diff: DifficultyDef;
  emit(e: GameEvent): void;
  /** Émet un bruit : les ennemis à portée viennent voir. */
  noise(x: number, y: number, r: number): void;
}

export interface Input {
  /** Déplacement souhaité, vecteur de norme ≤ 1. */
  mx: number;
  my: number;
  run: boolean;
  aim: boolean;
  /** Direction de visée explicite (souris, bot) ; null = visée automatique. */
  aimAngle: number | null;
  /** Fronts montants (vrais une seule image). */
  fire: boolean;
  interact: boolean;
  reload: boolean;
  flare: boolean;
}

export const NO_INPUT: Input = {
  mx: 0,
  my: 0,
  run: false,
  aim: false,
  aimAngle: null,
  fire: false,
  interact: false,
  reload: false,
  flare: false,
};
