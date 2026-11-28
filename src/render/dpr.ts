/** Sous-ensemble de `window` utilisé pour suivre la densité de pixels (remplaçable dans les tests). */
export interface DprHost {
  readonly devicePixelRatio: number;
  matchMedia?(query: string): MediaQueryList;
}

/**
 * Prévient quand la densité de pixels change : fenêtre glissée vers un autre écran, zoom du
 * navigateur. `resize` ne se déclenche pas toujours dans ces cas (même taille en pixels CSS),
 * d'où une requête `(resolution: Xdppx)` réarmée à chaque changement avec la nouvelle valeur.
 * Renvoie une fonction qui arrête le suivi.
 */
export function watchDpr(onChange: (dpr: number) => void, host: DprHost = window): () => void {
  if (typeof host.matchMedia !== 'function') return () => undefined;
  let mql: MediaQueryList | null = null;
  const arm = (): void => {
    mql = host.matchMedia!(`(resolution: ${host.devicePixelRatio || 1}dppx)`);
    mql.addEventListener('change', fire, { once: true });
  };
  const fire = (): void => {
    arm();
    onChange(host.devicePixelRatio || 1);
  };
  arm();
  return () => {
    mql?.removeEventListener('change', fire);
    mql = null;
  };
}
