import { describe, expect, it } from 'vitest';
import { andamento, nomeCorto, normalizzaNome, testoAndamento, trovaPrecedente } from '../src/SchedaPrecedente';

const reg = (giorno: string, peso: number, reps: number) => ({ id: Math.random(), pesoUsato: peso, repsFatte: reps, data: `${giorno}T10:00:00.000Z`, esercizioId: 1, clienteId: 1 });

describe('Schede di prima', () => {
  it('andamento: primo e ultimo giorno, serie migliore, quante volte', () => {
    const a = andamento([reg('2026-10-01', 70, 8), reg('2026-10-01', 60, 10), reg('2026-11-20', 80, 7), reg('2026-11-20', 70, 10), reg('2026-10-15', 75, 8)])!;
    expect(a.volte).toBe(3);
    expect(a.primo).toEqual({ peso: 70, reps: 8 });
    expect(a.ultimo).toEqual({ peso: 80, reps: 7 });
    expect(a.ultimaVolta).toBe('80×7, 70×10');
    expect(testoAndamento(a)).toEqual({ testo: '70 → 80 kg (+10)', segno: 'su' });
  });
  it('corpo libero: si confrontano le reps; mai fatto = null', () => {
    const a = andamento([reg('2026-10-01', 0, 8), reg('2026-11-01', 0, 8)])!;
    expect(a.corpoLibero).toBe(true);
    expect(testoAndamento(a).segno).toBe('fermo');
    expect(andamento([])).toBeNull();
  });
  it('trova lo stesso esercizio anche scritto diverso, preferendo quello con serie registrate', () => {
    const es = (id: number, nome: string, registri: any[]) => ({ id, nome, registri, archiviatoIl: null }) as any;
    const schede = [
      { id: 1, nome: 'Ciclo 2 · Giorno A - Petto', esercizi: [es(10, 'Chest press', [])] },
      { id: 2, nome: 'Ciclo 1 · Giorno A - Petto', esercizi: [es(20, 'chest  Press', [reg('2026-10-01', 70, 8)])] },
    ] as any;
    expect(trovaPrecedente('Chest Press ', schede)?.es.id).toBe(20);
    expect(trovaPrecedente('Panca', schede)).toBeNull();
    expect(trovaPrecedente('ch', schede)).toBeNull();
    expect(normalizzaNome('Spinte su panca inclinata 30°')).toBe('spinte su panca inclinata 30');
    expect(nomeCorto('Ciclo 1 (sett. 1-6) · Giorno A - Petto')).toBe('Giorno A - Petto');
  });
});
