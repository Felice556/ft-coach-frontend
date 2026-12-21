import { describe, expect, it } from 'vitest';
import { prossimaScheda, settimana } from '../src/prossimaScheda';

const s = (id: number, giorno: number | null, altro = {}) => ({ id, ultimaData: giorno === null ? null : new Date(2026, 11, giorno, 18), iniziataOggi: false, chiusaOggi: false, ...altro });

describe('prossimaScheda', () => {
  it('mai allenato: la prima', () => expect(prossimaScheda([s(1, null), s(2, null)])).toBe(1));
  it('quella dopo l’ultima fatta, e dopo l’ultima si riparte', () => {
    expect(prossimaScheda([s(1, 14), s(2, 12), s(3, 10)])).toBe(2);
    expect(prossimaScheda([s(1, 14), s(2, 15), s(3, 16)])).toBe(1);
  });
  it('quella iniziata oggi e non chiusa ha la precedenza', () => {
    expect(prossimaScheda([s(1, 14), s(2, 17, { iniziataOggi: true }), s(3, 10)])).toBe(2);
    expect(prossimaScheda([s(1, 14), s(2, 17, { iniziataOggi: true, chiusaOggi: true }), s(3, 10)])).toBe(3);
  });
  it('una sola scheda, o nessuna', () => {
    expect(prossimaScheda([s(7, 14)])).toBe(7);
    expect(prossimaScheda([])).toBeNull();
  });
});

describe('settimana', () => {
  it('da lunedì a domenica, anche di domenica e a cavallo del mese', () => {
    const g = settimana([new Date(2026, 11, 14, 19).toISOString(), new Date(2026, 11, 13, 19)], new Date(2026, 11, 17, 10));
    expect(g.map((x) => x.data.getDate())).toEqual([14, 15, 16, 17, 18, 19, 20]);
    expect(g.map((x) => x.allenato)).toEqual([true, false, false, false, false, false, false]);
    expect(g.findIndex((x) => x.oggi)).toBe(3);
    const d = settimana([], new Date(2027, 1, 28, 23, 30)); // domenica
    expect(d[6].oggi).toBe(true);
    expect(d[0].data.getDate()).toBe(22);
  });
});
