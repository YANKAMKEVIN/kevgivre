import { describe, expect, it } from 'vitest';
import { PHOTOS } from '../src/data/photos';
import { defaultProfile } from '../src/save/save';
import { newGame } from '../src/sim/state';
import { lignesFiche, tamponFiche } from '../src/ui/titre';

describe("fiche d'admission (écran titre)", () => {
  it('première visite : « Entrer » est la seule case cochée, « Charger » est grisé faute de carnet', () => {
    const l = lignesFiche(defaultProfile(), false);
    expect(l.map((x) => x.id)).toEqual(['play-now', 'new-game', 'load', 'gallery', 'settings']);
    expect(l.filter((x) => x.cochee).map((x) => x.id)).toEqual(['play-now']);
    expect(l[0]?.label).toBe('Entrer');
    const load = l.find((x) => x.id === 'load');
    expect(load?.disabled).toBe(true);
    expect(load?.note).toBe('aucun carnet');
  });

  it('partie en veille : « Reprendre » remplace « Entrer » et reste la seule case cochée', () => {
    const l = lignesFiche(defaultProfile(), true);
    expect(l[0]).toMatchObject({ id: 'continue', label: 'Reprendre', cochee: true, disabled: false });
    expect(l.some((x) => x.id === 'play-now')).toBe(false);
    expect(l.filter((x) => x.cochee)).toHaveLength(1);
  });

  it('les annotations en marge suivent le profil : carnets remplis et clichés trouvés, avec leurs accords', () => {
    const p = defaultProfile();
    p.slots[0] = { state: newGame(1, 'hiver'), savedAt: 1 };
    p.photos = [1];
    let l = lignesFiche(p, false);
    expect(l.find((x) => x.id === 'load')).toMatchObject({ disabled: false, note: '1 carnet' });
    expect(l.find((x) => x.id === 'gallery')?.note).toBe(`1 cliché sur ${PHOTOS.length}`);
    p.slots[1] = p.slots[0] ?? null;
    p.photos = [1, 2, 3];
    l = lignesFiche(p, false);
    expect(l.find((x) => x.id === 'load')?.note).toBe('2 carnets');
    expect(l.find((x) => x.id === 'gallery')?.note).toBe(`3 clichés sur ${PHOTOS.length}`);
  });

  it('chaque ligne a un libellé, et aucun identifiant ne se répète', () => {
    for (const reprise of [false, true]) {
      const l = lignesFiche(defaultProfile(), reprise);
      expect(new Set(l.map((x) => x.id)).size).toBe(l.length);
      for (const x of l) expect(x.label.length).toBeGreaterThan(0);
    }
  });

  it('le tampon dit « Admise », puis le meilleur rang une fois le jeu terminé', () => {
    const p = defaultProfile();
    expect(tamponFiche(p)).toBe('Admise');
    p.best = { rank: 'A', time: 3600, difficulty: 'hiver' };
    expect(tamponFiche(p)).toBe('Rang A');
  });
});
