import { Esercizio } from './api';
import { tr } from './lingua';

// Una singola serie da fare, già "risolta": ripetizioni, recupero e nota giusti.
export interface SerieDaFare {
  numero: number; // 1, 2, 3…
  reps: number | null; // null = "Max" (a cedimento); negli intervalli è il minimo
  repsMax: number | null; // solo per gli intervalli ("6-9" → reps 6, repsMax 9)
  piuMax: boolean; // "+ max" (drop set): fatte le reps, si scala il peso e si continua a cedimento
  rpSecondi: number | null; // "+ rp" (rest-pause): pausa in secondi, poi si riprende con lo stesso peso; nel cluster è la pausa tra le mini-serie
  cluster: number | null; // cluster: quante mini-serie da "reps" ripetizioni ("5+5+5+5" → 4 da 5)
  recuperoSecondi: number;
  nota: string | null;
  aggiunta: boolean; // true = serie aggiunta dal trainer dopo quelle normali
  totale?: number | null; // cluster a totale: reps da raggiungere (reps = il peso di riferimento in RM)
  aTempo?: boolean; // reps e repsMax sono secondi (plank e simili)
}

// ---- Esercizi a tempo: i secondi scritti bene ----
// 45 → "45 s", 75 → "1:15", 600 → "10:00"
export function testoTempo(secondi: number): string {
  if (secondi < 60) return `${secondi} s`;
  return `${Math.floor(secondi / 60)}:${String(secondi % 60).padStart(2, '0')}`;
}
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// Obiettivo: "30-45 s", "0:45-1:30", "1:00", "Max tempo"
export function testoTempoObiettivo(min: number | null | undefined, max?: number | null): string {
  if (min == null) return tr('Max tempo', 'Max time');
  if (max != null && max > min) return max < 60 ? `${min}-${max} s` : `${mmss(min)}-${mmss(max)}`;
  return testoTempo(min);
}
// Una serie fatta: "1:15" se a tempo, altrimenti le reps
export const testoFatto = (n: number, aTempo?: boolean) => (aTempo ? testoTempo(n) : String(n));

// Come mostrare le ripetizioni: "10", "6-9", "Max", con il drop set "6-9 + max",
// con il rest-pause "6-9 + rp 15s" (15 = secondi di pausa), il cluster "5+5+5+5 + pausa 10s".
export function testoReps(reps: number | null | undefined, repsMax?: number | null, piuMax?: boolean, rpSecondi?: number | null, cluster?: number | null): string {
  if (cluster != null && cluster >= 2 && reps != null) return `${Array(cluster).fill(reps).join('+')} + pausa ${rpSecondi ?? RP_PREDEFINITO}s`;
  const base = reps == null ? 'Max' : repsMax != null && repsMax > reps ? `${reps}-${repsMax}` : String(reps);
  if (rpSecondi != null) return `${base} + rp ${rpSecondi}s`;
  return piuMax && reps != null ? `${base} + max` : base;
}

// Ripetizioni totali di un cluster ("5+5+5+5" → 20): è quello che il cliente segna.
export const repsTotali = (s: { reps: number | null; cluster?: number | null }) => (s.reps != null && s.cluster ? s.reps * s.cluster : s.reps);

// Cluster a totale: pausa di base tra le mini-serie (secondi) e somma delle mini-serie ('12+5+4' → [12,5,4]).
export const PAUSA_CLUSTER_TOTALE = 15;
export const leggiMiniSerie = (nota: string | null | undefined): number[] | null =>
  nota && /^\s*\d+(\s*\+\s*\d+)+/.test(nota) ? nota.match(/^\s*\d+(\s*\+\s*\d+)+/)![0].split('+').map((x) => Number(x.trim())) : null;

// Mini-serie di un cluster: da 2 a 10.
export const CLUSTER_MIN = 2;
export const CLUSTER_MAX = 10;

// Pausa del rest-pause (e del cluster): quella scritta, altrimenti 15 secondi.
export const RP_PREDEFINITO = 15;
export const RP_MIN = 5;
export const RP_MAX = 120;

// Spiegazioni brevi delle tecniche, per chi si allena.
export const SPIEGAZIONE_PIU_MAX = () =>
  tr('drop set: finite le ripetizioni, scala il peso e continua fino a cedimento', 'drop set: after these reps, lower the weight and keep going to failure');
export const SPIEGAZIONE_CLUSTER = (miniSerie: number, reps: number, secondi: number) =>
  tr(
    `cluster: ${reps} ripetizioni, pausa ${secondi} secondi, per ${miniSerie} volte con lo stesso peso. Segna le ripetizioni totali (${reps * miniSerie})`,
    `cluster: ${reps} reps, rest ${secondi} seconds, ${miniSerie} times with the same weight. Log the total reps (${reps * miniSerie})`,
  );
export const SPIEGAZIONE_RP = (secondi: number) =>
  tr(
    `rest-pause: arrivato a cedimento fermati ${secondi} secondi e riprendi con lo stesso peso, di nuovo fino a cedimento`,
    `rest-pause: at failure rest ${secondi} seconds, then carry on with the same weight, again to failure`,
  );

// Testo del recupero: "recupero 90s" oppure "nessun recupero" se è 0.
export function testoRecupero(secondi: number): string {
  return secondi > 0 ? tr(`recupero ${secondi}s`, `rest ${secondi}s`) : tr('nessun recupero', 'no rest');
}

// Da testo scritto dal trainer a valore da salvare:
//   "12"         → { reps: 12, repsMax: null }
//   "6-9", "6/9" → { reps: 6,  repsMax: 9 }   (accettiamo anche –, / e spazi)
//   "max"        → { reps: null, repsMax: null }
//   "6-9 + max", "10+max" → come sopra, con piuMax: true (drop set)
//   "6-9 + rp 20", "max + rp" → rest-pause con 20 secondi di pausa (senza numero: 15)
//   "5+5+5+5", "5+5+5+5 + pausa 10" → cluster: 4 mini-serie da 5, 10 secondi di pausa (senza numero: 15)
//   altro        → undefined (non valido; anche "max + max" o una pausa fuori 5-120 s)
export type RepsLette = { reps: number | null; repsMax: number | null; piuMax: boolean; rpSecondi: number | null; cluster: number | null };
export function leggiReps(testo: string): RepsLette | undefined {
  // Cluster: mini-serie tutte uguali separate da "+", con la pausa facoltativa ("+ pausa 10", "+ rp 10")
  const cl = testo.trim().match(/^(\d+(?:\s*\+\s*\d+)+)(?:\s*\+\s*(?:pausa|rp)\s*(\d+)?\s*s?)?$/i);
  if (cl) {
    const parti = cl[1].split('+').map((x) => Number(x.trim()));
    const pausa = cl[2] ? Number(cl[2]) : RP_PREDEFINITO;
    if (parti.length < CLUSTER_MIN || parti.length > CLUSTER_MAX || parti[0] < 1 || parti.some((x) => x !== parti[0])) return undefined;
    if (pausa < RP_MIN || pausa > RP_MAX) return undefined;
    return { reps: parti[0], repsMax: null, piuMax: false, rpSecondi: pausa, cluster: parti.length };
  }
  const r = leggiRepsSemplici(testo);
  return r && { ...r, cluster: null };
}
function leggiRepsSemplici(testo: string): Omit<RepsLette, 'cluster'> | undefined {
  let pulito = testo.trim();
  const dropSet = /\s*\+\s*max$/i.test(pulito);
  if (dropSet) pulito = pulito.replace(/\s*\+\s*max$/i, '').trim();
  let rpSecondi: number | null = null;
  const rp = pulito.match(/\s*\+\s*rp\s*(\d+)?\s*s?$/i);
  if (rp) {
    rpSecondi = rp[1] ? Number(rp[1]) : RP_PREDEFINITO;
    if (rpSecondi < RP_MIN || rpSecondi > RP_MAX) return undefined;
    pulito = pulito.slice(0, rp.index).trim();
  }
  if (dropSet && rpSecondi != null) return undefined; // una tecnica finale sola
  if (/^max$/i.test(pulito)) return dropSet ? undefined : { reps: null, repsMax: null, piuMax: false, rpSecondi };

  const intervallo = pulito.match(/^(\d+)\s*[-–/]\s*(\d+)$/);
  if (intervallo) {
    const min = Number(intervallo[1]);
    const max = Number(intervallo[2]);
    if (min > 0 && max > min) return { reps: min, repsMax: max, piuMax: dropSet, rpSecondi };
    return undefined; // es. "9-6" o "0-5": non ha senso
  }

  const n = Number(pulito);
  return Number.isInteger(n) && n > 0 ? { reps: n, repsMax: null, piuMax: dropSet, rpSecondi } : undefined;
}

// Trasforma un esercizio nell'elenco ordinato delle sue serie:
// prima le serie normali (tutte uguali), poi quelle aggiunte con i loro valori.
// Es. 2 × 10 + una da 15 → [10, 10, 15]
// Sia la vista cliente sia quella trainer usano questa funzione, così contano allo stesso modo.
export function pianoSerie(es: Esercizio): SerieDaFare[] {
  const normali: SerieDaFare[] = Array.from({ length: es.serieTarget }, (_, i) => ({
    numero: i + 1,
    reps: es.repsTarget,
    repsMax: es.repsMax ?? null,
    piuMax: !!es.piuMax,
    rpSecondi: es.rpSecondi ?? null,
    cluster: es.cluster ?? null,
    recuperoSecondi: es.recuperoSecondi,
    nota: null,
    aggiunta: false,
    totale: es.clusterTotale ?? null,
    aTempo: !!es.aTempo,
  }));
  const aggiunte: SerieDaFare[] = (es.serieExtra || []).map((s, i) => ({
    numero: es.serieTarget + i + 1,
    reps: s.reps,
    repsMax: s.repsMax ?? null,
    piuMax: !!s.piuMax,
    rpSecondi: s.rpSecondi ?? null,
    cluster: s.cluster ?? null,
    recuperoSecondi: s.recuperoSecondi,
    nota: s.nota || null,
    aggiunta: true,
    aTempo: !!es.aTempo,
  }));
  return [...normali, ...aggiunte];
}

// Serie uguali una dopo l'altra messe insieme, per mostrare il programma come righe:
// top set 1 × 6-9 + back-off 2 × 8-12 → [{ quante: 1, 6-9 }, { quante: 2, 8-12 }].
// Se tutte le serie sono uguali esce un gruppo solo.
export interface GruppoSerie {
  da: number; // indice della prima serie del gruppo (da 0)
  quante: number;
  serie: SerieDaFare; // la prima del gruppo: le altre sono uguali
}
export function gruppiSerie(piano: SerieDaFare[]): GruppoSerie[] {
  const uguali = (a: SerieDaFare, b: SerieDaFare) =>
    a.reps === b.reps && a.repsMax === b.repsMax && a.piuMax === b.piuMax && a.rpSecondi === b.rpSecondi && a.cluster === b.cluster && a.recuperoSecondi === b.recuperoSecondi && (a.nota ?? '') === (b.nota ?? '');
  const gruppi: GruppoSerie[] = [];
  piano.forEach((s, i) => {
    const ultimo = gruppi[gruppi.length - 1];
    if (ultimo && uguali(ultimo.serie, s)) ultimo.quante++;
    else gruppi.push({ da: i, quante: 1, serie: s });
  });
  return gruppi;
}

// Testo breve: "3 × 10", "2 × 6-9 + 1 × Max", "3 × Max".
export function riassuntoSerie(es: Esercizio): string {
  // EMOM: "EMOM 10 min: 10 × 8 (60 s)"
  if (es.emomSecondi) return `EMOM ${durataEmom(es.serieTarget, es.emomSecondi)}: ${es.serieTarget} × ${es.repsTarget ?? 'Max'} (${es.emomSecondi} s)`;
  // Cluster a totale: "2 × cluster 30 tot (12 RM, pausa 15 s)"
  if (es.clusterTotale) return `${es.serieTarget} × cluster ${es.clusterTotale} tot (${es.repsTarget} RM, ${tr('pausa', 'rest')} ${es.rpSecondi ?? PAUSA_CLUSTER_TOTALE} s)`;
  // A tempo: "3 × 30-45 s" (+ "1 × Max tempo")
  if (es.aTempo)
    return [`${es.serieTarget} × ${testoTempoObiettivo(es.repsTarget, es.repsMax)}`, ...(es.serieExtra || []).map((s) => `1 × ${testoTempoObiettivo(s.reps, s.repsMax)}`)].join(' + ');
  const parti = [`${es.serieTarget} × ${testoReps(es.repsTarget, es.repsMax, es.piuMax, es.rpSecondi, es.cluster)}`];
  for (const s of es.serieExtra || []) parti.push(`1 × ${testoReps(s.reps, s.repsMax, s.piuMax, s.rpSecondi, s.cluster)}`);
  return parti.join(' + ');
}

// EMOM: durata totale ("10 giri ogni 60 s" → "10 min", "15 giri ogni 30 s" → "7:30 min").
export function durataEmom(giri: number, secondi: number): string {
  const tot = giri * secondi;
  const m = Math.floor(tot / 60);
  const s = tot % 60;
  return s ? `${m}:${String(s).padStart(2, '0')} min` : `${m} min`;
}

// "EMOM 10 min · 8 reps ogni 60 s" (Max: "max reps").
export function testoEmom(es: { serieTarget: number; repsTarget: number | null; emomSecondi?: number | null }, lingua: (it: string, en: string) => string): string {
  const secondi = es.emomSecondi ?? 60;
  const reps = es.repsTarget == null ? 'max' : String(es.repsTarget);
  return lingua(
    `EMOM ${durataEmom(es.serieTarget, secondi)} · ${reps} reps ogni ${secondi} s`,
    `EMOM ${durataEmom(es.serieTarget, secondi)} · ${reps} reps every ${secondi} s`,
  );
}

