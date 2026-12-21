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
  'ab-wheel',
  'abductor-machine',
  'adductor-machine',
  'affondi-bulgari',
  'affondi-bulgari-al-multipower',
  'affondi-con-manubri',
  'affondi-in-camminata',
  'alzate-frontali',
  'alzate-frontali-ai-cavi',
  'alzate-laterali-ai-cavi',
  'alzate-laterali-alla-macchina',
  'alzate-laterali-con-manubri',
  'alzate-posteriori-ai-cavi',
  'alzate-posteriori-con-manubri',
  'alzate-posteriori-su-panca-inclinata',
  'arnold-press',
  'belt-squat',
  'box-jump',
  'burpees',
  'calf-alla-leg-press',
  'calf-in-piedi',
  'calf-seduto',
  'camminata-in-salita',
  'chest-press',
  'chest-press-inclinata',
  'clean-con-bilanciere',
  'corda-per-saltare',
  'croci-ai-cavi',
  'croci-ai-cavi-dal-basso',
  'croci-con-manubri',
  'croci-su-panca-inclinata',
  'crucifix-ai-cavi',
  'crunch',
  'crunch-ai-cavi',
  'crunch-alla-macchina',
  'crunch-bike',
  'crunch-inverso',
  'crunch-su-panca-declinata',
  'curl-ai-cavi',
  'curl-alla-macchina',
  'curl-alla-panca-scott',
  'curl-alternato-con-manubri',
  'curl-bayesian',
  'curl-con-bilanciere',
  'curl-con-bilanciere-ez',
  'curl-con-manubri',
  'curl-di-concentrazione',
  'curl-su-panca-inclinata',
  'cyclette',
  'dead-bug',
  'dip-alle-parallele',
  'dip-alle-parallele-per-il-petto',
  'dip-su-panca',
  'ellittica',
  'estensioni-sopra-la-testa-ai-cavi',
  'estensioni-sopra-la-testa-con-manubrio',
  'face-pull',
  'farmer-walk',
  'french-press-con-bilanciere-ez',
  'french-press-con-manubri',
  'front-squat',
  'glute-bridge',
  'goblet-squat',
  'hack-squat',
  'hammer-curl',
  'hammer-curl-ai-cavi-con-corda',
  'hammer-curl-incrociato',
  'hip-thrust',
  'hip-thrust-alla-macchina',
  'hollow-body-hold',
  'hyperextension',
  'iliac-pulldown',
  'kettlebell-swing',
  'kickback-ai-cavi',
  'kickback-con-manubrio',
  'lat-machine-avanti',
  'lat-machine-presa-inversa',
  'lat-machine-presa-stretta',
  'leg-curl-sdraiato',
  'leg-curl-seduto',
  'leg-extension',
  'leg-press',
  'leg-press-a-45',
  'lento-avanti-al-multipower',
  'lento-avanti-con-bilanciere',
  'lento-avanti-con-manubri',
  'lento-dietro-al-multipower',
  'low-row',
  'mountain-climber',
  'pallof-press',
  'panca-declinata',
  'panca-inclinata-al-multipower',
  'panca-inclinata-con-bilanciere',
  'panca-inclinata-con-manubri',
  'panca-piana-al-multipower',
  'panca-piana-con-bilanciere',
  'panca-piana-con-manubri',
  'panca-piana-presa-stretta',
  'pectoral-inversa',
  'pectoral-machine',
  'pendulum-squat',
  'piegamenti-a-mani-strette',
  'piegamenti-push-up',
  'piegamenti-sulle-ginocchia',
  'plank',
  'plank-laterale',
  'pulldown-a-braccia-tese',
  'pulley-basso',
  'pullover-ai-cavi',
  'pullover-con-manubrio',
  'push-down-ai-cavi',
  'push-down-con-corda',
  'push-down-presa-inversa',
  'push-down-su-panca-inclinata',
  'rematore-al-t-bar',
  'rematore-alla-macchina',
  'rematore-con-bilanciere',
  'rematore-con-manubri-su-panca-inclinata',
  'rematore-con-manubrio',
  'rematore-su-panca-gomiti-larghi',
  'russian-twist',
  'scrollate-con-bilanciere',
  'scrollate-con-manubri',
  'shoulder-press',
  'slanci-ai-cavi-per-i-glutei',
  'sollevamento-gambe-a-terra',
  'sollevamento-gambe-alla-sbarra',
  'spider-curl',
  'squat-al-multipower',
  'squat-con-bilanciere',
  'stacco-a-gambe-tese',
  'stacco-da-terra',
  'stacco-rumeno',
  'stacco-rumeno-con-manubri',
  'step-up-su-panca',
  'stepper',
  'tapis-roulant',
  'thruster',
  'tirate-al-mento',
  'trazioni-alla-sbarra',
  'trazioni-assistite',
  'trazioni-presa-inversa',
  'tricipiti-alla-macchina',
  'vogatore',
  'wall-ball',
  'y-raise-ai-cavi',
]);

// Immagini di esercizi che non sono nella libreria: si trovano solo coi nomi qui sotto
// Immagini ridisegnate: il numero di versione cambia l'indirizzo, così il browser
// non mostra la vecchia illustrazione rimasta in memoria. Alla prossima modifica: v=3.
export const VERSIONE_IMMAGINE: Record<string, number> = {
  'trazioni-alla-sbarra': 2,
  'chest-press': 2,
  'sollevamento-gambe-a-terra': 2,
  'burpees': 2,
  'clean-con-bilanciere': 2,
  'trazioni-presa-inversa': 2,
  'lento-avanti-al-multipower': 2,
};

export const FUORI_LIBRERIA = new Set<string>([
  'crunch-su-panca-declinata', 'crunch-bike', 'pallof-press',
  'curl-bayesian', 'stacco-rumeno-con-manubri', 'belt-squat', 'iliac-pulldown',
  'hammer-curl-incrociato',
  'crucifix-ai-cavi',
  'push-down-su-panca-inclinata',
  'scrollate-con-bilanciere',
  'rematore-su-panca-gomiti-larghi',
  'rematore-con-manubri-su-panca-inclinata',
  'kickback-ai-cavi',
  'hollow-body-hold',
  'y-raise-ai-cavi',
  'alzate-posteriori-su-panca-inclinata',
  'alzate-frontali-ai-cavi',
  'lento-avanti-al-multipower',
  'affondi-bulgari-al-multipower',
  'alzate-posteriori-ai-cavi',
]);

// Altri modi in cui gli esercizi sono scritti nelle schede, con la loro immagine.
// Solo quando l'immagine mostra davvero lo stesso esercizio: "Pulley" -> pulley basso sì,
// "Stacchi rumeni" col bilanciere e "con manubri" hanno ognuno la sua immagine, "Affondi" da solo no.
export const ALTRI_NOMI: [string, string][] = [
  ['Pectoral machine', 'pectoral-machine'],
  ['Pectoral machine singola', 'pectoral-machine'],
  ['Peck deck', 'pectoral-machine'],
  ['Leg extension singola', 'leg-extension'],
  ['Leg press a 45°', 'leg-press-a-45'],
  ['Leg press a 45° piedi bassi', 'leg-press-a-45'],
  ['Leg press 45°', 'leg-press-a-45'],
  ['Leg press orizzontale', 'leg-press'],
  ['Push down corda', 'push-down-con-corda'],
  ['Push down asta dritta', 'push-down-ai-cavi'],
  ['Push down con asta dritta', 'push-down-ai-cavi'],
  ['Pulldown corda', 'pullover-ai-cavi'],
  ['Pulldown ai cavi con asta dritta', 'pulldown-a-braccia-tese'],
  ['Leg curl sdraiata', 'leg-curl-sdraiato'],
  ['Leg curl seduta', 'leg-curl-seduto'],
  ['Alzate laterali', 'alzate-laterali-con-manubri'],
  ['Alzate laterali manubri', 'alzate-laterali-con-manubri'],
  ['Alzate laterali al macchinario', 'alzate-laterali-alla-macchina'],
  ['Alzate laterali macchinario', 'alzate-laterali-alla-macchina'],
  ['Alzate laterali singole al cavo basso', 'alzate-laterali-ai-cavi'],
  ['Alzate laterali singole', 'alzate-laterali-con-manubri'],
  ['Alzate laterali singole con manubrio', 'alzate-laterali-con-manubri'],
  ['Alzate laterali cavi', 'alzate-laterali-ai-cavi'],
  ['Alzate laterali cavo singolo', 'alzate-laterali-ai-cavi'],
  ['Alzate laterali al cavo', 'alzate-laterali-ai-cavi'],
  ['Alzate frontali con manubri', 'alzate-frontali'],
  ['Alzate frontali alternate con manubri', 'alzate-frontali'],
  ['Pulley', 'pulley-basso'],
  ['Chest press inclinata (hammer chest)', 'chest-press-inclinata'],
  ['Curl EZ', 'curl-con-bilanciere-ez'],
  ['Curl bilanciere EZ', 'curl-con-bilanciere-ez'],
  ['Curl bilanciere', 'curl-con-bilanciere'],
  ['Hammer curl alternato', 'hammer-curl'],
  ['Curl hammer alternato', 'hammer-curl'],
  ['Curl hammer', 'hammer-curl'],
  ['Curl hammer corda', 'hammer-curl-ai-cavi-con-corda'],
  ['Curl panca inclinata 45°', 'curl-su-panca-inclinata'],
  ['Curl su panca inclinata 45°', 'curl-su-panca-inclinata'],
  ['Curl EZ panca Scott', 'curl-alla-panca-scott'],
  ['Curl panca Scott', 'curl-alla-panca-scott'],
  ['Curl machine', 'curl-alla-macchina'],
  ['Curl cavo asta', 'curl-ai-cavi'],
  ['Curl al cavo con asta', 'curl-ai-cavi'],
  ['Curl cavo asta basso', 'curl-ai-cavi'],
  ['Hip thrust con bilanciere', 'hip-thrust'],
  ['Hip thrust con bilanciere (o macchinario)', 'hip-thrust'],
  ['Hip thrust machine', 'hip-thrust-alla-macchina'],
  ['Hip thrust al macchinario', 'hip-thrust-alla-macchina'],
  ['Hip thrust macchinario', 'hip-thrust-alla-macchina'],
  ['Spinte su panca inclinata 30°', 'panca-inclinata-con-manubri'],
  ['Spinte con manubri su panca inclinata', 'panca-inclinata-con-manubri'],
  ['Spinte manubri su panca piana', 'panca-piana-con-manubri'],
  ['Spinte con manubri su panca piana', 'panca-piana-con-manubri'],
  ['Spinte con manubri panca piana', 'panca-piana-con-manubri'],
  ['Panca 45° multipower', 'panca-inclinata-al-multipower'],
  ['Panca inclinata multipower', 'panca-inclinata-al-multipower'],
  ['Affondi con manubrio', 'affondi-con-manubri'],
  ['Affondi manubrio', 'affondi-con-manubri'],
  ['Affondi manubri', 'affondi-con-manubri'],
  ['Squat bulgaro', 'affondi-bulgari'],
  ['Squat bulgaro manubri', 'affondi-bulgari'],
  ['Squat bulgaro con manubri', 'affondi-bulgari'],
  ['Lat machine', 'lat-machine-avanti'],
  ['Lat machine triangolo', 'lat-machine-presa-stretta'],
  ['Lat triangolo', 'lat-machine-presa-stretta'],
  ['Stacchi rumeni', 'stacco-rumeno'],
  ['Stacco rumeno con bilanciere', 'stacco-rumeno'],
  ['T bar macchinario', 'rematore-al-t-bar'],
  ['T bar al macchinario', 'rematore-al-t-bar'],
  ['T bar con appoggio al petto', 'rematore-al-t-bar'],
  ['T bar', 'rematore-al-t-bar'],
  ['Row machine prona', 'rematore-alla-macchina'],
  ['Row machine presa prona', 'rematore-alla-macchina'],
  ['Row machine presa larga', 'rematore-alla-macchina'],
  ['Low row presa prona', 'low-row'],
  ['French press', 'french-press-con-bilanciere-ez'],
  ['French press con bilanciere', 'french-press-con-bilanciere-ez'],
  ['French press bilanciere EZ', 'french-press-con-bilanciere-ez'],
  ['French press manubri', 'french-press-con-manubri'],
  ['Rematore con manubrio singolo', 'rematore-con-manubrio'],
  ['Rematore manubrio', 'rematore-con-manubrio'],
  ['Dips parallele', 'dip-alle-parallele'],
  ['Dips', 'dip-alle-parallele'],
  ['Dips panca', 'dip-su-panca'],
  ['Dips su panca', 'dip-su-panca'],
  ['Crunch ai cavi in ginocchio', 'crunch-ai-cavi'],
  ['Military press', 'lento-avanti-con-bilanciere'],
  ['Military press in piedi', 'lento-avanti-con-bilanciere'],
  ['Posteriori peck fly', 'pectoral-inversa'],
  ['Peck back', 'pectoral-inversa'],
  ['Pec deck inversa', 'pectoral-inversa'],
  ['Trazioni', 'trazioni-alla-sbarra'],
  ['Croci ai cavi bassi', 'croci-ai-cavi-dal-basso'],
  ['Croci ai cavi alti', 'croci-ai-cavi'],
  ['Croci manubri su panca inclinata', 'croci-su-panca-inclinata'],
  ['Croci con manubri su panca inclinata', 'croci-su-panca-inclinata'],
  ['Push ups con ginocchia', 'piegamenti-sulle-ginocchia'],
  ['Push up sulle ginocchia', 'piegamenti-sulle-ginocchia'],
  ['Push up con ginocchia', 'piegamenti-sulle-ginocchia'],
  ['Push up', 'piegamenti-push-up'],
  ['Push ups', 'piegamenti-push-up'],
  ['Piegamenti', 'piegamenti-push-up'],
  ['Estensioni sopra la testa al cavo', 'estensioni-sopra-la-testa-ai-cavi'],
  ['Calf press', 'calf-alla-leg-press'],
  ['Dip machine', 'tricipiti-alla-macchina'],
  ['Dips machine', 'tricipiti-alla-macchina'],
  ['Dips al macchinario', 'tricipiti-alla-macchina'],
  ['Crunch su panca declinata', 'crunch-su-panca-declinata'],
  ['Crunch panca declinata', 'crunch-su-panca-declinata'],
  ['Crunch declinato', 'crunch-su-panca-declinata'],
  ['Crunch bike', 'crunch-bike'],
  ['Bicycle crunch', 'crunch-bike'],
  ['Pallof hold al cavo', 'pallof-press'],
  ['Pallof press', 'pallof-press'],
  ['Pallof hold', 'pallof-press'],
  ['Bayesian curl', 'curl-bayesian'],
  ['Curl bayesian', 'curl-bayesian'],
  ['Bayesian curl al cavo', 'curl-bayesian'],
  ['Stacchi rumeni manubri', 'stacco-rumeno-con-manubri'],
  ['Stacchi rumeni con manubri', 'stacco-rumeno-con-manubri'],
  ['Stacco rumeno con manubri', 'stacco-rumeno-con-manubri'],
  ['Stacco rumeno manubri', 'stacco-rumeno-con-manubri'],
  ['Belt squat', 'belt-squat'],
  ['Iliac pulldown', 'iliac-pulldown'],
  ['Illiac pulldown', 'iliac-pulldown'],
  ['Iliac lat pulldown', 'iliac-pulldown'],
  ['Spinte su panca inclinata', 'panca-inclinata-con-manubri'],
  ['Spinte su panca inclinata 45°', 'panca-inclinata-con-manubri'],
  ['Panca inclinata al multipower 30°', 'panca-inclinata-al-multipower'],
  ['Leg press orizzontale singola', 'leg-press'],
  ['Pulldown asta', 'pulldown-a-braccia-tese'],
  ['Push ups con mani strette', 'piegamenti-a-mani-strette'],
  ['Push up con mani strette', 'piegamenti-a-mani-strette'],
  ['Butterfly', 'pectoral-machine'],
  ['Shrugs', 'scrollate-con-manubri'],
  ['Shrugs con manubri', 'scrollate-con-manubri'],
  ['Pulley singolo', 'pulley-basso'],
  ['Croci ai cavi alti con busto inclinato', 'croci-ai-cavi'],
  ['Distensioni con manubri panca 75°', 'lento-avanti-con-manubri'],
  ['Hammer curl alternato con spalla intraruotata', 'hammer-curl-incrociato'],
  ['Hammer curl incrociato', 'hammer-curl-incrociato'],
  ['Cross body hammer curl', 'hammer-curl-incrociato'],
  ['Crucifix', 'crucifix-ai-cavi'],
  ['Crucifix ai cavi', 'crucifix-ai-cavi'],
  ['Crucifix su panca', 'crucifix-ai-cavi'],
  ['Push down corda su panca 45-50°', 'push-down-su-panca-inclinata'],
  ['Push down corda su panca', 'push-down-su-panca-inclinata'],
  ['Push down su panca inclinata', 'push-down-su-panca-inclinata'],
  ['Shrugs con bilanciere', 'scrollate-con-bilanciere'],
  ['Scrollate con bilanciere', 'scrollate-con-bilanciere'],
  ['Rematore manubri panca 30° gomiti larghi', 'rematore-su-panca-gomiti-larghi'],
  ['Rematore manubri panca 30°', 'rematore-con-manubri-su-panca-inclinata'],
  ['Rematore con manubri su panca inclinata', 'rematore-con-manubri-su-panca-inclinata'],
  ['Chest supported row', 'rematore-con-manubri-su-panca-inclinata'],
  ['Kickback al cavo basso', 'kickback-ai-cavi'],
  ['Kickback al cavo', 'kickback-ai-cavi'],
  ['Kickback ai cavi', 'kickback-ai-cavi'],
  ['Hollow', 'hollow-body-hold'],
  ['Hollow body', 'hollow-body-hold'],
  ['Hollow hold', 'hollow-body-hold'],
  ['Hollow body hold', 'hollow-body-hold'],
  ['Cable Y raises', 'y-raise-ai-cavi'],
  ['Cable Y raise', 'y-raise-ai-cavi'],
  ['Y raise ai cavi', 'y-raise-ai-cavi'],
  ['Alzate posteriori panca 30°', 'alzate-posteriori-su-panca-inclinata'],
  ['Alzate posteriori su panca inclinata', 'alzate-posteriori-su-panca-inclinata'],
  ['Alzate frontali corda', 'alzate-frontali-ai-cavi'],
  ['Alzate frontali al cavo', 'alzate-frontali-ai-cavi'],
  ['Alzate frontali ai cavi', 'alzate-frontali-ai-cavi'],
  ['Military press multipower', 'lento-avanti-al-multipower'],
  ['Lento avanti al multipower', 'lento-avanti-al-multipower'],
  ['Shoulder press multipower', 'lento-avanti-al-multipower'],
  ['Squat bulgaro multipower', 'affondi-bulgari-al-multipower'],
  ['Affondi bulgari al multipower', 'affondi-bulgari-al-multipower'],
  ['Deltoidi posteriori cavi alti', 'alzate-posteriori-ai-cavi'],
  ['Deltoidi posteriori ai cavi', 'alzate-posteriori-ai-cavi'],
  ['Rear delt fly ai cavi', 'alzate-posteriori-ai-cavi'],
];

// Minuscolo, senza accenti, un solo spazio tra le parole
const chiave = (nome: string) => normalizza(nome).replace(/\s+/g, ' ');

const perNome = new Map<string, string>();
for (const e of ESERCIZI_GENERALI) {
  const file = nomeFile(e.it);
  perNome.set(chiave(e.it), file);
  perNome.set(chiave(e.en), file);
}
for (const [nome, file] of ALTRI_NOMI) if (!perNome.has(chiave(nome))) perNome.set(chiave(nome), file);

// --- Nomi simili: errori di battitura, parole in più o in meno, singolare/plurale ---
// "Pancca piana", "Panca piana bilanciere" e "panca piana con il bilanciere" sono tutti
// "Panca piana con bilanciere".
const PAROLE_VUOTE = new Set(['con', 'col', 'il', 'lo', 'la', 'i', 'gli', 'le', 'al', 'allo', 'alla', 'ai', 'agli', 'alle',
  'a', 'su', 'sul', 'sulla', 'sui', 'di', 'del', 'della', 'da', 'in', 'per', 'e', 'the', 'with', 'on', 'of']);

// Le parole importanti, senza la vocale finale: "manubrio" e "manubri" diventano "manubr"
function parole(nome: string): string[] {
  return chiave(nome)
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(' ')
    .filter((p) => p && !PAROLE_VUOTE.has(p))
    .map((p) => (p.length > 3 ? p.replace(/[aeiou]+$/, '') : p));
}

// Se manca solo questa parola si intende la versione classica: "Panca piana" = col bilanciere
const SOTTINTESE = new Set(parole('bilanciere'));

// Due parole sono "uguali" anche con una lettera sbagliata, in più o in meno (solo se lunghe)
function simili(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return a.length - i - j <= 1 && b.length - i - j <= 1;
}

// Ogni parola di "cerca" trova una parola diversa di "in"; restituisce le parole di "in" avanzate, o null
function avanzate(cerca: string[], dentro: string[]): string[] | null {
  const resto = [...dentro];
  for (const p of cerca) {
    const k = resto.findIndex((q) => simili(p, q));
    if (k < 0) return null;
    resto.splice(k, 1);
  }
  return resto;
}

const candidati = [...perNome.entries()].map(([nome, file]) => ({ parole: parole(nome), file }));
const giaCercati = new Map<string, string | null>();

function cercaSimile(nome: string): string | null {
  const mie = parole(nome);
  if (mie.length === 0) return null;
  const uguali = new Set<string>();
  const conSottintese = new Set<string>();
  for (const c of candidati) {
    const resto = avanzate(mie, c.parole);
    if (!resto) continue;
    if (resto.length === 0) uguali.add(c.file);
    else if (resto.every((p) => SOTTINTESE.has(p))) conSottintese.add(c.file);
  }
  // Solo se la risposta è una sola: meglio nessuna immagine che quella sbagliata
  if (uguali.size === 1) return [...uguali][0];
  if (uguali.size === 0 && conSottintese.size === 1) return [...conSottintese][0];
  return null;
}

// L'indirizzo dell'immagine di un esercizio, o null se non c'è.
export function immagineEsercizio(nome: string): string | null {
  const k = chiave(nome);
  let file = perNome.get(k) ?? giaCercati.get(k);
  if (file === undefined) {
    file = cercaSimile(nome);
    giaCercati.set(k, file);
  }
  if (!file || !IMMAGINI_PRONTE.has(file)) return null;
  const v = VERSIONE_IMMAGINE[file];
  return v ? `/esercizi/${file}.webp?v=${v}` : `/esercizi/${file}.webp`;
}
