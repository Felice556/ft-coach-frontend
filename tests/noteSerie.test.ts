// Note della volta scorsa: tutte quelle dell'ultimo allenamento, ognuna con la sua serie.
import { describe, expect, it } from 'vitest';
import { noteUltimoAllenamento } from '../src/noteSerie';

const s = (data: string, pesoUsato: number, nota: string | null = null) => ({ data, pesoUsato, nota });
const maiOggi = () => false;

describe('noteUltimoAllenamento', () => {
  it('mostra tutte le note dell\'ultimo allenamento, con il numero della serie', () => {
    const storico = [
      s('2026-11-26T18:00:00Z', 75, 'vecchia nota'),
      s('2026-12-03T18:00:00Z', 80, 'presa larga'),
      s('2026-12-03T18:05:00Z', 82.5),
      s('2026-12-03T18:10:00Z', 85, 'ultima rep aiutata'),
    ];
    const r = noteUltimoAllenamento(storico, maiOggi)!;
    expect(r.data).toBe('2026-12-03T18:10:00Z');
    expect(r.note.map((n) => [n.numero, n.serie.pesoUsato, n.serie.nota])).toEqual([
      [1, 80, 'presa larga'],
      [3, 85, 'ultima rep aiutata'],
    ]);
  });

  it('salta le note di oggi e prende l\'ultimo allenamento passato con note', () => {
    const oggi = (d: string) => d.startsWith('2026-12-10');
    const storico = [s('2026-12-03T18:00:00Z', 80, 'ok'), s('2026-12-10T18:00:00Z', 82.5, 'oggi')];
    expect(noteUltimoAllenamento(storico, oggi)!.note.map((n) => n.serie.nota)).toEqual(['ok']);
  });

  it('nessuna nota, o solo note escluse (mini-serie del cluster): niente', () => {
    expect(noteUltimoAllenamento([s('2026-12-03T18:00:00Z', 80), s('2026-12-03T18:05:00Z', 80, '  ')], maiOggi)).toBeNull();
    const cluster = [s('2026-12-03T18:00:00Z', 20, '12+5+4')];
    expect(noteUltimoAllenamento(cluster, maiOggi, (n) => /^\d+(\+\d+)+/.test(n))).toBeNull();
  });
});
