// Immagini degli esercizi (illustrazioni in public/esercizi/<nome>.webp, circa 10 KB l'una).
// Ci sono solo per gli esercizi della libreria generale: si riconoscono dal nome, in italiano
// o in inglese, senza badare a maiuscole e accenti. Gli esercizi con un nome diverso restano senza.
import { ESERCIZI_GENERALI } from './esercizi-generali';
import { normalizza } from './libreria';

// Il nome del file dal nome italiano: "Piegamenti (push up)" -> "piegamenti-push-up"
export function nomeFile(nomeItaliano: string): string {
  return normalizza(nomeItaliano)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Le immagini già pronte (si aggiungono qui man mano che arrivano)
export const IMMAGINI_PRONTE = new Set<string>([
  'alzate-frontali',
  'alzate-laterali-ai-cavi',
  'alzate-laterali-alla-macchina',
  'alzate-laterali-con-manubri',
  'alzate-posteriori-con-manubri',
  'arnold-press',
  'chest-press',
  'chest-press-inclinata',
  'croci-ai-cavi',
  'croci-ai-cavi-dal-basso',
  'croci-con-manubri',
  'croci-su-panca-inclinata',
  'dip-alle-parallele-per-il-petto',
  'face-pull',
  'hyperextension',
  'lat-machine-avanti',
  'lat-machine-presa-inversa',
  'lat-machine-presa-stretta',
  'lento-avanti-con-bilanciere',
  'lento-avanti-con-manubri',
  'low-row',
  'panca-declinata',
  'panca-inclinata-al-multipower',
  'panca-inclinata-con-bilanciere',
  'panca-inclinata-con-manubri',
  'panca-piana-al-multipower',
  'panca-piana-con-bilanciere',
  'panca-piana-con-manubri',
  'pectoral-machine',
  'piegamenti-push-up',
  'piegamenti-sulle-ginocchia',
  'pulldown-a-braccia-tese',
  'pulley-basso',
  'pullover-ai-cavi',
  'pullover-con-manubrio',
  'rematore-al-t-bar',
  'rematore-alla-macchina',
  'rematore-con-bilanciere',
  'rematore-con-manubrio',
  'scrollate-con-manubri',
  'shoulder-press',
  'stacco-da-terra',
  'trazioni-alla-sbarra',
  'trazioni-assistite',
  'trazioni-presa-inversa',
]);

const perNome = new Map<string, string>();
for (const e of ESERCIZI_GENERALI) {
  const file = nomeFile(e.it);
  perNome.set(normalizza(e.it), file);
  perNome.set(normalizza(e.en), file);
}

// L'indirizzo dell'immagine di un esercizio, o null se non c'è.
export function immagineEsercizio(nome: string): string | null {
  const file = perNome.get(normalizza(nome).replace(/\s+/g, ' '));
  return file && IMMAGINI_PRONTE.has(file) ? `/esercizi/${file}.webp` : null;
}
