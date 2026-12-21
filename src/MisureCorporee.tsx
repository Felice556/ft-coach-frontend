import { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { eliminaMisura, getMisure, MisuraCorporea, salvaMisura, TipoMisura } from './api';
import { useColoriTema } from './tema';
import { dataCorta, dataLunga, giornoDi, leggiNumero, numero, oggi } from './misure-formati';
import CalcoloPliche from './CalcoloPliche';
import { tr } from './lingua';

// Sezione "Il tuo corpo": peso corporeo e % di massa grassa, con grafico.
// - Il CLIENTE scrive il proprio peso e vede la massa grassa (la misura il trainer).
// - Il TRAINER scrive la massa grassa del cliente e può scrivere anche il suo peso.

type Ruolo = 'CLIENTE' | 'TRAINER';

interface InfoTipo {
  titolo: string;
  unita: string;
  chiScrive: Ruolo;
  min: number;
  max: number;
  esempio: string;
}

const TIPI: Record<TipoMisura, InfoTipo> = {
  PESO: { titolo: tr('Peso corporeo', 'Body weight'), unita: 'kg', chiScrive: 'CLIENTE', min: 20, max: 350, esempio: tr('es. 72,5', 'e.g. 72.5') },
  MASSA_GRASSA: { titolo: tr('Massa grassa', 'Body fat'), unita: '%', chiScrive: 'TRAINER', min: 2, max: 70, esempio: tr('es. 18,5', 'e.g. 18.5') },
  // Circonferenze in cm: le scrive il trainer (o chi si allena da solo), come la massa grassa
  TORACE: { titolo: tr('Torace', 'Chest'), unita: 'cm', chiScrive: 'TRAINER', min: 50, max: 200, esempio: tr('es. 102,5', 'e.g. 102.5') },
  FIANCHI: { titolo: tr('Fianchi', 'Hips'), unita: 'cm', chiScrive: 'TRAINER', min: 50, max: 200, esempio: tr('es. 96', 'e.g. 96') },
  BICIPITE: { titolo: tr('Bicipite', 'Biceps'), unita: 'cm', chiScrive: 'TRAINER', min: 15, max: 70, esempio: tr('es. 38', 'e.g. 38') },
  COSCIA: { titolo: tr('Coscia', 'Thigh'), unita: 'cm', chiScrive: 'TRAINER', min: 25, max: 120, esempio: tr('es. 58', 'e.g. 58') },
};
const CIRCONFERENZE: TipoMisura[] = ['TORACE', 'FIANCHI', 'BICIPITE', 'COSCIA'];
const ALTRE: TipoMisura[] = ['MASSA_GRASSA', ...CIRCONFERENZE];

function Grafico({ misure, info }: { misure: MisuraCorporea[]; info: InfoTipo }) {
  const COLORI = useColoriTema();
  if (misure.length < 2) {
    return (
      <p className="rounded-xl border border-line bg-surface-2 px-4 py-4 text-sm leading-relaxed text-muted">
        {tr('Il grafico compare dalla seconda misura.', 'The chart appears from the second measurement.')}
      </p>
    );
  }
  const dati = misure.map((m) => ({ data: dataCorta(giornoDi(m.data)), valore: m.valore }));
  // Asse Y con un po' di margine e tacche "tonde", così piccole variazioni si vedono.
  const valori = dati.map((d) => d.valore);
  const escursione = Math.max(...valori) - Math.min(...valori);
  const passo = escursione > 20 ? 5 : escursione > 6 ? 2 : 1;
  const minimoY = Math.max(0, Math.floor((Math.min(...valori) - passo) / passo) * passo);
  const massimoY = Math.ceil((Math.max(...valori) + passo) / passo) * passo;
  const tacche: number[] = [];
  for (let v = minimoY; v <= massimoY; v += passo) tacche.push(v);

  return (
    <div className="rounded-xl border border-line bg-surface px-2 py-4 sm:px-4">
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={dati} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={COLORI.griglia} strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="data" tick={{ fontSize: 12, fill: COLORI.testo }} stroke={COLORI.griglia} tickLine={false} axisLine={false} tickMargin={10} minTickGap={24} />
          <YAxis
            tick={{ fontSize: 12, fill: COLORI.testo }}
            stroke={COLORI.griglia}
            tickLine={false}
            axisLine={false}
            width={40}
            domain={[minimoY, massimoY]}
            ticks={tacche}
          />
          <Tooltip
            cursor={{ stroke: COLORI.testo, strokeDasharray: '3 3' }}
            separator=": "
            formatter={(value: number) => [`${numero(value)} ${info.unita}`, info.titolo]}
            contentStyle={{
              background: COLORI.tooltip,
              border: `1px solid ${COLORI.griglia}`,
              borderRadius: 12,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
              padding: '10px 14px',
              fontSize: 13,
              color: COLORI.inchiostro,
            }}
            labelStyle={{ color: COLORI.testo }}
            itemStyle={{ color: COLORI.inchiostro }}
          />
          <Line
            type="monotone"
            dataKey="valore"
            isAnimationActive={false}
            stroke={COLORI.linea}
            strokeWidth={3}
            dot={{ r: 4, fill: COLORI.linea, stroke: COLORI.sfondo, strokeWidth: 2 }}
            activeDot={{ r: 6, fill: COLORI.linea, stroke: COLORI.sfondo, strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// Riga dello storico, con "Elimina" che chiede conferma (secondo tocco) prima di cancellare.
function RigaMisura({ misura, info, modificabile, onElimina }: { misura: MisuraCorporea; info: InfoTipo; modificabile: boolean; onElimina: () => Promise<void> }) {
  const [conferma, setConferma] = useState(false);
  const [inCorso, setInCorso] = useState(false);
  useEffect(() => {
    if (!conferma) return;
    const t = setTimeout(() => setConferma(false), 4000);
    return () => clearTimeout(t);
  }, [conferma]);

  return (
    <li className="flex min-h-12 items-center justify-between gap-3 py-2">
      <span className="text-sm text-muted tabular-nums">{dataLunga(giornoDi(misura.data))}</span>
      <span className="flex items-center gap-3">
        <span className="font-bold tabular-nums">
          {numero(misura.valore)} {info.unita}
        </span>
        {modificabile && (
          <button
            type="button"
            disabled={inCorso}
            className={conferma ? 'btn-danger min-h-10 px-3 text-xs' : 'btn-ghost min-h-10 px-3 text-xs'}
            aria-label={
              conferma
                ? tr('Conferma eliminazione', 'Confirm deletion')
                : tr(`Elimina la misura del ${dataLunga(giornoDi(misura.data))}`, `Delete the measurement of ${dataLunga(giornoDi(misura.data))}`)
            }
            onClick={async () => {
              if (!conferma) return setConferma(true);
              setInCorso(true);
              try {
                await onElimina();
              } finally {
                setInCorso(false);
                setConferma(false);
              }
            }}
          >
            {conferma ? tr('Sicuro?', 'Sure?') : tr('Elimina', 'Delete')}
          </button>
        )}
      </span>
    </li>
  );
}

function SchedaMisura({
  tipo,
  misure,
  ruolo,
  clienteId,
  nomeCliente,
  pesoAttuale,
  autonomo,
  onCambiate,
}: {
  tipo: TipoMisura;
  misure: MisuraCorporea[];
  ruolo: Ruolo;
  clienteId?: number;
  nomeCliente?: string;
  pesoAttuale?: number | null; // ultimo peso del cliente: serve alla plicometria
  autonomo?: boolean; // si allena da solo: inserisce anche la sua massa grassa
  onCambiate: (nuove: MisuraCorporea[]) => void;
}) {
  const info = TIPI[tipo];
  // il peso lo scrive il cliente, ma anche il trainer (es. pesato in palestra)
  const modificabile = ruolo === info.chiScrive || (!!autonomo && tipo !== 'PESO') || (tipo === 'PESO' && ruolo === 'TRAINER');
  const [valore, setValore] = useState('');
  const [giorno, setGiorno] = useState(oggi);
  const [errore, setErrore] = useState('');
  const [salvato, setSalvato] = useState(false);
  const [inInvio, setInInvio] = useState(false);
  const [tutte, setTutte] = useState(false);
  // Finestra della plicometria (solo trainer, solo massa grassa)
  const [plicheAperte, setPlicheAperte] = useState(false);

  const ultima = misure[misure.length - 1];
  const prima = misure[0];
  const differenza = ultima && prima && ultima !== prima ? ultima.valore - prima.valore : null;
  const giaPresente = misure.find((m) => giornoDi(m.data) === giorno);
  const recenti = [...misure].reverse();
  const poche = ruolo === 'CLIENTE' ? 3 : 5;
  const mostrate = tutte ? recenti : recenti.slice(0, poche);
  // Il cliente di solito scrive la misura di oggi: la data compare solo se serve un altro giorno.
  const [altroGiorno, setAltroGiorno] = useState(ruolo === 'TRAINER');

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    await salvaValore(leggiNumero(valore));
  }

  async function salvaValore(n: number | null) {
    if (inInvio) return;
    setErrore('');
    setSalvato(false);
    if (n === null || n < info.min || n > info.max) {
      setErrore(tr(`Scrivi un valore tra ${info.min} e ${info.max} ${info.unita} (${info.esempio})`, `Enter a value between ${info.min} and ${info.max} ${info.unita} (${info.esempio})`));
      return;
    }
    if (!giorno || giorno > oggi()) {
      setErrore(tr('Scegli una data non nel futuro', 'Choose a date that isn’t in the future'));
      return;
    }
    setInInvio(true);
    try {
      const salvata = await salvaMisura(tipo, n, giorno, ruolo === 'TRAINER' ? clienteId : undefined);
      const altre = misure.filter((m) => m.id !== salvata.id);
      onCambiate([...altre, salvata].sort((a, b) => a.data.localeCompare(b.data)));
      setValore('');
      setGiorno(oggi());
      setAltroGiorno(ruolo === 'TRAINER');
      setSalvato(true);
      setTimeout(() => setSalvato(false), 2500);
    } catch (err) {
      setErrore(err instanceof Error ? err.message : tr('Errore nel salvataggio, riprova', 'Error saving, try again'));
    } finally {
      setInInvio(false);
    }
  }

  const idCampo = `misura-${tipo}`;
  const tastoSalva = (classi: string) => (
    <button type="submit" className={`btn-primary ${classi}`} disabled={inInvio}>
      {inInvio ? tr('Salvo…', 'Saving…') : salvato ? tr('Salvato ✓', 'Saved ✓') : giaPresente ? tr('Correggi', 'Correct') : tr('Salva', 'Save')}
    </button>
  );
  return (
    <article className="card space-y-4">
      {plicheAperte && clienteId !== undefined && (
        <CalcoloPliche
          clienteId={clienteId}
          nomeCliente={nomeCliente}
          pesoAttuale={pesoAttuale ?? null}
          onChiudi={() => setPlicheAperte(false)}
          onUsa={(grasso) => {
            // Si salva subito, nel giorno scelto nel modulo (di solito oggi).
            setPlicheAperte(false);
            setValore(String(grasso).replace('.', ','));
            void salvaValore(grasso);
          }}
        />
      )}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold tracking-tight">{info.titolo}</h3>
          {ultima ? (
            <p className="mt-1 text-3xl font-black tabular-nums text-accent-strong">
              {numero(ultima.valore)}
              <span className="text-lg font-bold"> {info.unita}</span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">{tr('Nessuna misura ancora.', 'No measurements yet.')}</p>
          )}
        </div>
        {ultima && (
          <div className="text-right text-xs text-muted">
            <p>{tr('ultima', 'latest')}: {dataLunga(giornoDi(ultima.data))}</p>
            {differenza !== null && (
              <p className="mt-0.5 font-semibold text-soft tabular-nums">
                {differenza > 0 ? '+' : differenza < 0 ? '−' : '±'}
                {numero(Math.abs(differenza))} {info.unita} {tr('dal', 'since')} {dataCorta(giornoDi(prima.data))}
              </p>
            )}
          </div>
        )}
      </header>

      {(ruolo === 'TRAINER' || misure.length > 0) && <Grafico misure={misure} info={info} />}

      {modificabile ? (
        <form onSubmit={salva} className="space-y-3" noValidate>
          <div className={altroGiorno ? 'grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3' : 'grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2'}>
            <div>
              <label htmlFor={idCampo} className="label">
                {tipo === 'PESO' ? tr('Peso (kg)', 'Weight (kg)') : tipo === 'MASSA_GRASSA' ? tr('Grasso (%)', 'Fat (%)') : `${info.titolo} (cm)`}
              </label>
              <input
                id={idCampo}
                className="input tabular-nums"
                inputMode="decimal"
                autoComplete="off"
                placeholder={info.esempio}
                value={valore}
                maxLength={6}
                onChange={(e) => {
                  setValore(e.target.value);
                  setErrore('');
                }}
              />
            </div>
            {!altroGiorno && tastoSalva('min-h-12 px-5 text-base')}
            {altroGiorno && <div>
              <label htmlFor={`${idCampo}-data`} className="label">{tr('Giorno', 'Day')}</label>
              <input
                id={`${idCampo}-data`}
                type="date"
                className="input min-w-0 px-3"
                value={giorno}
                max={oggi()}
                onChange={(e) => setGiorno(e.target.value)}
              />
            </div>}
          </div>
          {giaPresente && (
            <p className="text-xs text-muted">
              {tr(
                `Il ${dataLunga(giorno)} c’è già ${numero(giaPresente.valore)} ${info.unita}: salvando lo correggi.`,
                `There’s already ${numero(giaPresente.valore)} ${info.unita} on ${dataLunga(giorno)}: saving will correct it.`,
              )}
            </p>
          )}
          {errore && <p className="alert-error">{errore}</p>}
          {altroGiorno && tastoSalva('min-h-12 w-full')}
          {ruolo === 'CLIENTE' && (
            <button type="button" className="btn-link min-h-11 text-sm" onClick={() => { setAltroGiorno(!altroGiorno); setGiorno(oggi()); setErrore(''); }}>
              {altroGiorno ? tr('Torna a oggi', 'Back to today') : tr('Segna un altro giorno', 'Log another day')}
            </button>
          )}
          {tipo === 'MASSA_GRASSA' && ruolo === 'TRAINER' && clienteId !== undefined && (
            <button type="button" className="btn-secondary min-h-12 w-full" onClick={() => setPlicheAperte(true)}>
              {tr('Calcola con le pliche', 'Calculate from skinfolds')}
            </button>
          )}
        </form>
      ) : (
        <p className="text-xs text-muted">
          {tipo === 'PESO'
            ? nomeCliente
              ? tr(`Il peso lo inserisce ${nomeCliente} dalla sua app.`, `${nomeCliente} enters their weight from their app.`)
              : tr('Il peso lo inserisce il cliente dalla sua app.', 'The client enters their weight from their app.')
            : tr('La misura il tuo trainer.', 'Your trainer measures it.')}
        </p>
      )}

      {misure.length > (ruolo === 'CLIENTE' && !modificabile ? 1 : 0) && (
        <div>
          <p className="label">{tr('Storico', 'History')}</p>
          <ul className="divide-y divide-line">
            {mostrate.map((m) => (
              <RigaMisura
                key={m.id}
                misura={m}
                info={info}
                modificabile={modificabile}
                onElimina={async () => {
                  try {
                    await eliminaMisura(m.id);
                    onCambiate(misure.filter((x) => x.id !== m.id));
                  } catch (err) {
                    setErrore(err instanceof Error ? err.message : tr('Errore, riprova', 'Error, try again'));
                  }
                }}
              />
            ))}
          </ul>
          {recenti.length > poche && (
            <button type="button" className="btn-link mt-2 text-sm" onClick={() => setTutte(!tutte)}>
              {tutte ? tr('Mostra meno', 'Show less') : tr(`Mostra tutte (${recenti.length})`, `Show all (${recenti.length})`)}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export default function MisureCorporee({ ruolo, clienteId, nomeCliente, autonomo }: { ruolo: Ruolo; clienteId?: number; nomeCliente?: string; autonomo?: boolean }) {
  const [misure, setMisure] = useState<MisuraCorporea[] | null>(null);
  const [errore, setErrore] = useState('');

  useEffect(() => {
    let annullato = false;
    setMisure(null);
    setErrore('');
    getMisure(ruolo === 'TRAINER' ? clienteId : undefined)
      .then((m) => !annullato && setMisure(m))
      .catch((err) => !annullato && setErrore(err instanceof Error ? err.message : tr('Errore nel caricamento delle misure', 'Error loading measurements')));
    return () => {
      annullato = true;
    };
  }, [ruolo, clienteId]);

  // Cliente: massa grassa e circonferenze sono caselle; toccandone una si aprono grafico e storico.
  const [aperta, setAperta] = useState<TipoMisura | null>(null);
  const perTipo = (tipo: TipoMisura) => (misure ?? []).filter((m) => m.tipo === tipo);
  const aggiorna = (tipo: TipoMisura) => (nuove: MisuraCorporea[]) =>
    setMisure((prima) => [...(prima ?? []).filter((m) => m.tipo !== tipo), ...nuove]);

  return (
    <section id="corpo" className="scroll-mt-24 space-y-4" aria-labelledby="corpo-titolo">
      <div>
        {ruolo === 'TRAINER' && <p className="eyebrow mb-1">{tr('Corpo', 'Body')} · {nomeCliente ?? ''}</p>}
        <h2 id="corpo-titolo" className={ruolo === 'TRAINER' ? 'section-title' : 'text-3xl leading-tight font-extrabold sm:text-4xl'}>
          {ruolo === 'TRAINER' ? tr('Peso, massa grassa e circonferenze', 'Weight, body fat and circumferences') : tr('Il tuo corpo', 'Your body')}
        </h2>
      </div>
      {errore && <p className="alert-error">{errore}</p>}
      {!misure && !errore && <p className="py-6 text-center text-sm text-muted">{tr('Carico le misure…', 'Loading measurements…')}</p>}
      {misure && ruolo === 'CLIENTE' && (
        <div className="grid items-start gap-4 md:grid-cols-2">
          <SchedaMisura tipo="PESO" misure={perTipo('PESO')} ruolo={ruolo} autonomo={autonomo} onCambiate={aggiorna('PESO')} />
          <div className="space-y-3">
            <h3 className="text-lg font-extrabold tracking-tight">{tr('Le altre misure', 'Other measurements')}</h3>
            <div className="grid grid-cols-2 gap-3">
              {ALTRE.map((tipo) => {
                const m = perTipo(tipo);
                const ultima = m.at(-1);
                const diff = ultima && m.length > 1 ? ultima.valore - m[0].valore : null;
                return (
                  <button
                    key={tipo}
                    type="button"
                    aria-expanded={aperta === tipo}
                    onClick={() => {
                      setAperta(aperta === tipo ? null : tipo);
                      // dopo il render: la misura aperta sta sotto le caselle, la portiamo in vista
                      if (aperta !== tipo) setTimeout(() => document.getElementById('misura-aperta')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
                    }}
                    className={`flex min-h-24 flex-col items-start rounded-2xl border bg-surface p-4 text-left transition-colors hover:border-accent-strong ${aperta === tipo ? 'border-accent-strong' : 'border-line'}`}
                  >
                    <span className="block text-sm text-muted">{TIPI[tipo].titolo}</span>
                    <span className="mt-0.5 block text-2xl font-extrabold tabular-nums">
                      {ultima ? numero(ultima.valore) : '—'}
                      {ultima && <span className="text-sm font-semibold text-muted"> {TIPI[tipo].unita}</span>}
                    </span>
                    {diff !== null && (
                      <span className="block text-xs text-muted tabular-nums">
                        {diff > 0 ? '+' : diff < 0 ? '−' : '±'}
                        {numero(Math.abs(diff))} {tr('dal', 'since')} {dataCorta(giornoDi(m[0].data))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {aperta && (
              <div id="misura-aperta" className="scroll-mt-20">
                <SchedaMisura key={aperta} tipo={aperta} misure={perTipo(aperta)} ruolo={ruolo} autonomo={autonomo} onCambiate={aggiorna(aperta)} />
              </div>
            )}
            {!aperta && (
              <p className="text-xs text-muted">
                {autonomo ? tr('Tocca una misura per aggiornarla e vedere come è cambiata.', 'Tap a measurement to update it and see how it changed.') : tr('Le prende il tuo trainer. Toccane una per vedere come è cambiata.', 'Your trainer takes them. Tap one to see how it changed.')}
              </p>
            )}
          </div>
        </div>
      )}
      {misure && ruolo === 'TRAINER' && (
        <div className="grid gap-4 md:grid-cols-2">
          {(['PESO', 'MASSA_GRASSA'] as TipoMisura[]).map((tipo) => (
            <SchedaMisura
              key={tipo}
              tipo={tipo}
              misure={perTipo(tipo)}
              ruolo={ruolo}
              clienteId={clienteId}
              nomeCliente={nomeCliente}
              pesoAttuale={perTipo('PESO').at(-1)?.valore ?? null}
              autonomo={autonomo}
              onCambiate={aggiorna(tipo)}
            />
          ))}
        </div>
      )}
      {misure && ruolo === 'TRAINER' && (
        <div className="space-y-3 pt-2">
          <h3 className="text-lg font-extrabold tracking-tight">{tr('Circonferenze', 'Circumferences')}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {CIRCONFERENZE.map((tipo) => (
              <SchedaMisura
                key={tipo}
                tipo={tipo}
                misure={perTipo(tipo)}
                ruolo={ruolo}
                clienteId={clienteId}
                nomeCliente={nomeCliente}
                autonomo={autonomo}
                onCambiate={aggiorna(tipo)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
