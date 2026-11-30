import { useEffect, useMemo, useState } from 'react';
import { getStoricoScheda, RegistroAllenamento, StoricoScheda } from './api';
import ProgressoChart from './ProgressoChart';
import { riassuntoSerie, testoTempo } from './serie';
import { locale, tr } from './lingua';
import { IntestazioneGiorno, RigaSerie, TabellaSerie } from './VisteSerie';
import { recordPerGiorno, serieRecord, volume } from './calcoloProgressi';

// Pannello del trainer: tutti i dati che il cliente ha registrato su una scheda.
// Due viste: "Per esercizio" (grafico + storico, come lo vede il cliente) e
// "Per allenamento" (giorno per giorno: cosa ha fatto, serie per serie).

type Vista = 'esercizi' | 'allenamenti';

interface Props {
  schedaId: number;
  vistaIniziale?: Vista;
  giornoIniziale?: string; // data (ISO) di un allenamento da aprire subito
  onChiudi: () => void;
}

const chiaveGiorno = (iso: string) => new Date(iso).toDateString();
const dataLunga = (iso: string) =>
  new Date(iso).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const dataCorta = (iso: string) =>
  new Date(iso).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' });
const kg = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 2 });

// Serie di un giorno in tabella: Serie · Peso · Ripetizioni (con la nota del cliente sotto la serie)
function Serie({ serie, record, aTempo = false }: { serie: RegistroAllenamento[]; record?: Set<number>; aTempo?: boolean }) {
  return (
    <TabellaSerie aTempo={aTempo}>
      {serie.map((s, i) => (
        <RigaSerie key={s.id} prima={String(i + 1)} kg={kg(s.pesoUsato)} reps={s.repsFatte} nota={s.nota} record={record?.has(s.id)} aTempo={aTempo} />
      ))}
    </TabellaSerie>
  );
}

export default function StoricoCliente({ schedaId, vistaIniziale = 'esercizi', giornoIniziale, onChiudi }: Props) {
  const [dati, setDati] = useState<StoricoScheda | null>(null);
  const [errore, setErrore] = useState('');
  const [vista, setVista] = useState<Vista>(vistaIniziale);
  const [giornoAperto, setGiornoAperto] = useState<string | null>(giornoIniziale ? chiaveGiorno(giornoIniziale) : null);
  const [tuttiIGiorni, setTuttiIGiorni] = useState<Record<number, boolean>>({});

  useEffect(() => {
    getStoricoScheda(schedaId)
      .then(setDati)
      .catch((err) => setErrore(err instanceof Error ? err.message : tr('Errore nel caricamento dello storico', 'Error loading the history')));
  }, [schedaId]);

  // Chiusura con Esc (da computer) e pagina sotto bloccata mentre il pannello è aperto.
  useEffect(() => {
    const suEsc = (e: KeyboardEvent) => e.key === 'Escape' && onChiudi();
    window.addEventListener('keydown', suEsc);
    const prima = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', suEsc);
      document.body.style.overflow = prima;
    };
  }, [onChiudi]);

  // Vista "per allenamento": un elemento per giorno, dal più recente, con gli esercizi di quel giorno.
  const giorni = useMemo(() => {
    if (!dati) return [];
    const mappa = new Map<string, { data: string; esercizi: { nome: string; serie: RegistroAllenamento[]; aTempo: boolean }[] }>();
    for (const es of dati.esercizi) {
      for (const r of es.registri) {
        const k = chiaveGiorno(r.data);
        if (!mappa.has(k)) mappa.set(k, { data: r.data, esercizi: [] });
        const giorno = mappa.get(k)!;
        let voce = giorno.esercizi.find((x) => x.nome === es.nome);
        if (!voce) {
          voce = { nome: es.nome, serie: [], aTempo: !!es.aTempo };
          giorno.esercizi.push(voce);
        }
        voce.serie.push(r);
      }
    }
    return [...mappa.entries()]
      .map(([chiave, g]) => {
        const tutte = g.esercizi.filter((e) => !e.aTempo).flatMap((e) => e.serie); // i secondi non fanno volume
        return {
          chiave,
          ...g,
          numeroSerie: tutte.length,
          volume: tutte.reduce((acc, s) => acc + s.pesoUsato * s.repsFatte, 0),
        };
      })
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  }, [dati]);

  // Se si arriva da un allenamento, apriamo quel giorno; altrimenti il più recente.
  useEffect(() => {
    if (giorni.length && giornoAperto === null) setGiornoAperto(giorni[0].chiave);
  }, [giorni, giornoAperto]);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-bg" role="dialog" aria-modal="true" aria-labelledby="storico-titolo">
      <div className="sticky top-0 z-10 border-b border-line bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="eyebrow">{tr('Progressi', 'Progress')}{dati ? ` · ${dati.cliente.nome}` : ''}</p>
            <h2 id="storico-titolo" className="truncate text-lg font-extrabold uppercase tracking-tight">
              {dati?.nome ?? tr('Caricamento…', 'Loading…')}
            </h2>
          </div>
          <button type="button" className="btn-secondary shrink-0 px-4" onClick={onChiudi}>
            {tr('Chiudi', 'Close')}
          </button>
        </div>
        <div className="mx-auto flex max-w-4xl gap-2 px-4 pb-3 sm:px-6" role="tablist">
          {(
            [
              ['esercizi', tr('Per esercizio', 'By exercise')],
              ['allenamenti', tr('Per allenamento', 'By workout')],
            ] as [Vista, string][]
          ).map(([v, testo]) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={vista === v}
              onClick={() => setVista(v)}
              className={`min-h-11 flex-1 rounded-xl border px-3 text-sm font-bold transition-colors ${
                vista === v ? 'border-accent-strong bg-accent text-accent-ink' : 'border-line bg-field text-ink hover:border-accent-strong'
              }`}
            >
              {testo}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-4xl space-y-4 px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
        {errore && <p className="alert-error">{errore}</p>}
        {!dati && !errore && <p className="py-10 text-center text-muted">{tr('Carico i dati del cliente…', 'Loading the client’s data…')}</p>}
        {dati && giorni.length === 0 && (
          <p className="empty-state">{tr(`${dati.cliente.nome} non ha ancora registrato serie su questa scheda.`, `${dati.cliente.nome} hasn’t logged any sets on this programme yet.`)}</p>
        )}

        {/* ---------- Per esercizio ---------- */}
        {dati && giorni.length > 0 && vista === 'esercizi' &&
          dati.esercizi.map((es) => {
            // giorni di questo esercizio, dal più recente
            const perGiorno = new Map<string, RegistroAllenamento[]>();
            for (const r of es.registri) {
              const k = chiaveGiorno(r.data);
              perGiorno.set(k, [...(perGiorno.get(k) || []), r]);
            }
            const elenco = [...perGiorno.values()].reverse();
            const mostrati = tuttiIGiorni[es.id] ? elenco : elenco.slice(0, 6);
            const recordSerie = serieRecord(es.registri);
            const recordGiorni = recordPerGiorno(es.registri);
            // a tempo conta chi ha tenuto di più (a parità di peso), altrimenti il peso più alto
            const migliore = es.registri.reduce<RegistroAllenamento | null>(
              (m, r) => (!m || r.pesoUsato > m.pesoUsato || (es.aTempo && r.pesoUsato === m.pesoUsato && r.repsFatte > m.repsFatte) ? r : m),
              null,
            );
            return (
              <article key={es.id} className="card space-y-4">
                <header>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-extrabold tracking-tight">{es.nome}</h3>
                    {es.archiviatoIl && (
                      <span className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted">{tr('tolto dalla scheda', 'removed from the programme')}</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-soft">{tr('Programma', 'Plan')}: {riassuntoSerie(es)}</p>
                  {migliore && (
                    <p className="mt-1 text-sm text-muted">
                      {tr('Record', 'Best')}: <span className="font-bold text-ink">{es.aTempo ? `${migliore.pesoUsato > 0 ? `${kg(migliore.pesoUsato)} kg · ` : ''}${testoTempo(migliore.repsFatte)}` : `${kg(migliore.pesoUsato)} kg × ${migliore.repsFatte}`}</span> ·{' '}
                      {dataCorta(migliore.data)} · {perGiorno.size} {perGiorno.size === 1 ? tr('allenamento', 'workout') : tr('allenamenti', 'workouts')}
                    </p>
                  )}
                </header>
                {es.registri.length === 0 ? (
                  <p className="text-sm text-muted">{tr('Nessuna serie registrata.', 'No sets logged.')}</p>
                ) : (
                  <>
                    <ProgressoChart storico={es.registri} titolo={tr(`Progressi di ${dati.cliente.nome}`, `${dati.cliente.nome}’s progress`)} />
                    <ul className="divide-y divide-line">
                      {mostrati.map((serie) => (
                        <li key={serie[0].id} className="space-y-2 py-3">
                          <IntestazioneGiorno
                            titolo={dataCorta(serie[0].data)}
                            serie={serie.length}
                            volumeKg={volume(serie)}
                            record={recordGiorni.get(chiaveGiorno(serie[0].data)) ?? 0}
                          />
                          <Serie serie={serie} record={recordSerie} aTempo={!!es.aTempo} />
                        </li>
                      ))}
                    </ul>
                    {elenco.length > 6 && (
                      <button
                        type="button"
                        className="btn-link text-sm"
                        onClick={() => setTuttiIGiorni((p) => ({ ...p, [es.id]: !p[es.id] }))}
                      >
                        {tuttiIGiorni[es.id] ? tr('Mostra meno', 'Show less') : tr(`Mostra tutti i ${elenco.length} allenamenti`, `Show all ${elenco.length} workouts`)}
                      </button>
                    )}
                  </>
                )}
              </article>
            );
          })}

        {/* ---------- Per allenamento ---------- */}
        {dati && giorni.length > 0 && vista === 'allenamenti' && (
          <ul className="space-y-3">
            {giorni.map((g) => {
              const aperto = giornoAperto === g.chiave;
              return (
                <li key={g.chiave} className={`card p-0 ${aperto ? 'border-accent-strong' : ''}`}>
                  <button
                    type="button"
                    aria-expanded={aperto}
                    onClick={() => setGiornoAperto(aperto ? '' : g.chiave)}
                    className="flex w-full items-center justify-between gap-3 p-4 text-left sm:p-5"
                  >
                    <div className="min-w-0">
                      <p className="font-bold first-letter:uppercase">{dataLunga(g.data)}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        {g.esercizi.length} {g.esercizi.length === 1 ? tr('esercizio', 'exercise') : tr('esercizi', 'exercises')} · {g.numeroSerie}{' '}
                        {g.numeroSerie === 1 ? tr('serie', 'set') : tr('serie', 'sets')} · {Math.round(g.volume).toLocaleString(locale)} {tr('kg sollevati', 'kg lifted')}
                      </p>
                    </div>
                    <span aria-hidden className="text-muted">{aperto ? '▴' : '▾'}</span>
                  </button>
                  {aperto && (
                    <div className="space-y-4 border-t border-line p-4 sm:p-5">
                      {g.esercizi.map((e) => (
                        <div key={e.nome} className="space-y-2">
                          <p className="font-semibold">{e.nome}</p>
                          <Serie serie={e.serie} aTempo={e.aTempo} />
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
