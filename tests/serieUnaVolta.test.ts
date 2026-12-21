// Con poca linea la stessa serie non deve finire due volte nello storico.
import { describe, expect, it } from 'vitest';
import { registraUnaVolta, SerieInSospeso } from '../src/serieUnaVolta';

type S = { id: number; pesoUsato: number; repsFatte: number };

// Un server finto: "persa" = salva la serie ma la risposta non arriva; "giu" = non arriva niente.
function finto(iniziali: S[] = []) {
  const db = [...iniziali];
  let sospesa: SerieInSospeso | null = null;
  const stato = { linea: 'ok' as 'ok' | 'persa' | 'giu', storicoOk: true };
  const registra = (pesoUsato: number, repsFatte: number, note: S[] = iniziali) =>
    registraUnaVolta<S>({
      pesoUsato,
      repsFatte,
      note,
      sospesa,
      segnaSospesa: (s) => (sospesa = s),
      invia: async () => {
        if (stato.linea === 'giu') throw new TypeError('Failed to fetch');
        const s = { id: db.length + 1, pesoUsato, repsFatte };
        db.push(s);
        if (stato.linea === 'persa') throw new TypeError('Failed to fetch');
        return s;
      },
      leggiStorico: async () => {
        if (!stato.storicoOk) throw new TypeError('Failed to fetch');
        return [...db];
      },
    });
  return { db, stato, registra, sospesa: () => sospesa };
}

describe('registraUnaVolta', () => {
  it('con la linea buona registra e basta', async () => {
    const f = finto();
    expect(await f.registra(60, 8)).toEqual({ serie: { id: 1, pesoUsato: 60, repsFatte: 8 }, giaSalvata: false });
    expect(f.sospesa()).toBeNull();
  });

  it('risposta persa ma linea tornata: la ritrova subito, senza errore', async () => {
    const f = finto();
    f.stato.linea = 'persa';
    expect((await f.registra(60, 8)).giaSalvata).toBe(true);
    expect(f.db).toHaveLength(1);
    expect(f.sospesa()).toBeNull();
  });

  it('risposta persa e niente linea: ritoccando non si crea il doppione', async () => {
    const f = finto();
    f.stato.linea = 'persa';
    f.stato.storicoOk = false;
    await expect(f.registra(60, 8)).rejects.toThrow();
    await expect(f.registra(60, 8)).rejects.toThrow(); // ancora senza linea: non manda niente
    expect(f.db).toHaveLength(1);
    f.stato.linea = 'ok';
    f.stato.storicoOk = true;
    expect(await f.registra(60, 8)).toMatchObject({ giaSalvata: true, serie: { id: 1 } });
    expect(f.db).toHaveLength(1);
    // La serie dopo, con gli stessi numeri, è una serie vera e si registra.
    expect((await f.registra(60, 8, [...f.db])).giaSalvata).toBe(false);
    expect(f.db).toHaveLength(2);
  });

  it('se non era arrivata, al secondo tocco la registra', async () => {
    const f = finto();
    f.stato.linea = 'giu';
    await expect(f.registra(60, 8)).rejects.toThrow();
    f.stato.linea = 'ok';
    expect((await f.registra(60, 8)).giaSalvata).toBe(false);
    expect(f.db).toHaveLength(1);
  });

  it('non scambia una serie vecchia con gli stessi numeri per quella nuova', async () => {
    const f = finto([{ id: 1, pesoUsato: 60, repsFatte: 8 }]);
    f.stato.linea = 'giu';
    await expect(f.registra(60, 8)).rejects.toThrow();
    f.stato.linea = 'ok';
    expect((await f.registra(60, 8)).giaSalvata).toBe(false);
    expect(f.db).toHaveLength(2);
  });

  it('se la serie di prima si vede già a schermo, quella dopo è una serie nuova', async () => {
    const f = finto();
    f.stato.linea = 'persa';
    f.stato.storicoOk = false;
    await expect(f.registra(60, 8)).rejects.toThrow();
    f.stato.linea = 'ok';
    f.stato.storicoOk = true;
    expect((await f.registra(60, 8, [...f.db])).giaSalvata).toBe(false); // storico ricaricato nel frattempo
    expect(f.db).toHaveLength(2);
  });
});
