import { describe, expect, it } from 'vitest';
import type { Cliente } from '../src/api';
import { allenatiQuestaSettimana, clientiFermi, giorniPassati } from '../src/attivitaTrainer';

const adesso = new Date(2026, 11, 17, 9); // giovedì mattina
const c = (nome: string, giorno: number | null | undefined, altro = {}): Cliente =>
  ({ id: 1, nome, email: '', ultimoAllenamento: giorno === undefined ? undefined : giorno === null ? null : new Date(2026, 11, giorno, 21).toISOString(), ...altro }) as Cliente;

describe('attività del trainer', () => {
  it('conta i giorni di calendario, non le 24 ore', () => {
    expect(giorniPassati(new Date(2026, 11, 16, 23, 50).toISOString(), adesso)).toBe(1);
    expect(giorniPassati(new Date(2026, 11, 17, 7).toISOString(), adesso)).toBe(0);
  });
  it('fermi da 7 giorni in su, dal più lontano; chi non ha mai iniziato in fondo; niente sospesi', () => {
    const r = clientiFermi([c('Anna', 16), c('Bea', 10), c('Carlo', 1), c('Dario', null), c('Elena', 1, { sospeso: true }), c('Fabio', 11)], adesso);
    expect(r.map((x) => [x.cliente.nome, x.giorni])).toEqual([['Carlo', 16], ['Bea', 7], ['Dario', null]]);
  });
  it('se il server non manda ancora la data, non segnala nessuno', () => {
    expect(clientiFermi([c('Anna', undefined)], adesso)).toEqual([]);
    expect(allenatiQuestaSettimana([c('Anna', undefined)], adesso)).toBe(0);
  });
  it('questa settimana parte da lunedì', () => {
    expect(allenatiQuestaSettimana([c('Anna', 14), c('Bea', 13), c('Carlo', 17)], adesso)).toBe(2);
  });
});
