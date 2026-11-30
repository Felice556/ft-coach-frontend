import { useEffect, useMemo, useState } from 'react';
import { Esercizio, EsercizioConStorico, getSchede, getSchedeArchiviate, getStoricoScheda, RegistroAllenamento, StoricoScheda } from './api';
import { locale, tr } from './lingua';
import { riassuntoSerie, testoTempo } from './serie';

// Mentre il trainer crea (o modifica) una scheda, vede le schede di prima del cliente con cosa ha fatto:
// pannello affiancato (a destra su computer, dal basso su telefono) e una riga sotto ogni esercizio.

const MAX_SCHEDE = 12; // le più recenti: bastano e non si fanno troppe richieste

// "Chest press " e "chest  press" sono lo stesso esercizio
export const normalizzaNome = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Nome corto della scheda: "Ciclo 1 (sett. 1-6) · Giorno A - Petto" → "Giorno A - Petto"
export const nomeCorto = (nome: string) => nome.split(' · ').pop() || nome;
const lettera = (nome: string) => /Giorno\s+([A-Z])\b/i.exec(nome)?.[1]?.toUpperCase() ?? null;

export interface Andamento {
  volte: number; // in quanti giorni l'ha fatto
  primo: { peso: number; reps: number };
  ultimo: { peso: number; reps: number };
  ultimaVolta: string; // "80×7, 70×10"
  corpoLibero: boolean; // sempre peso 0: si confrontano le reps
  aTempo: boolean; // plank e simili: le "reps" sono secondi
}

// Dalle serie registrate: primo giorno, ultimo giorno e quante volte. null = mai fatto.
export function andamento(registri: RegistroAllenamento[], aTempo = false): Andamento | null {
  if (registri.length === 0) return null;
  const giorni = new Map<string, RegistroAllenamento[]>();
  for (const r of [...registri].sort((a, b) => +new Date(a.data) - +new Date(b.data))) {
    const g = new Date(r.data).toDateString();
    giorni.set(g, [...(giorni.get(g) || []), r]);
  }
  const elenco = [...giorni.values()];
  const corpoLibero = aTempo || registri.every((r) => r.pesoUsato === 0);
  // la serie "migliore" del giorno: più peso (a parità più reps); a corpo libero più reps
  const migliore = (serie: RegistroAllenamento[]) =>
    serie.reduce((m, r) => (corpoLibero ? r.repsFatte > m.repsFatte : r.pesoUsato > m.pesoUsato || (r.pesoUsato === m.pesoUsato && r.repsFatte > m.repsFatte)) ? r : m);
  const p = migliore(elenco[0]);
  const u = migliore(elenco[elenco.length - 1]);
  return {
    volte: elenco.length,
    primo: { peso: p.pesoUsato, reps: p.repsFatte },
    ultimo: { peso: u.pesoUsato, reps: u.repsFatte },
    ultimaVolta: elenco[elenco.length - 1]
      .map((r) => (aTempo ? `${r.pesoUsato > 0 ? `${numero(r.pesoUsato)} kg ` : ''}${testoTempo(r.repsFatte)}` : corpoLibero ? `${r.repsFatte}` : `${numero(r.pesoUsato)}×${r.repsFatte}`))
      .join(', '),
    corpoLibero,
    aTempo,
  };
}

const numero = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString(locale, { maximumFractionDigits: 2 }));

// "70 → 80 kg (+10)" oppure "8 → 10 reps (+2)"
export function testoAndamento(a: Andamento): { testo: string; segno: 'su' | 'giu' | 'fermo' } {
  const da = a.corpoLibero ? a.primo.reps : a.primo.peso;
  const a2 = a.corpoLibero ? a.ultimo.reps : a.ultimo.peso;
  const unita = a.corpoLibero ? 'reps' : 'kg';
  const diff = Math.round((a2 - da) * 100) / 100;
  if (a.aTempo) {
    if (a.volte === 1) return { testo: testoTempo(a2), segno: 'fermo' };
    if (diff === 0) return { testo: tr(`sempre ${testoTempo(a2)}`, `always ${testoTempo(a2)}`), segno: 'fermo' };
    return { testo: `${testoTempo(da)} → ${testoTempo(a2)} (${diff > 0 ? '+' : '−'}${Math.abs(diff)} s)`, segno: diff > 0 ? 'su' : 'giu' };
  }
  if (a.volte === 1) return { testo: a.corpoLibero ? `${a2} reps` : `${numero(a2)} kg × ${a.ultimo.reps}`, segno: 'fermo' };
  if (diff === 0) return { testo: tr(`sempre ${numero(a2)} ${unita}`, `always ${numero(a2)} ${unita}`), segno: 'fermo' };
  return { testo: `${numero(da)} → ${numero(a2)} ${unita} (${diff > 0 ? '+' : ''}${numero(diff)})`, segno: diff > 0 ? 'su' : 'giu' };
}

// Carica le schede del cliente (attive e archiviate) con lo storico, tranne quella che si sta modificando.
export function useSchedePrecedenti(clienteId: number | null, escludi: number | null) {
  const [schede, setSchede] = useState<StoricoScheda[]>([]);
  const [caricamento, setCaricamento] = useState(false);
  useEffect(() => {
    if (!clienteId) {
      setSchede([]);
      return;
    }
    let annullato = false;
    setCaricamento(true);
    (async () => {
      try {
        const [attive, archiviate] = await Promise.all([getSchede(clienteId), getSchedeArchiviate().catch(() => [])]);
        const tutte = [
          ...attive.filter((s) => s.clienteId === clienteId).sort((a, b) => a.nome.localeCompare(b.nome, locale)),
          ...archiviate
            .filter((s) => s.clienteId === clienteId)
            .sort((a, b) => +new Date(b.archiviataIl || b.creataIl) - +new Date(a.archiviataIl || a.creataIl)),
        ].filter((s) => s.id !== escludi).slice(0, MAX_SCHEDE);
        const storici = await Promise.allSettled(tutte.map((s) => getStoricoScheda(s.id)));
        if (!annullato) setSchede(storici.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])));
      } catch {
        if (!annullato) setSchede([]);
      } finally {
        if (!annullato) setCaricamento(false);
      }
    })();
    return () => {
      annullato = true;
    };
  }, [clienteId, escludi]);
  return { schede, caricamento };
}

// L'esercizio con lo stesso nome nella scheda più recente che lo aveva (prima quelle con delle serie registrate).
export function trovaPrecedente(nome: string, schede: StoricoScheda[]): { es: EsercizioConStorico; scheda: StoricoScheda } | null {
  const n = normalizzaNome(nome);
  if (n.length < 3) return null;
  let senzaSerie: { es: EsercizioConStorico; scheda: StoricoScheda } | null = null;
  for (const scheda of schede)
    for (const es of scheda.esercizi)
      if (normalizzaNome(es.nome) === n) {
        if (es.registri.length > 0) return { es, scheda };
        senzaSerie ??= { es, scheda };
      }
  return senzaSerie;
}

function Andamento({ a }: { a: Andamento | null }) {
  if (!a) return <span className="text-muted">{tr('mai registrato', 'never logged')}</span>;
  const t = testoAndamento(a);
  return (
    <span>
      <span className={t.segno === 'su' ? 'font-semibold text-success' : t.segno === 'giu' ? 'font-semibold text-warning' : 'text-soft'}>{t.testo}</span>
      <span className="text-muted">
        {' '}· {tr(`ultima volta ${a.ultimaVolta}`, `last time ${a.ultimaVolta}`)}
        {a.volte > 1 && ` · ${tr(`${a.volte} volte`, `${a.volte} times`)}`}
      </span>
    </span>
  );
}

// Riga sotto l'esercizio dell'editor: come l'aveva fatto prima e dove è arrivato.
export function RigaPrecedente({ nome, schede, onUsa }: { nome: string; schede: StoricoScheda[]; onUsa: (es: Esercizio) => void }) {
  const trovato = useMemo(() => trovaPrecedente(nome, schede), [nome, schede]);
  if (schede.length === 0 || normalizzaNome(nome).length < 3) return null;
  if (!trovato) return <p className="mt-1 text-xs text-muted" data-riga-precedente="nuovo">{tr('Nuovo: non c’era nelle schede di prima', 'New: not in the previous programmes')}</p>;
  const { es, scheda } = trovato;
  return (
    <div className="mt-1.5 rounded-lg bg-accent-soft px-3 py-2 text-xs leading-relaxed text-soft" data-riga-precedente="trovato">
      <span className="font-semibold text-accent-strong">{nomeCorto(scheda.nome)}:</span> {riassuntoSerie(es)} · <Andamento a={andamento(es.registri, !!es.aTempo)} />{' '}
      <button type="button" className="btn-link ml-1 min-h-0 text-xs font-semibold" onClick={() => onUsa(es)}>
        {tr('usa come prima', 'use as before')}
      </button>
    </div>
  );
}

// Il pannello con le schede di prima, giorno per giorno.
export function PannelloSchedaPrecedente({
  schede,
  caricamento,
  onCopia,
  onChiudi,
}: {
  schede: StoricoScheda[];
  caricamento: boolean;
  onCopia: (es: Esercizio) => void;
  onChiudi?: () => void;
}) {
  const [scelta, setScelta] = useState<number | null>(null);
  const [copiato, setCopiato] = useState<number | null>(null);
  const attuale = schede.find((s) => s.id === scelta) ?? schede[0];
  useEffect(() => {
    if (copiato === null) return;
    const t = setTimeout(() => setCopiato(null), 1500);
    return () => clearTimeout(t);
  }, [copiato]);

  const giorni = attuale ? new Set(attuale.esercizi.flatMap((e) => e.registri.map((r) => new Date(r.data).toDateString()))).size : 0;
  const esercizi = attuale ? attuale.esercizi.filter((e) => !e.archiviatoIl || e.registri.length > 0) : [];

  return (
    <div className="space-y-3" data-pannello-precedente>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow mb-0.5">{tr('Per non partire da zero', 'So you don’t start from scratch')}</p>
          <h3 className="text-lg font-black">{tr('Schede di prima', 'Previous programmes')}</h3>
        </div>
        {onChiudi && (
          <button type="button" className="btn-secondary min-h-11 shrink-0 px-4 text-sm" onClick={onChiudi}>
            {tr('Chiudi', 'Close')}
          </button>
        )}
      </div>
      {caricamento && schede.length === 0 && <p className="text-sm text-muted">{tr('Carico le schede del cliente…', 'Loading the client’s programmes…')}</p>}
      {!caricamento && schede.length === 0 && <p className="text-sm text-muted">{tr('Questo cliente non ha ancora altre schede.', 'This client has no other programmes yet.')}</p>}
      {schede.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={tr('Schede di prima', 'Previous programmes')}>
            {schede.map((s) => {
              const l = lettera(s.nome);
              const su = s.id === attuale?.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={su}
                  title={s.nome}
                  onClick={() => setScelta(s.id)}
                  className={`min-h-9 max-w-[11rem] truncate rounded-lg border px-2.5 text-xs font-semibold ${su ? 'border-accent-strong bg-accent text-accent-ink' : 'border-line bg-surface text-soft hover:border-accent-strong'} ${s.archiviataIl && !su ? 'border-dashed' : ''}`}
                >
                  {l ? tr(`Giorno ${l}`, `Day ${l}`) : nomeCorto(s.nome)}
                  {s.archiviataIl && <span className="font-normal"> · {new Date(s.archiviataIl).toLocaleDateString(locale, { month: 'short', year: '2-digit' })}</span>}
                </button>
              );
            })}
          </div>
          {attuale && (
            <div className="rounded-xl border border-line bg-surface p-3">
              <p className="font-bold leading-snug">{attuale.nome}</p>
              <p className="mt-0.5 text-xs text-muted">
                {attuale.archiviataIl
                  ? tr(`Archiviata il ${new Date(attuale.archiviataIl).toLocaleDateString(locale)}`, `Archived on ${new Date(attuale.archiviataIl).toLocaleDateString(locale)}`)
                  : tr('Ancora attiva', 'Still active')}
                {' · '}
                {giorni === 0 ? tr('mai allenata', 'never trained') : giorni === 1 ? tr('fatta 1 volta', 'done once') : tr(`fatta ${giorni} volte`, `done ${giorni} times`)}
              </p>
              <ul className="mt-2 divide-y divide-line">
                {esercizi.map((es) => (
                  <li key={es.id} className="flex items-start justify-between gap-2 py-2">
                    <div className="min-w-0 text-sm">
                      <p className="font-semibold leading-snug">
                        {es.nome}
                        {es.archiviatoIl && <span className="ml-1 text-xs font-normal text-muted">{tr('(tolto)', '(removed)')}</span>}
                      </p>
                      <p className="text-xs text-accent-strong">{riassuntoSerie(es)}</p>
                      <p className="text-xs leading-relaxed">
                        <Andamento a={andamento(es.registri, !!es.aTempo)} />
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost min-h-9 shrink-0 px-2 text-xs"
                      onClick={() => {
                        onCopia(es);
                        setCopiato(es.id);
                      }}
                      aria-label={tr(`Copia ${es.nome} nella nuova scheda`, `Copy ${es.nome} to the new programme`)}
                    >
                      {copiato === es.id ? tr('Copiato ✓', 'Copied ✓') : tr('Copia', 'Copy')}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
