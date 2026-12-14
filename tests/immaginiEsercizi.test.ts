// Immagini degli esercizi: si trovano dal nome (italiano o inglese) e il file esiste davvero.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ESERCIZI_GENERALI } from '../src/esercizi-generali';
import { IMMAGINI_PRONTE, immagineEsercizio, nomeFile } from '../src/immaginiEsercizi';

describe('immagini degli esercizi', () => {
  it('trova l\'immagine dal nome italiano o inglese, senza badare a maiuscole e spazi', () => {
    expect(immagineEsercizio('Panca piana con bilanciere')).toBe('/esercizi/panca-piana-con-bilanciere.webp');
    expect(immagineEsercizio('  PANCA  piana con BILANCIERE ')).toBe('/esercizi/panca-piana-con-bilanciere.webp');
    expect(immagineEsercizio('Barbell bench press')).toBe('/esercizi/panca-piana-con-bilanciere.webp');
    expect(immagineEsercizio('Piegamenti (push up)')).toBe('/esercizi/piegamenti-push-up.webp');
  });

  it('niente immagine per gli esercizi con un nome diverso o non ancora pronti', () => {
    expect(immagineEsercizio('Panca piana di Felice')).toBeNull();
    expect(immagineEsercizio('Box jump')).toBeNull();
  });

  it('ogni immagine pronta è un esercizio della libreria e il file esiste', () => {
    const files = new Set(ESERCIZI_GENERALI.map((e) => nomeFile(e.it)));
    for (const f of IMMAGINI_PRONTE) {
      expect(files.has(f), f).toBe(true);
      expect(existsSync(`public/esercizi/${f}.webp`), f).toBe(true);
    }
  });
});
