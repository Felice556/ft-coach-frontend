// Immagini degli esercizi: si trovano dal nome (italiano o inglese) e il file esiste davvero.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ESERCIZI_GENERALI } from '../src/esercizi-generali';
import { ALTRI_NOMI, FUORI_LIBRERIA, IMMAGINI_PRONTE, immagineEsercizio, nomeFile } from '../src/immaginiEsercizi';

describe('immagini degli esercizi', () => {
  it('trova l\'immagine dal nome italiano o inglese, senza badare a maiuscole e spazi', () => {
    expect(immagineEsercizio('Panca piana con bilanciere')).toBe('/esercizi/panca-piana-con-bilanciere.webp');
    expect(immagineEsercizio('  PANCA  piana con BILANCIERE ')).toBe('/esercizi/panca-piana-con-bilanciere.webp');
    expect(immagineEsercizio('Barbell bench press')).toBe('/esercizi/panca-piana-con-bilanciere.webp');
    expect(immagineEsercizio('Piegamenti (push up)')).toBe('/esercizi/piegamenti-push-up.webp');
  });

  it('niente immagine per gli esercizi con un nome diverso', () => {
    expect(immagineEsercizio('Panca piana di Felice')).toBeNull();
    expect(immagineEsercizio('Box jump')).toBe('/esercizi/box-jump.webp');
    expect(immagineEsercizio('Crunch su panca declinata')).toBe('/esercizi/crunch-su-panca-declinata.webp');
    expect(immagineEsercizio('Chest press')).toBe('/esercizi/chest-press.webp?v=2');
  });

  it('ogni immagine pronta è un esercizio della libreria e il file esiste', () => {
    const files = new Set(ESERCIZI_GENERALI.map((e) => nomeFile(e.it)));
    for (const f of IMMAGINI_PRONTE) {
      expect(files.has(f) || FUORI_LIBRERIA.has(f), f).toBe(true);
      expect(existsSync(`public/esercizi/${f}.webp`), f).toBe(true);
    }
  });
});

describe('nomi scritti in modo diverso', () => {
  const img = (n: string) => immagineEsercizio(n)?.replace('/esercizi/', '').replace(/\.webp(\?v=\d+)?$/, '') ?? null;
  it('errori di battitura, parole in più o in meno', () => {
    expect(img('Pancca piana')).toBe('panca-piana-con-bilanciere');
    expect(img('Panca piana')).toBe('panca-piana-con-bilanciere');
    expect(img('Panca piana bilanciere')).toBe('panca-piana-con-bilanciere');
    expect(img('panca piana con il bilanciere')).toBe('panca-piana-con-bilanciere');
    expect(img('Panca piana manubri')).toBe('panca-piana-con-manubri');
    expect(img('Panca piana con manubrio')).toBe('panca-piana-con-manubri');
    expect(img('Panca inclinata')).toBe('panca-inclinata-con-bilanciere');
    expect(img('Alzate laterali con manubrio')).toBe('alzate-laterali-con-manubri');
    expect(img('Lat machine presa strettaa')).toBe('lat-machine-presa-stretta');
    expect(img('Rematore bilanciere')).toBe('rematore-con-bilanciere');
    expect(img('Trazioni assistita')).toBe('trazioni-assistite');
  });
  it('i nomi usati davvero nelle schede', () => {
    expect(img('Pectoral machine singola')).toBe('pectoral-machine');
    expect(img('Pulley')).toBe('pulley-basso');
    expect(img('Lat machine')).toBe('lat-machine-avanti');
    expect(img('Lat machine triangolo')).toBe('lat-machine-presa-stretta');
    expect(img('Spinte su panca inclinata 30°')).toBe('panca-inclinata-con-manubri');
    expect(img('Alzate laterali al macchinario')).toBe('alzate-laterali-alla-macchina');
    expect(img('Alzate laterali singole al cavo basso')).toBe('alzate-laterali-ai-cavi');
    expect(img('Alzate laterali singole')).toBe('alzate-laterali-con-manubri');
    expect(img('Chest press inclinata (hammer chest)')).toBe('chest-press-inclinata');
    expect(img('T bar macchinario')).toBe('rematore-al-t-bar');
    expect(img('Bayesian curl')).toBe('curl-bayesian');
    expect(img('Stacchi rumeni manubri')).toBe('stacco-rumeno-con-manubri');
    expect(img('Stacchi rumeni con manubri')).toBe('stacco-rumeno-con-manubri');
    expect(img('Stacchi rumeni')).toBe('stacco-rumeno');
    expect(img('Belt squat')).toBe('belt-squat');
    expect(img('Illiac pulldown')).toBe('iliac-pulldown');
    expect(img('Iliac pulldown')).toBe('iliac-pulldown');
    expect(img('Butterfly')).toBe('pectoral-machine');
    expect(img('Pulldown asta')).toBe('pulldown-a-braccia-tese');
    expect(img('Shrugs con bilanciere')).toBe('scrollate-con-bilanciere');
    expect(img('Shrugs')).toBe('scrollate-con-manubri');
    expect(img('Alzate posteriori panca 30°')).toBe('alzate-posteriori-su-panca-inclinata');
    expect(img('Rematore manubri panca 30°')).toBe('rematore-con-manubri-su-panca-inclinata');
    expect(img('Rematore manubri panca 30° gomiti larghi')).toBe('rematore-su-panca-gomiti-larghi');
    expect(img('Rematore manubrio')).toBe('rematore-con-manubrio');
    expect(img('Squat bulgaro multipower')).toBe('affondi-bulgari-al-multipower');
    expect(img('Squat bulgaro')).toBe('affondi-bulgari');
    expect(img('Military press multipower')).toBe('lento-avanti-al-multipower');
    expect(img('Kickback al cavo basso')).toBe('kickback-ai-cavi');
    expect(img('Kickback con manubrio')).toBe('kickback-con-manubrio');
  });
  it('se è ambiguo o diverso, meglio nessuna immagine', () => {
    expect(img('Panca')).toBeNull();
    expect(img('Curl')).toBe('curl-con-bilanciere'); // come "Panca piana": il bilanciere è sottinteso
    expect(img('Lat machine presa ibrida')).toBeNull();
    expect(img('Hyperextension in cifosi')).toBeNull();
    expect(img('Croci')).toBeNull();
  });
  it('ogni altro nome porta a un esercizio della libreria', () => {
    const files = new Set(ESERCIZI_GENERALI.map((e) => nomeFile(e.it)));
    for (const [n, f] of ALTRI_NOMI) expect(files.has(f) || FUORI_LIBRERIA.has(f), `${n} -> ${f}`).toBe(true);
  });
});
