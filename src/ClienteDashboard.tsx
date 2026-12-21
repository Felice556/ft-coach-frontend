import { Fragment, Suspense, useEffect, useRef, useState } from 'react';
import {
  getSchede,
  registraAllenamento,
  getStorico,
  modificaSerie,
  eliminaSerie,
  getSessioni,
  getDiario,
  getMe,
  getAvvisiProgrammi,
  archiviaScheda,
  ripristinaScheda,
  getSchedeArchiviate,
  Me,
  completaAllenamento,
  salvaFeedback,
  SessioneAllenamento,
  Scheda,
  Esercizio,
  RegistroAllenamento,
} from './api';
import { AnteprimaEsercizi, Freccia, RigaSettimana, SerieInRiga, serieSemplici } from './PezziCliente';
import { prossimaScheda, settimana } from './prossimaScheda';
import { registraUnaVolta, SerieInSospeso } from './serieUnaVolta';
import { recordPerGiorno, seriePerGiorno, serieRecord, ultimaVoltaMigliore, volume as volumeSerie } from './calcoloProgressi';
import { CelleSerie, colonneSerie, ElencoSerie, IntestazioneGiorno, recuperoInGrande, TabellaSerie, TessereEsercizio } from './VisteSerie';
import { caricaDopo, InCaricamento } from './caricaDopo';
import { IconaVolume } from './ImpostazioneVolume';
import type { Schermo } from './App';
import CardioPassi from './CardioPassi';
import DiarioAlimentare from './DiarioAlimentare';
import ProgrammiInArrivo from './ProgrammiInArrivo';
import { SceltaFatica } from './Fatica';
import { gruppiCollegati, prossimoPasso, sigla } from './collegamenti';
import { DomandaNotifica } from './AvvisoRecupero';
import { annullaAvviso, programmaAvviso } from './notifiche';
import { noteUltimoAllenamento } from './noteSerie';
import { MiniaturaEsercizio } from './ImmagineEsercizio';
import { leggiMiniSerie, pianoSerie, repsTotali, testoReps, testoRecupero, testoTempo, testoTempoObiettivo, riassuntoSerie, SerieDaFare } from './serie';
import { CampoTempo } from './TempoSerie';
import { PannelloClusterTotale } from './ClusterTotale';
import { ChiediGuardaNote, quandoBreve } from './RichiestaNote';
import { NotaSchedeCliente } from './NotaSchede';
import {
  impostaSuono,
  impostaVolume,
  leggiVolume,
  provaSuono,
  sbloccaAudio,
  suonoAttivo,
  suonoConteggio,
  suonoFine,
  tieniSchermoAcceso,
} from './suono';
import { locale, tr } from './lingua';
import { BarraSezioni, ICONE, ricordaSezione, useIndirizzo, VoceSezione } from './Sezioni';

// Grafici e storici: si scaricano in sottofondo dopo la prima pagina, che così si apre prima.
const ProgressoChart = caricaDopo(() => import('./ProgressoChart'));
const StoricoPesi = caricaDopo(() => import('./StoricoPesi'));
const MisureCorporee = caricaDopo(() => import('./MisureCorporee'));
// Solo per chi si allena da solo
const EditorSchedaPersonale = caricaDopo(() => import('./EditorSchedaPersonale'));

// Sezioni dell'area cliente: la principale è l'allenamento.
// "Programmi" (in arrivo) c'è solo per chi si allena da solo: i clienti di un trainer non la vedono.
type SezioneCliente = 'allenamento' | 'cardio' | 'diario' | 'corpo' | 'programmi';
const SEZIONI_CLIENTE: SezioneCliente[] = ['allenamento', 'cardio', 'diario', 'corpo', 'programmi'];
const CHIAVE_SEZIONE = 'sezioneCliente';
const CHIAVE_DIARIO_VISTO = 'diarioVistoIl'; // ultima volta che il cliente ha aperto il diario

// Valore di partenza del campo reps per una serie: il numero se è fisso,
// vuoto se è "Max", un intervallo (6-9) o un drop set (+ max): lì il cliente scrive quante ne ha fatte davvero.
// Nel cluster le ripetizioni totali (5+5+5+5 → 20).
function repsDiPartenza(serie: SerieDaFare | undefined): string {
  if (serie?.cluster && serie.reps != null) return String(serie.reps * serie.cluster);
  if (!serie || serie.reps == null || serie.repsMax != null || serie.piuMax || serie.rpSecondi != null) return '';
  return String(serie.reps);
}

// ---------- Piccole utility ----------

// Sulla tastiera italiana del telefono il decimale è la virgola: "62,5" (in inglese il punto: "62.5").
// Number("62,5") darebbe NaN, quindi normalizziamo prima di convertire.
function leggiNumero(testo: string): number {
  return Number(testo.replace(',', '.'));
}

function scriviNumero(n: number): string {
  return n.toLocaleString(locale, { maximumFractionDigits: 2, useGrouping: false });
}

// Controllo comune per peso e ripetizioni: il peso può essere 0 (corpo libero)
// ma il campo non può restare vuoto; le ripetizioni devono essere almeno 1.
function valoriValidi(testoKg: string, testoReps: string): boolean {
  if (!testoKg.trim() || !testoReps.trim()) return false;
  const kg = leggiNumero(testoKg);
  const reps = leggiNumero(testoReps);
  // Tetto a 1000 come sul server: un "25000" digitato per sbaglio non finisce nei grafici.
  return !Number.isNaN(kg) && kg >= 0 && kg <= 1000 && Number.isInteger(reps) && reps >= 1 && reps <= 1000;
}

function eOggi(dataIso: string): boolean {
  return new Date(dataIso).toDateString() === new Date().toDateString();
}

// Cluster a totale: le mini-serie dell'ultimo allenamento (per la serie che sta per fare) e,
// se oggi ha appena chiuso una serie, come è andata rispetto alla volta scorsa.
function volteScorsaCluster(storico: RegistroAllenamento[], fatteOggi: number) {
  const giorni = new Map<string, RegistroAllenamento[]>();
  for (const x of storico) {
    if (eOggi(x.data) || !leggiMiniSerie(x.nota)) continue;
    const giorno = new Date(x.data).toDateString();
    giorni.set(giorno, [...(giorni.get(giorno) || []), x]);
  }
  const ultimoGiorno = [...giorni.values()].sort((a, b) => +new Date(b[0].data) - +new Date(a[0].data))[0] || [];
  ultimoGiorno.sort((a, b) => +new Date(a.data) - +new Date(b.data));
  const serieDi = (i: number) => {
    const x = ultimoGiorno[Math.min(i, ultimoGiorno.length - 1)];
    return x ? { mini: leggiMiniSerie(x.nota)!, peso: x.pesoUsato } : null;
  };
  const scorsa = serieDi(fatteOggi);
  let esito: string | null = null;
  const diOggi = storico.filter((x) => eOggi(x.data));
  const appena = fatteOggi > 0 ? leggiMiniSerie(diOggi[fatteOggi - 1]?.nota) : null;
  if (appena) {
    const prima = serieDi(fatteOggi - 1);
    const n = appena.length;
    const diff = prima ? prima.mini.length - n : 0;
    const confronto = !prima || diff === 0
      ? ''
      : diff > 0
        ? tr(diff === 1 ? ', una in meno della volta scorsa' : `, ${diff} in meno della volta scorsa`, diff === 1 ? ', one fewer than last time' : `, ${diff} fewer than last time`)
        : tr(-diff === 1 ? ', una in più della volta scorsa' : `, ${-diff} in più della volta scorsa`, -diff === 1 ? ', one more than last time' : `, ${-diff} more than last time`);
    esito = tr(`Fatto in ${n} mini-serie${confronto}.`, `Done in ${n} mini-sets${confronto}.`);
    if (n <= 3) esito += ' ' + tr('Con 3 o meno, la prossima volta prova ad alzare il peso.', 'With 3 or fewer, try a heavier weight next time.');
  }
  return { scorsa, esito };
}

// "recupero 2 min", "recupero 1:30 min", "recupero 45 s"
function recuperoBreve(secondi: number): string {
  if (secondi <= 0) return testoRecupero(secondi);
  const { valore, unita } = recuperoInGrande(secondi);
  return tr(`recupero ${valore} ${unita}`, `rest ${valore} ${unita}`);
}

function formattaTempo(secondi: number): string {
  const m = Math.floor(secondi / 60);
  const s = secondi % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ---------- Stepper: campo numerico con − / + grandi, comodo col pollice ----------

interface StepperProps {
  etichetta: string;
  valore: string;
  passo: number;
  minimo: number;
  decimali: boolean;
  segnaposto?: string; // testo grigio quando il campo è vuoto (es. "Max")
  compatto?: boolean; // versione più stretta, per la correzione dentro una riga
  onChange: (valore: string) => void;
}

function Stepper({
  etichetta,
  valore,
  passo,
  minimo,
  decimali,
  compatto = false,
  segnaposto = '0',
  onChange,
}: StepperProps) {
  // Bottoni − / + più stretti sui telefoni piccoli: lo spazio serve al numero (es. 102,5 kg).
  const larghezzaBottone = compatto ? 'w-9' : 'w-9 min-[380px]:w-10 sm:w-12';
  function cambia(delta: number) {
    const attuale = leggiNumero(valore) || 0;
    onChange(scriviNumero(Math.max(minimo, attuale + delta)));
  }

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-field transition focus-within:border-accent-strong focus-within:ring-2 focus-within:ring-accent-strong/15">
      <span className="block pt-2 text-center text-xs font-medium text-muted">{etichetta}</span>
      <div className="flex items-stretch">
        <button
          type="button"
          aria-label={tr(`Diminuisci ${etichetta}`, `Decrease ${etichetta}`)}
          className={`${larghezzaBottone} shrink-0 text-2xl font-medium text-soft transition hover:bg-surface-2 active:bg-accent-soft`}
          onClick={() => cambia(-passo)}
        >
          −
        </button>
        <input
          // inputMode sceglie la tastiera del telefono: numerica con virgola per i kg,
          // solo cifre per le ripetizioni.
          inputMode={decimali ? 'decimal' : 'numeric'}
          aria-label={etichetta}
          className={`w-full min-w-0 bg-transparent px-0 text-center font-bold tracking-tight tabular-nums text-ink outline-none ${compatto ? 'min-h-11 text-lg' : `min-h-13 ${(valore || segnaposto).length > 4 ? 'text-[clamp(1.05rem,5vw,1.5rem)]' : 'text-[clamp(1.25rem,7vw,1.75rem)]'}`}`}
          value={valore}
          placeholder={segnaposto}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          aria-label={tr(`Aumenta ${etichetta}`, `Increase ${etichetta}`)}
          className={`${larghezzaBottone} shrink-0 text-2xl font-medium text-soft transition hover:bg-surface-2 active:bg-accent-soft`}
          onClick={() => cambia(passo)}
        >
          +
        </button>
      </div>
    </div>
  );
}

// ---------- Una serie registrata, correggibile o eliminabile ----------

interface SerieRigaProps {
  serie: RegistroAllenamento;
  etichetta: string; // "Serie 2" per oggi, oppure la data nei progressi (per lettori di schermo e modifica)
  prima: string; // cosa scrivere nella prima colonna della tabella: "2" oppure "26/10"
  record?: boolean; // serie che ha battuto il proprio meglio: numero dorato e stella
  onModificata: (nuova: RegistroAllenamento) => void;
  onEliminata: (id: number) => void;
  aTempo?: boolean; // plank e simili: "reps" = secondi
}

function SerieRiga({ serie, etichetta, prima, record = false, onModificata, onEliminata, aTempo = false }: SerieRigaProps) {
  // 'vista' → riga normale; 'modifica' → campi aperti; 'conferma' → chiede conferma prima di eliminare.
  const [modalita, setModalita] = useState<'vista' | 'modifica' | 'conferma'>('vista');
  const [kg, setKg] = useState(scriviNumero(serie.pesoUsato));
  const [reps, setReps] = useState(String(serie.repsFatte));
  const [testoNota, setTestoNota] = useState(serie.nota ?? '');
  const [inInvio, setInInvio] = useState(false);
  const [errore, setErrore] = useState('');

  // La richiesta di conferma si annulla da sola dopo 4 secondi:
  // un tocco sbagliato su "Elimina" non resta "armato".
  useEffect(() => {
    if (modalita !== 'conferma') return;
    const id = setTimeout(() => setModalita('vista'), 4000);
    return () => clearTimeout(id);
  }, [modalita]);

  function apriModifica() {
    // Ripartiamo sempre dai valori salvati, non da un tentativo precedente annullato.
    setKg(scriviNumero(serie.pesoUsato));
    setReps(String(serie.repsFatte));
    setTestoNota(serie.nota ?? '');
    setErrore('');
    setModalita('modifica');
  }

  async function salva() {
    if (!valoriValidi(kg, reps)) {
      setErrore(tr('Inserisci peso (anche 0) e ripetizioni', 'Enter weight (even 0) and reps'));
      return;
    }
    const nuovoKg = leggiNumero(kg);
    const nuoveReps = leggiNumero(reps);
    setInInvio(true);
    try {
      // Nota vuota = nota tolta (il server la salva come "nessuna nota").
      const aggiornata = await modificaSerie(serie.id, nuovoKg, nuoveReps, testoNota.trim());
      onModificata(aggiornata);
      setModalita('vista');
    } catch (err) {
      setErrore(err instanceof Error ? err.message : tr('Errore nel salvataggio', 'Error saving'));
    } finally {
      setInInvio(false);
    }
  }

  async function elimina() {
    setInInvio(true);
    try {
      await eliminaSerie(serie.id);
      onEliminata(serie.id);
    } catch (err) {
      setErrore(err instanceof Error ? err.message : tr('Errore nella cancellazione', 'Error deleting'));
      setModalita('vista');
      setInInvio(false);
    }
  }

  if (modalita === 'modifica') {
    return (
      <li className="space-y-3 bg-surface-2 px-3 py-3">
        <p className="text-xs font-semibold tracking-wide text-accent-strong uppercase">{tr('Modifica', 'Edit')} · {etichetta}</p>
        <div className="grid grid-cols-2 gap-3">
          <Stepper etichetta="Kg" valore={kg} passo={2.5} minimo={0} decimali compatto onChange={setKg} />
          <Stepper etichetta={aTempo ? tr('Secondi', 'Seconds') : 'Reps'} valore={reps} passo={aTempo ? 5 : 1} minimo={1} decimali={false} compatto onChange={setReps} />
        </div>
        <input
          className="input"
          aria-label={tr('Nota per il trainer', 'Note for your trainer')}
          placeholder={tr('Nota per il trainer, es. "fastidio alla spalla"', 'Note for your trainer, e.g. "shoulder discomfort"')}
          maxLength={500}
          value={testoNota}
          onChange={(e) => setTestoNota(e.target.value)}
        />
        {errore && <p className="alert-error">{errore}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-secondary" onClick={() => setModalita('vista')} disabled={inInvio}>
            {tr('Annulla', 'Cancel')}
          </button>
          <button className="btn-primary" onClick={salva} disabled={inInvio}>
            {inInvio ? tr('Salvo…', 'Saving…') : tr('Salva', 'Save')}
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className={record ? 'bg-accent-soft/40' : ''}>
      {/* Riga della tabella: numero · peso · ripetizioni · correggi/elimina */}
      <div className={`grid ${colonneSerie(true)} items-center`} aria-label={`${etichetta}: ${scriviNumero(serie.pesoUsato)} kg ${aTempo ? testoTempo(serie.repsFatte) : `× ${serie.repsFatte}`}`}>
        <CelleSerie prima={prima} kg={scriviNumero(serie.pesoUsato)} reps={serie.repsFatte} record={record} aTempo={aTempo} />
        <span className="flex items-center justify-center gap-0.5 self-stretch border-l border-line px-0.5">
        {modalita === 'conferma' ? (
          <>
            <button className="btn-ghost min-h-9 px-1.5 text-xs" onClick={() => setModalita('vista')} disabled={inInvio}>
              {tr('No', 'No')}
            </button>
            <button className="btn-danger min-h-9 px-1.5 text-xs" onClick={elimina} disabled={inInvio} aria-label={tr(`Elimina ${etichetta}`, `Delete ${etichetta}`)}>
              {inInvio ? '…' : tr('Sì', 'Yes')}
            </button>
          </>
        ) : (
          <>
            <button
              aria-label={tr(`Correggi ${etichetta}`, `Edit ${etichetta}`)}
              className="min-h-9 w-9 rounded-lg px-0 text-sm text-soft hover:bg-surface-2"
              onClick={apriModifica}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15l-1 5Z" /></svg>
            </button>
            <button
              aria-label={tr(`Elimina ${etichetta}`, `Delete ${etichetta}`)}
              className="min-h-9 w-9 rounded-lg px-0 text-sm text-muted hover:bg-danger-soft hover:text-danger"
              onClick={() => setModalita('conferma')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7" /></svg>
            </button>
          </>
        )}
        </span>
      </div>
      {serie.nota && <p className="border-t border-line px-3 py-2 text-xs text-muted italic">“{serie.nota}”</p>}
      {errore && <p className="alert-error m-2">{errore}</p>}
    </li>
  );
}

// ---------- Vista cliente ----------

// `poi`: in superset/jumpset, l'esercizio da fare dopo il recupero (es. "A2 · Rematore").
// rp = true: è la pausa del rest-pause (non il recupero tra le serie);
// recuperoDopo = recupero normale da far partire finito il rest-pause (bottone nella barra).
// cluster = pausa tra le mini-serie: fatte = mini-serie già fatte, totale = quante sono, secondi = pausa.
// emom = giro in corso (da 1), giri totali e secondi per giro: a ogni scadenza parte il giro dopo da solo.
type Timer = { nome: string; fine: number; totale: number; poi?: string; rp?: boolean; recuperoDopo?: number; cluster?: { fatte: number; totale: number; secondi: number }; emom?: { giro: number; giri: number; secondi: number }; clusterTot?: { fatte: number; totale: number } };

export default function ClienteDashboard({ onSchermo }: { onSchermo: (s: Schermo) => void }) {
  const [schede, setSchede] = useState<Scheda[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState('');
  // Errore legato a un esercizio: lo mostriamo DENTRO la sua card, perché sul
  // telefono un messaggio in cima alla pagina non si vedrebbe mentre sei in fondo.
  const [erroreEsercizio, setErroreEsercizio] = useState<{ id: number; testo: string } | null>(null);

  // Storico di ogni esercizio, caricato una volta sola all'inizio: serve per
  // precompilare il peso, contare le serie di oggi e mostrare i progressi.
  const [storici, setStorici] = useState<Record<number, RegistroAllenamento[]>>({});

  const [peso, setPeso] = useState<Record<number, string>>({});
  const [reps, setReps] = useState<Record<number, string>>({});
  const [nota, setNota] = useState<Record<number, string>>({});
  const [notaAperta, setNotaAperta] = useState<number | null>(null);
  const [progressiAperti, setProgressiAperti] = useState<number | null>(null);
  // Esercizio di cui è aperto l'elenco "Le tue note" (tutte le note scritte nel tempo).
  const [noteAperte, setNoteAperte] = useState<number | null>(null);

  // Navigazione: null = home con l'elenco schede; un id = allenamento in corso su quella scheda.
  // Niente router: con due sole schermate basta uno stato.
  const [schedaAperta, setSchedaAperta] = useState<number | null>(null);
  // Esercizi aperti: di solito solo quello da fare adesso, gli altri sono una riga (un tocco li apre).
  const [aperti, setAperti] = useState<Set<number>>(new Set());
  // Esercizio di cui si stanno correggendo le serie di oggi.
  const [correggi, setCorreggi] = useState<number | null>(null);
  // Home: riga "Chiedi al trainer di guardare le note" aperta.
  const [chiediNote, setChiediNote] = useState(false);
  // Allenamenti conclusi, salvati nel database (il trainer li vede).
  const [sessioni, setSessioni] = useState<SessioneAllenamento[]>([]);
  // Sessione appena chiusa: la mostriamo in home come riepilogo.
  const [riepilogo, setRiepilogo] = useState<SessioneAllenamento | null>(null);
  const [inChiusura, setInChiusura] = useState(false);
  // Feedback nel riepilogo: voto di fatica (1-10) e nota per il trainer.
  const [fatica, setFatica] = useState<number | null>(null);
  const [notaFinale, setNotaFinale] = useState('');
  const [statoFeedback, setStatoFeedback] = useState<'modifica' | 'salvo' | 'salvato'>('modifica');
  const [erroreFeedback, setErroreFeedback] = useState('');
  const idRiepilogo = riepilogo?.id;
  useEffect(() => {
    // Ogni volta che si apre un riepilogo, i campi partono da quello già salvato (se c'è).
    if (!riepilogo) return;
    setFatica(riepilogo.fatica ?? null);
    setNotaFinale(riepilogo.nota ?? '');
    setStatoFeedback(riepilogo.fatica != null || riepilogo.nota ? 'salvato' : 'modifica');
    setErroreFeedback('');
    // solo quando cambia allenamento, non a ogni aggiornamento dello stesso
  }, [idRiepilogo]);

  async function inviaFeedback() {
    if (!riepilogo || statoFeedback === 'salvo') return;
    setStatoFeedback('salvo');
    setErroreFeedback('');
    try {
      const aggiornata = await salvaFeedback(riepilogo.id, notaFinale.trim() || null, fatica);
      setSessioni((prev) => prev.map((s) => (s.id === aggiornata.id ? aggiornata : s)));
      setRiepilogo(aggiornata);
      setStatoFeedback('salvato');
    } catch (err) {
      setErroreFeedback(err instanceof Error ? err.message : tr('Feedback non salvato, riprova', 'Feedback not saved, try again'));
      setStatoFeedback('modifica');
    }
  }
  // Esercizi con una serie in fase di salvataggio. Un insieme e non un solo id: in una
  // superserie si può registrare su due esercizi quasi insieme, e ognuno deve restare
  // bloccato finché la SUA richiesta non finisce (niente serie doppie per un doppio tocco).
  const [inInvio, setInInvio] = useState<Set<number>>(new Set());
  // Esercizi di cui non è stato possibile caricare lo storico: finché non si ricarica,
  // non facciamo registrare serie (il conteggio "serie 2 di 3" sarebbe sbagliato).
  const [storiciFalliti, setStoriciFalliti] = useState<Set<number>>(new Set());

  // Timer di recupero. Salviamo l'ORARIO di fine, non i secondi rimasti:
  // se il telefono blocca lo schermo e il browser rallenta, il conto resta giusto.
  const [timer, setTimer] = useState<Timer | null>(null);
  // Cluster a totale: mini-serie fatte nella serie in corso, per esercizio (si salvano solo a totale raggiunto)
  const [miniCluster, setMiniCluster] = useState<Record<number, number[]>>({});
  const [ora, setOra] = useState(Date.now());
  // Suono del timer: silenziato sì/no e volume (0-100), salvati su questo telefono.
  const [suono, setSuono] = useState(suonoAttivo);
  const [volume, setVolume] = useState(leggiVolume);

  // Chi sono: serve a sapere se mi alleno da solo (creo io le schede) o con un trainer.
  const [me, setMe] = useState<Me | null>(null);
  const autonomo = me?.ruolo === 'CLIENTE' && me.trainer === null;

  // ---- Sezioni (barra in basso) ----
  // La sezione sta nell'indirizzo (#cardio…); senza, si riapre l'ultima usata su questo telefono.
  const [indirizzo, vaiA] = useIndirizzo();
  const sezioneRichiesta: SezioneCliente = SEZIONI_CLIENTE.includes(indirizzo as SezioneCliente)
    ? (indirizzo as SezioneCliente)
    : ((ricordaSezione(CHIAVE_SEZIONE) as SezioneCliente | null) ?? 'allenamento');
  // "Programmi" solo per chi si allena da solo (finché non sappiamo chi è, la lasciamo com'è).
  const sezione: SezioneCliente = sezioneRichiesta === 'programmi' && me !== null && !autonomo ? 'allenamento' : sezioneRichiesta;
  useEffect(() => {
    if (indirizzo !== sezione) vaiA(sezione, true); // l'indirizzo mostra sempre la sezione aperta
    ricordaSezione(CHIAVE_SEZIONE, sezione);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sezione, indirizzo]);

  // Pallino su Programmi: messaggi nuovi dell'amministratore sui programmi che aspetto.
  const [annunciNuovi, setAnnunciNuovi] = useState(0);
  useEffect(() => {
    if (!autonomo) return;
    getAvvisiProgrammi()
      .then((r) => setAnnunciNuovi(r.annunci?.length ?? 0))
      .catch(() => setAnnunciNuovi(0));
  }, [autonomo]);

  // Pallino sul Diario: il trainer ha commentato dopo l'ultima volta che il cliente l'ha aperto.
  const [ultimoCommento, setUltimoCommento] = useState<string | null>(null);
  const [diarioVisto, setDiarioVisto] = useState(() => ricordaSezione(CHIAVE_DIARIO_VISTO) ?? '');
  useEffect(() => {
    getDiario()
      .then((d) => setUltimoCommento(d.giorni.map((g) => g.commentatoIl).filter((x): x is string => !!x).sort().at(-1) ?? null))
      .catch(() => setUltimoCommento(null)); // il pallino è solo un aiuto: se non arriva, pazienza
  }, []);
  useEffect(() => {
    if (sezione !== 'diario') return;
    const adesso = new Date().toISOString();
    ricordaSezione(CHIAVE_DIARIO_VISTO, adesso);
    setDiarioVisto(adesso);
  }, [sezione]);

  // App mostra il saluto solo in home, e durante l'allenamento nasconde l'intestazione.
  const schermo: Schermo = schedaAperta !== null ? 'allenamento' : sezione === 'allenamento' ? 'home' : 'sezione';
  useEffect(() => {
    onSchermo(schermo);
    return () => onSchermo('home');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schermo]);
  // Grafici pronti prima che servano (in palestra la linea spesso manca)
  useEffect(() => {
    if (caricamento) return;
    const t = setTimeout(() => [ProgressoChart, StoricoPesi, MisureCorporee].forEach((x) => x.anticipa()), 1500);
    return () => clearTimeout(t);
  }, [caricamento]);
  const vociSezioni: VoceSezione<SezioneCliente>[] = [
    { id: 'allenamento', nome: tr('Allenamento', 'Workout'), icona: ICONE.allenamento },
    { id: 'cardio', nome: tr('Cardio', 'Cardio'), icona: ICONE.cardio },
    { id: 'diario', nome: tr('Diario', 'Diary'), icona: ICONE.diario, pallino: !!ultimoCommento && ultimoCommento > diarioVisto && sezione !== 'diario' },
    { id: 'corpo', nome: tr('Corpo', 'Body'), icona: ICONE.corpo },
    ...(autonomo ? [{ id: 'programmi' as const, nome: tr('Programmi', 'Plans'), icona: ICONE.programmi, pallino: annunciNuovi > 0 && sezione !== 'programmi' }] : []),
  ];
  const barra = <BarraSezioni voci={vociSezioni} attiva={sezione} onCambia={(s) => vaiA(s)} etichetta={tr('Sezioni', 'Sections')} />;

  // Editor delle schede personali: 'nuova', la scheda da modificare, oppure chiuso.
  const [editor, setEditor] = useState<'nuova' | Scheda | null>(null);
  // Storico pesi generale (tutte le schede), aperto dal bottone sotto "Il tuo programma".
  const [storicoPesi, setStoricoPesi] = useState(false);
  const [archiviate, setArchiviate] = useState<Scheda[] | null>(null); // null = archivio chiuso
  const [daArchiviare, setDaArchiviare] = useState<number | null>(null);
  useEffect(() => {
    if (daArchiviare === null) return;
    const t = setTimeout(() => setDaArchiviare(null), 4000);
    return () => clearTimeout(t);
  }, [daArchiviare]);
  const caricaMe = () => getMe().then(setMe).catch(() => setMe(null));

  useEffect(() => {
    caricaMe();
    carica();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

    async function carica() {
      try {
        const [dati, sessioniSalvate] = await Promise.all([getSchede(), getSessioni()]);
        setSchede(dati);
        setSessioni(sessioniSalvate);

        const tutti = dati.flatMap((s) => s.esercizi);
        // Tutte le richieste partono insieme. allSettled (e non all): se lo storico di UN
        // esercizio non arriva (rete ballerina in palestra), gli altri si caricano lo stesso.
        const esiti = await Promise.allSettled(tutti.map((es) => getStorico(es.id)));

        const nuoviStorici: Record<number, RegistroAllenamento[]> = {};
        const pesiIniziali: Record<number, string> = {};
        const repsIniziali: Record<number, string> = {};
        const falliti = new Set<number>();
        tutti.forEach((es, i) => {
          const esito = esiti[i];
          if (esito.status === 'rejected') {
            falliti.add(es.id);
            return;
          }
          const storico = esito.value;
          nuoviStorici[es.id] = storico;
          // Peso: se oggi ha già fatto serie, quello dell'ultima serie di oggi; altrimenti quello
          // della serie migliore dell'ultima volta (non di un'eventuale serie extra più leggera).
          const oggiUltima = [...storico].reverse().find((x) => eOggi(x.data));
          const riferimento = oggiUltima ?? ultimaVoltaMigliore(storico);
          pesiIniziali[es.id] = riferimento ? scriviNumero(riferimento.pesoUsato) : '';
          // Reps: l'obiettivo della scheda.
          const fatteOggi = storico.filter((x) => eOggi(x.data)).length;
          const prossima = pianoSerie(es)[fatteOggi];
          // Reps fisse → precompilate; "Max" o intervallo (6-9) → campo vuoto.
          repsIniziali[es.id] = repsDiPartenza(prossima);
        });
        setStorici(nuoviStorici);
        setStoriciFalliti(falliti);
        setPeso(pesiIniziali);
        setReps(repsIniziali);
      } catch (err) {
        setErrore(err instanceof Error ? err.message : tr('Errore nel caricamento della scheda', 'Error loading the programme'));
      } finally {
        setCaricamento(false);
      }
    }

  // Schede personali: dopo una creazione/modifica/archiviazione si ricarica tutto.
  async function dopoModificaSchede() {
    setEditor(null);
    setDaArchiviare(null);
    await Promise.all([carica(), caricaMe(), archiviate ? getSchedeArchiviate().then(setArchiviate) : null]);
    vaiInCima();
  }
  async function archivia(id: number) {
    if (daArchiviare !== id) return setDaArchiviare(id);
    try {
      await archiviaScheda(id);
      await dopoModificaSchede();
    } catch (err) {
      setErrore(err instanceof Error ? err.message : tr('Errore nell’archiviazione', 'Error archiving'));
    }
  }
  async function ripristina(id: number) {
    try {
      await ripristinaScheda(id);
      await dopoModificaSchede();
    } catch (err) {
      setErrore(err instanceof Error ? err.message : tr('Errore nel ripristino', 'Error restoring'));
    }
  }
  async function apriArchivio() {
    if (archiviate) return setArchiviate(null);
    try {
      setArchiviate(await getSchedeArchiviate());
    } catch (err) {
      setErrore(err instanceof Error ? err.message : tr('Errore nel caricamento dell’archivio', 'Error loading the archive'));
    }
  }
  const limite = me?.limiteSchede ?? 3;
  const personali = me?.schedePersonali ?? 0;
  // Per ora si crea senza limiti: oltre le schede gratis compare solo l'avviso "Liftio Pro".
  const puoCreare = autonomo;
  const oltreGratis = autonomo && personali >= limite;

  // Finché il timer è attivo, aggiorniamo "ora" 4 volte al secondo.
  useEffect(() => {
    if (!timer) return;
    const id = setInterval(() => setOra(Date.now()), 250);
    return () => clearInterval(id);
  }, [timer]);

  const secondiRimasti = timer ? Math.max(0, Math.ceil((timer.fine - ora) / 1000)) : 0;
  const recuperoFinito = timer !== null && secondiRimasti === 0;

  // A fine recupero: vibrazione (Android; iPhone non la supporta dal browser)
  // e dopo qualche secondo la barra sparisce da sola.
  useEffect(() => {
    if (!recuperoFinito) return;
    navigator.vibrate?.([200, 100, 200]);
    suonoFine();
    // EMOM: finito un giro parte subito il successivo (dalla scadenza, non da adesso: così non si accumula ritardo)
    if (timer?.emom && timer.emom.giro < timer.emom.giri) {
      const { emom } = timer;
      setTimer({ ...timer, fine: timer.fine + emom.secondi * 1000, emom: { ...emom, giro: emom.giro + 1 } });
      return;
    }
    const id = setTimeout(() => setTimer(null), timer?.emom ? 8000 : 4000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recuperoFinito]);

  // Ultimi 3 secondi: un bip per secondo (3, 2, 1).
  const timerAttivo = timer !== null;
  useEffect(() => {
    if (timerAttivo && secondiRimasti > 0 && secondiRimasti <= 3) suonoConteggio();
  }, [secondiRimasti, timerAttivo]);

  // Mentre il timer corre teniamo acceso lo schermo: se si spegne, il telefono
  // addormenta la pagina e il suono di fine recupero non partirebbe.
  useEffect(() => {
    if (!timerAttivo) return;
    let blocco: Awaited<ReturnType<typeof tieniSchermoAcceso>> = null;
    let finito = false;
    const chiedi = () =>
      tieniSchermoAcceso().then((b) => {
        if (finito) void b?.release();
        else blocco = b;
      });
    void chiedi();
    // Se il telefono va in standby il blocco si perde: tornando nell'app lo richiediamo.
    const alRitorno = () => {
      if (!document.hidden && !finito) void chiedi();
    };
    document.addEventListener('visibilitychange', alRitorno);
    return () => {
      finito = true;
      document.removeEventListener('visibilitychange', alRitorno);
      void blocco?.release();
    };
  }, [timerAttivo]);

  // Notifica a fine recupero: se il cliente esce dall'app con il timer che corre, il telefono
  // addormenta la pagina e il suono non partirebbe. Allora chiediamo al server di mandare una
  // notifica allo scadere; tornando nell'app la annulliamo (qui suona già il timer).
  useEffect(() => {
    const cambio = () => {
      if (!document.hidden) {
        annullaAvviso();
        return;
      }
      if (!timer) return;
      const restano = (timer.fine - Date.now()) / 1000;
      if (restano < 1) return;
      const titolo = timer.emom
        ? tr(`EMOM · giro ${timer.emom.giro + 1} di ${timer.emom.giri}`, `EMOM · round ${timer.emom.giro + 1} of ${timer.emom.giri}`)
        : timer.rp || timer.cluster || timer.clusterTot
          ? tr('Pausa finita', 'Break over')
          : tr('Recupero finito', 'Rest over');
      const testo = timer.poi ? `${timer.nome} · ${tr('poi', 'next')}: ${timer.poi}` : timer.nome;
      programmaAvviso(restano, timer.emom && timer.emom.giro >= timer.emom.giri ? tr('EMOM finito', 'EMOM done') : titolo, testo);
    };
    document.addEventListener('visibilitychange', cambio);
    return () => document.removeEventListener('visibilitychange', cambio);
  }, [timer]);
  // Uscendo dalla pagina degli allenamenti (es. logout) nessun avviso resta in sospeso.
  useEffect(() => () => annullaAvviso(), []);

  // Il recupero dipende dalla serie appena fatta: una serie aggiunta può averne uno diverso.
  function avviaRecupero(nome: string, secondi: number, poi?: string, rp?: boolean, recuperoDopo?: number) {
    if (secondi <= 0) return;
    const adesso = Date.now();
    setOra(adesso);
    setAvviso(null);
    setTimer({ nome, fine: adesso + secondi * 1000, totale: secondi * 1000, poi, rp, recuperoDopo });
  }
  // Pausa del rest-pause: dopo si riprende con lo stesso peso; finito, dalla barra parte il recupero normale.
  const avviaPausaRp = (nome: string, secondi: number, recuperoDopo?: number) =>
    avviaRecupero(nome, secondi, tr('stesso peso, di nuovo fino a cedimento', 'same weight, again to failure'), true, recuperoDopo);
  // Cluster (5+5+5+5): una pausa breve dopo ogni mini-serie, contata a parte dal recupero della serie.
  // Dopo l'ultima mini-serie niente pausa: si registra la serie e parte il recupero normale.
  function avviaPausaCluster(nome: string, secondi: number, fatte: number, totale: number) {
    if (secondi <= 0 || fatte >= totale) return;
    const adesso = Date.now();
    setOra(adesso);
    setAvviso(null);
    const prossimaMini = fatte + 1;
    const poi =
      prossimaMini < totale
        ? tr(`mini-serie ${prossimaMini} di ${totale}, stesso peso`, `mini-set ${prossimaMini} of ${totale}, same weight`)
        : tr(`ultima mini-serie (${totale} di ${totale}), poi registra la serie`, `last mini-set (${totale} of ${totale}), then log the set`);
    setTimer({ nome, fine: adesso + secondi * 1000, totale: secondi * 1000, poi, cluster: { fatte, totale, secondi } });
  }
  // EMOM: parte il primo giro; a ogni scadenza il timer passa da solo al giro dopo (vedi l'effetto di fine recupero).
  const poiEmom = (es: Esercizio) =>
    es.repsTarget == null ? tr('max reps e pausa fino al giro dopo', 'max reps, then rest until the next round') : tr(`${es.repsTarget} reps e pausa fino al giro dopo`, `${es.repsTarget} reps, then rest until the next round`);
  function avviaEmom(es: Esercizio) {
    const secondi = es.emomSecondi;
    if (!secondi) return;
    sbloccaAudio(); // dentro il tocco: così il telefono può suonare a ogni giro
    const adesso = Date.now();
    setOra(adesso);
    setAvviso(null);
    setTimer({ nome: es.nome, fine: adesso + secondi * 1000, totale: secondi * 1000, poi: poiEmom(es), emom: { giro: 1, giri: es.serieTarget, secondi } });
  }

  // Cluster a totale: toccato il numero della mini-serie. Se il totale non c'è ancora parte la pausa,
  // altrimenti si registra la serie (somma + mini-serie nella nota) e parte il recupero normale.
  async function miniFatta(es: Esercizio, n: number) {
    const totale = es.clusterTotale;
    if (!totale) return;
    setErroreEsercizio(null);
    if (!valoriValidi(peso[es.id] || '', '1')) {
      setErroreEsercizio({ id: es.id, testo: tr('Prima metti il peso (anche 0 per il corpo libero)', 'First enter the weight (even 0 for bodyweight)') });
      return;
    }
    sbloccaAudio(); // dentro il tocco: così a fine pausa il telefono può suonare
    const mini = [...(miniCluster[es.id] || []), n];
    const fatte = mini.reduce((a, b) => a + b, 0);
    setMiniCluster((prev) => ({ ...prev, [es.id]: mini }));
    if (fatte < totale) {
      const secondi = es.rpSecondi ?? 15;
      const adesso = Date.now();
      setOra(adesso);
      setAvviso(null);
      setTimer({
        nome: es.nome,
        fine: adesso + secondi * 1000,
        totale: secondi * 1000,
        poi: tr(`ancora a cedimento, stesso peso · ne mancano ${totale - fatte}`, `again to failure, same weight · ${totale - fatte} to go`),
        clusterTot: { fatte, totale },
      });
      // Dopo il render: i numeri restano visibili sopra la barra della pausa (che copre il fondo dello schermo)
      setTimeout(() => {
        const numeri = document.querySelector(`[data-cluster-totale="${es.id}"] [data-numeri]`);
        const barra = document.querySelector('[data-barra-timer]');
        if (!numeri || !barra) return;
        const spazio = window.innerHeight - barra.getBoundingClientRect().height - 12;
        const giu = numeri.getBoundingClientRect().bottom - spazio;
        if (giu > 0) window.scrollBy({ top: giu, behavior: 'smooth' });
      }, 80);
      return;
    }
    setTimer(null);
    const ok = await handleRegistra(es, { reps: fatte, nota: mini.join('+') });
    if (ok) setMiniCluster((prev) => ({ ...prev, [es.id]: [] }));
    else setMiniCluster((prev) => ({ ...prev, [es.id]: mini.slice(0, -1) })); // non salvata: si può ritoccare l'ultima
  }
  function annullaMini(es: Esercizio) {
    setMiniCluster((prev) => ({ ...prev, [es.id]: (prev[es.id] || []).slice(0, -1) }));
    if (timer?.clusterTot && timer.nome === es.nome) setTimer(null);
  }

  // Superset: dopo una serie si passa subito al prossimo esercizio, senza timer.
  // Al posto della barra del recupero compare un avviso "Ora: A2 · Rematore".
  const [avviso, setAvviso] = useState<string | null>(null);
  useEffect(() => {
    if (!avviso) return;
    const t = setTimeout(() => setAvviso(null), 6000);
    return () => clearTimeout(t);
  }, [avviso]);

  // Porta in vista la card di un esercizio (in superset/jumpset: il prossimo da fare).
  function vaiAEsercizio(id: number) {
    // dopo il render, così la card ha già lo stato aggiornato
    setTimeout(() => document.getElementById(`esercizio-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  // +15 / -15 secondi. Togliendo non si va sotto zero (a zero il recupero finisce).
  function cambiaTempo(secondi: number) {
    sbloccaAudio();
    const adesso = Date.now();
    setOra(adesso);
    setTimer((t) => {
      if (!t) return t;
      const fine = Math.max(adesso, Math.max(t.fine, adesso) + secondi * 1000);
      // la barra resta proporzionata: se il tempo rimasto supera il totale, il totale cresce
      return { ...t, fine, totale: Math.max(t.totale, fine - adesso) };
    });
  }

  // Tocco sull'altoparlante: silenzia / riattiva. Se il volume era a zero lo riporta a metà.
  const muto = !suono || volume === 0;

  function cambiaMuto() {
    sbloccaAudio();
    const attivo = muto;
    if (attivo && volume === 0) {
      setVolume(50);
      impostaVolume(50);
    }
    setSuono(attivo);
    impostaSuono(attivo);
    if (attivo) provaSuono();
  }

  // Riprova a caricare lo storico di un esercizio che all'inizio non era arrivato.
  async function ricaricaStorico(es: Esercizio) {
    setErroreEsercizio(null);
    try {
      const storico = await getStorico(es.id);
      setStorici((prev) => ({ ...prev, [es.id]: storico }));
      setStoriciFalliti((prev) => {
        const nuovo = new Set(prev);
        nuovo.delete(es.id);
        return nuovo;
      });
      const ultimo = storico[storico.length - 1];
      setPeso((prev) => ({ ...prev, [es.id]: prev[es.id] || (ultimo ? scriviNumero(ultimo.pesoUsato) : '') }));
      const prossima = pianoSerie(es)[storico.filter((x) => eOggi(x.data)).length];
      setReps((prev) => ({ ...prev, [es.id]: prev[es.id] || repsDiPartenza(prossima) }));
    } catch (err) {
      setErroreEsercizio({ id: es.id, testo: err instanceof Error ? err.message : tr('Ancora nessuna connessione, riprova', 'Still no connection, try again') });
    }
  }

  // Se oggi l'allenamento di questa scheda è già stato chiuso e il cliente corregge o
  // elimina una serie, ricalcoliamo la sessione sul server: così il trainer vede i numeri
  // giusti. Il server AGGIORNA la sessione di oggi, non ne crea un'altra.
  async function aggiornaSessioneDiOggi(esercizioId: number) {
    const scheda = schede.find((sc) => sc.esercizi.some((e) => e.id === esercizioId));
    if (!scheda || !sessioneDiOggi(scheda.id)) return;
    try {
      const sessione = await completaAllenamento(scheda.id);
      setSessioni((prev) => [sessione, ...prev.filter((s) => s.id !== sessione.id)]);
    } catch {
      // Non è grave: i numeri si sistemano la prossima volta che tocca "Allenamento completato".
    }
  }

  // Dopo una correzione/eliminazione aggiorniamo lo storico locale: pallini,
  // contatore "serie oggi", "ultima volta" e grafico si ricalcolano da soli.
  function sostituisciSerie(esercizioId: number, nuova: RegistroAllenamento) {
    setStorici((prev) => ({
      ...prev,
      [esercizioId]: (prev[esercizioId] || []).map((s) => (s.id === nuova.id ? nuova : s)),
    }));
    if (eOggi(nuova.data)) aggiornaSessioneDiOggi(esercizioId);
  }

  function rimuoviSerie(esercizioId: number, id: number) {
    const eraDiOggi = (storici[esercizioId] || []).some((s) => s.id === id && eOggi(s.data));
    setStorici((prev) => ({
      ...prev,
      [esercizioId]: (prev[esercizioId] || []).filter((s) => s.id !== id),
    }));
    if (eraDiOggi) aggiornaSessioneDiOggi(esercizioId);
  }

  // Manda una serie senza rischiare doppioni quando la linea va e viene (vedi serieUnaVolta.ts).
  const serieInSospeso = useRef<Record<number, SerieInSospeso | null>>({});
  const mandaSerie = (es: Esercizio, kg: number, r: number, notaSerie: string | undefined, note: { id: number }[]) =>
    registraUnaVolta<RegistroAllenamento>({
      pesoUsato: kg,
      repsFatte: r,
      note,
      sospesa: serieInSospeso.current[es.id] ?? null,
      segnaSospesa: (s) => (serieInSospeso.current[es.id] = s),
      invia: () => registraAllenamento(es.id, kg, r, notaSerie),
      leggiStorico: () => getStorico(es.id),
    });
  const erroreSerie = (err: unknown) =>
    err instanceof TypeError // la richiesta non è arrivata o la risposta si è persa
      ? tr('Connessione assente. Quando torna la linea ritocca il pulsante: la serie non verrà segnata due volte.', 'No connection. When you are back online tap the button again: the set won’t be logged twice.')
      : err instanceof Error
        ? err.message
        : tr('Errore nella registrazione', 'Error logging the set');

  // EMOM: segna in un colpo i giri che mancano, tutti con lo stesso peso e le stesse reps.
  async function registraTuttiGiri(es: Esercizio, quanti: number) {
    if (inInvio.has(es.id) || quanti < 1) return;
    sbloccaAudio();
    setErroreEsercizio(null);
    if (!valoriValidi(peso[es.id] || '', reps[es.id] || '')) {
      setErroreEsercizio({ id: es.id, testo: tr('Inserisci peso (anche 0 per il corpo libero) e ripetizioni', 'Enter weight (even 0 for bodyweight) and reps') });
      return;
    }
    const kg = leggiNumero(peso[es.id] || '');
    const r = leggiNumero(reps[es.id] || '');
    setInInvio((prev) => new Set(prev).add(es.id));
    try {
      const note: { id: number }[] = [...(storici[es.id] || [])];
      for (let i = 0; i < quanti; i++) {
        // uno alla volta: se uno fallisce, quelli già salvati restano nello storico
        const { serie: nuovo } = await mandaSerie(es, kg, r, i === 0 ? nota[es.id] : undefined, note);
        note.push(nuovo);
        setStorici((prev) => ({ ...prev, [es.id]: [...(prev[es.id] || []).filter((x) => x.id !== nuovo.id), nuovo] }));
      }
      setNota((prev) => ({ ...prev, [es.id]: '' }));
      // Giri finiti: se l'EMOM non corre più, parte il recupero prima del prossimo esercizio
      if (!timer?.emom && es.recuperoSecondi > 0) avviaRecupero(es.nome, es.recuperoSecondi);
      avanza(es, pianoSerie(es).length);
    } catch (err) {
      setErroreEsercizio({ id: es.id, testo: erroreSerie(err) });
    } finally {
      setInInvio((prev) => {
        const s = new Set(prev);
        s.delete(es.id);
        return s;
      });
    }
  }

  // Finito un esercizio si chiude e si apre il prossimo da fare: prima nel suo gruppo (superset),
  // poi quelli dopo nella scheda, infine quelli saltati prima.
  function avanza(es: Esercizio, fatteOggi: number) {
    const lista = schede.find((sc) => sc.esercizi.some((e) => e.id === es.id))?.esercizi ?? [es];
    const indice = lista.findIndex((e) => e.id === es.id);
    const restano = (j: number) =>
      (lista[j].id === es.id ? fatteOggi : (storici[lista[j].id] || []).filter((x) => eOggi(x.data)).length) < pianoSerie(lista[j]).length;
    const nelGruppo = prossimoPasso(lista, indice, restano, 0).prossimo;
    const altri = lista.map((_, k) => (indice + 1 + k) % lista.length).find(restano);
    const j = nelGruppo ?? altri;
    if (j === indice) return;
    if (nelGruppo === null) setAvviso(null); // superset finito: via l'avviso "tocca a…"
    setCorreggi(null);
    setAperti(new Set(j === undefined ? [] : [lista[j].id]));
    if (j !== undefined) vaiAEsercizio(lista[j].id);
  }

  // forza: cluster a totale, reps = somma delle mini-serie e nota = "12+5+4…" (le reps a schermo non contano)
  async function handleRegistra(es: Esercizio, forza?: { reps: number; nota: string }): Promise<boolean> {
    if (inInvio.has(es.id)) return false; // doppio tocco: la prima richiesta è ancora in corso
    sbloccaAudio(); // dentro il tocco: così a fine recupero il telefono può suonare
    setErroreEsercizio(null);
    if (storiciFalliti.has(es.id)) {
      setErroreEsercizio({
        id: es.id,
        testo: tr('Prima tocca "Riprova a caricare": serve lo storico per contare le serie', 'First tap "Try loading again": the history is needed to count your sets'),
      });
      return false;
    }
    if (!valoriValidi(peso[es.id] || '', forza ? String(forza.reps) : reps[es.id] || '')) {
      setErroreEsercizio({
        id: es.id,
        testo: es.aTempo
          ? tr('Inserisci quanto hai tenuto (minuti e secondi) e il peso, anche 0', 'Enter how long you held it (minutes and seconds) and the weight, even 0')
          : tr('Inserisci peso (anche 0 per il corpo libero) e ripetizioni', 'Enter weight (even 0 for bodyweight) and reps'),
      });
      return false;
    }
    const kg = leggiNumero(peso[es.id] || '');
    const r = forza ? forza.reps : leggiNumero(reps[es.id] || '');
    // nel cluster a totale la nota del cliente (se c'è) va dopo le mini-serie
    const notaDaSalvare = forza ? [forza.nota, (nota[es.id] || '').trim()].filter(Boolean).join(' · ').slice(0, 500) : nota[es.id];

    setInInvio((prev) => new Set(prev).add(es.id));
    try {
      const { serie: nuovo, giaSalvata } = await mandaSerie(es, kg, r, notaDaSalvare, storici[es.id] || []);
      // Era arrivata quella del tentativo di prima, ma nel frattempo i numeri a schermo sono cambiati:
      // teniamo quella salvata e lo diciamo, così il cliente può correggerla invece di trovarne due.
      if (giaSalvata && (nuovo.pesoUsato !== kg || nuovo.repsFatte !== r)) {
        const fatta = `${scriviNumero(nuovo.pesoUsato)} kg × ${nuovo.repsFatte}`;
        setErroreEsercizio({
          id: es.id,
          testo: tr(`La serie di prima era già stata salvata (${fatta}). Se è sbagliata, tocca "Correggi serie".`, `The previous set had already been saved (${fatta}). If it’s wrong, tap "Edit sets".`),
        });
      }
      // Aggiungiamo il nuovo record allo storico locale invece di ricaricare tutto.
      // setStorici(prev => …) e non setStorici({...storici}): se nel frattempo è arrivata
      // la risposta di un ALTRO esercizio (superserie), non la sovrascriviamo con dati vecchi.
      setStorici((prev) => ({ ...prev, [es.id]: [...(prev[es.id] || []).filter((x) => x.id !== nuovo.id), nuovo] }));
      setNota((prev) => ({ ...prev, [es.id]: '' }));
      setNotaAperta((prev) => (prev === es.id ? null : prev));
      const aggiornato = [...(storici[es.id] || []).filter((x) => x.id !== nuovo.id), nuovo];

      const piano = pianoSerie(es);
      const fatteOggi = aggiornato.filter((x) => eOggi(x.data)).length;
      const prossima = piano[fatteOggi];
      // Le reps passano a quelle della prossima serie
      // (utile quando la prossima ha reps diverse, o è "Max" → campo vuoto).
      if (prossima) setReps((prev) => ({ ...prev, [es.id]: repsDiPartenza(prossima) }));

      avanza(es, fatteOggi);

      // EMOM: tra un giro e l'altro decide il timer dell'EMOM, non il recupero.
      // Dopo l'ultimo giro parte il recupero solo se l'EMOM non sta ancora correndo.
      if (es.emomSecondi && (fatteOggi < piano.length || timer?.emom)) return true;

      // Cosa si fa adesso: per un esercizio singolo, il suo recupero. In superset/jumpset
      // si passa all'esercizio successivo del gruppo (con o senza recupero).
      const lista = schede.find((sc) => sc.esercizi.some((e) => e.id === es.id))?.esercizi ?? [es];
      const indice = lista.findIndex((e) => e.id === es.id);
      const restano = (j: number) => {
        const e = lista[j];
        const fatte = e.id === es.id ? fatteOggi : (storici[e.id] || []).filter((x) => eOggi(x.data)).length;
        return fatte < pianoSerie(e).length;
      };
      // Serie con rest-pause appena registrata: parte subito la sua pausa (non il recupero normale).
      // Finito il rest-pause, dalla barra si fa partire il recupero della serie con un tocco.
      // (nel cluster no: le pause tra le mini-serie sono già state fatte prima di segnare la serie)
      // (nel cluster a totale neanche: le pause erano tra le mini-serie)
      const rpAppenaFatta = piano[fatteOggi - 1]?.cluster || piano[fatteOggi - 1]?.totale ? null : piano[fatteOggi - 1]?.rpSecondi;
      if (rpAppenaFatta != null) {
        // Era l'ultima serie dell'esercizio? Allora dopo il rest-pause niente recupero: si passa al prossimo esercizio.
        const altreSerie = fatteOggi < piano.length;
        avviaPausaRp(es.nome, rpAppenaFatta, altreSerie ? (piano[fatteOggi - 1]?.recuperoSecondi ?? es.recuperoSecondi) : undefined);
        return true;
      }
      const recuperoSerie = piano[fatteOggi - 1]?.recuperoSecondi ?? es.recuperoSecondi;
      const passo = prossimoPasso(lista, indice, restano, recuperoSerie);
      if (passo.prossimo === indice) {
        avviaRecupero(es.nome, passo.recupero);
      } else if (passo.prossimo !== null) {
        const successivo = lista[passo.prossimo];
        const etichetta = `${sigla(gruppiCollegati(lista)[passo.prossimo])} · ${successivo.nome}`;
        if (passo.recupero > 0) {
          avviaRecupero(es.nome, passo.recupero, etichetta);
        } else {
          setTimer(null);
          setAvviso(etichetta);
        }
      }
      return true;
    } catch (err) {
      setErroreEsercizio({ id: es.id, testo: erroreSerie(err) });
      return false;
    } finally {
      setInInvio((prev) => {
        const nuovo = new Set(prev);
        nuovo.delete(es.id);
        return nuovo;
      });
    }
  }

  // Numeri di oggi per una scheda: serie fatte (senza contare quelle oltre l'obiettivo),
  // serie previste, volume (kg × reps sommati) e data dell'ultimo allenamento.
  function statoScheda(scheda: Scheda) {
    let serieFatte = 0;
    let serieTotali = 0;
    let volume = 0;
    let ultimaData: Date | null = null;
    for (const es of scheda.esercizi) {
      const storico = storici[es.id] || [];
      const diOggi = storico.filter((x) => eOggi(x.data));
      const previste = pianoSerie(es).length;
      serieTotali += previste;
      serieFatte += Math.min(previste, diOggi.length);
      if (!es.aTempo) volume += diOggi.reduce((acc, x) => acc + x.pesoUsato * x.repsFatte, 0); // i secondi non fanno volume
      for (const x of storico) {
        const d = new Date(x.data);
        if (!ultimaData || d > ultimaData) ultimaData = d;
      }
    }
    return { serieFatte, serieTotali, volume, ultimaData };
  }

  function vaiInCima() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function apriScheda(id: number) {
    setRiepilogo(null);
    // Il volume si può essere cambiato nelle Impostazioni
    setSuono(suonoAttivo());
    setVolume(leggiVolume());
    // Si apre sull'esercizio da fare: il primo non finito (in un superset, quello più indietro).
    const lista = schede.find((s) => s.id === id)?.esercizi ?? [];
    const fatte = (e: Esercizio) => (storici[e.id] || []).filter((x) => eOggi(x.data)).length;
    const primo = lista.findIndex((e) => fatte(e) < pianoSerie(e).length);
    const g = gruppiCollegati(lista)[primo];
    const candidati = g ? lista.slice(g.inizio, g.fine + 1).filter((e) => fatte(e) < pianoSerie(e).length) : lista.slice(primo, primo + 1);
    const scelto = primo < 0 ? undefined : candidati.reduce((a, b) => (fatte(b) < fatte(a) ? b : a));
    setAperti(new Set(scelto ? [scelto.id] : []));
    setErroreEsercizio(null);
    setSchedaAperta(id);
    vaiInCima();
  }

  function tornaAllaHome() {
    setTimer(null);
    setAvviso(null);
    setNotaAperta(null);
    setProgressiAperti(null);
    setNoteAperte(null);
    setCorreggi(null);
    setSchedaAperta(null);
    vaiInCima();
  }

  // Sessione di oggi per una scheda (se il cliente l'ha già chiusa oggi).
  function sessioneDiOggi(schedaId: number) {
    return sessioni.find((s) => s.schedaId === schedaId && eOggi(s.completataIl));
  }

  async function handleCompleta(scheda: Scheda) {
    setErrore('');
    setInChiusura(true);
    try {
      const sessione = await completaAllenamento(scheda.id);
      // Se il server ha aggiornato la sessione di oggi (stesso id), la sostituiamo invece di duplicarla.
      setSessioni((prev) => [sessione, ...prev.filter((s) => s.id !== sessione.id)]);
      setRiepilogo(sessione);
      tornaAllaHome();
    } catch (err) {
      setErrore(err instanceof Error ? err.message : tr('Errore nel salvataggio dell’allenamento', 'Error saving the workout'));
    } finally {
      setInChiusura(false);
    }
  }

  // "Riprendi allenamento": per chi ha toccato "Allenamento completato" per sbaglio o vuole
  // fare ancora qualcosa. NON cancella niente: riapre solo la scheda. Quando il cliente
  // ripreme "Allenamento completato", il server aggiorna la sessione di oggi con i numeri nuovi.
  function riprendiAllenamento(schedaId: number) {
    setErrore('');
    apriScheda(schedaId);
  }

  // ---------- Sezioni diverse dall'allenamento ----------
  if (sezione !== 'allenamento' && schedaAperta === null) {
    return (
      <div className="pb-24 sm:pb-0">
        {barra}
        {sezione === 'cardio' && <CardioPassi ruolo="CLIENTE" autonomo={autonomo} />}
        {/* Diario alimentare: lo scrive il cliente (con il suo consenso), il trainer lo legge e commenta */}
        {sezione === 'diario' && <DiarioAlimentare ruolo="CLIENTE" autonomo={autonomo} />}
        {/* Peso corporeo (lo scrive il cliente) e massa grassa (la scrive il trainer) */}
        {sezione === 'corpo' && <Suspense fallback={<InCaricamento />}><MisureCorporee ruolo="CLIENTE" autonomo={autonomo} /></Suspense>}
        {/* Programmi Liftio in arrivo: solo da guardare, con "Avvisami" (nessun prezzo, nessun acquisto) */}
        {sezione === 'programmi' && autonomo && <ProgrammiInArrivo onAnnunciVisti={() => setAnnunciNuovi(0)} />}
      </div>
    );
  }

  if (caricamento) {
    return (
      <div className="pb-24 sm:pb-0">
        {barra}
        <p className="card py-16 text-center text-muted" role="status">{tr('Carico la tua scheda…', 'Loading your programme…')}</p>
      </div>
    );
  }

  // Editor delle schede personali (chi si allena da solo)
  if (editor !== null && schedaAperta === null) {
    return (
      <div className="pb-24 sm:pb-0">
        {barra}
        <Suspense fallback={<InCaricamento />}>
        <EditorSchedaPersonale
          key={editor === 'nuova' ? 'nuova' : editor.id}
          scheda={editor === 'nuova' ? undefined : editor}
          onSalvata={dopoModificaSchede}
          onChiudi={() => setEditor(null)}
        />
        </Suspense>
      </div>
    );
  }

  // Avviso "Liftio Pro" (solo un avviso, non blocca niente): compare da 3 schede create in su.
  const cartaPro = (
    <div className="card border-accent-strong/50 bg-accent-soft">
      <p className="eyebrow mb-1">Liftio Pro · {tr('in arrivo', 'coming soon')}</p>
      <p className="font-bold">{tr(`Le prime ${limite} schede saranno sempre gratis.`, `Your first ${limite} programmes will always be free.`)}</p>
      <p className="mt-1 text-sm text-soft">
        {tr(
          'Più avanti, dalla quarta in poi servirà Liftio Pro. Per ora puoi crearne quante vuoi.',
          'Later on, from the fourth onwards you’ll need Liftio Pro. For now you can create as many as you like.',
        )}
      </p>
    </div>
  );

  if (schede.length === 0) {
    if (autonomo) {
      return (
        <div className="space-y-4 pb-24 sm:pb-0">
          {barra}
          {errore && <p className="alert-error">{errore}</p>}
          <div className="card py-14 text-center">
            <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-7 w-7"><rect x="6" y="4" width="12" height="17" rx="2" /><path d="M12 9v6M9 12h6" /></svg>
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight">{tr('Crea la tua prima scheda', 'Create your first programme')}</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
              {tr(`Scegli gli esercizi, le serie e il recupero: poi ti alleni segnando i pesi, come in palestra.`, `Choose the exercises, sets and rest: then you train logging your weights, like at the gym.`)}
            </p>
            {puoCreare && <button type="button" className="btn-primary mt-5" onClick={() => setEditor('nuova')}>{tr('+ Nuova scheda', '+ New programme')}</button>}
          </div>
          {oltreGratis && cartaPro}
          {personali > 0 && (
            <button type="button" className="btn-link text-sm" onClick={apriArchivio}>{archiviate ? tr('Nascondi le schede archiviate', 'Hide archived programmes') : tr('Schede archiviate', 'Archived programmes')}</button>
          )}
          {archiviate && archiviate.map((a) => (
            <div key={a.id} className="card flex items-center justify-between gap-3 py-3">
              <span className="min-w-0 truncate font-semibold">{a.nome}</span>
              <button type="button" className="btn-secondary shrink-0 px-3 text-sm" onClick={() => ripristina(a.id)}>{tr('Ripristina', 'Restore')}</button>
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="space-y-4 pb-24 sm:pb-0">
        {barra}
        {errore && <p className="alert-error">{errore}</p>}
        {me?.ruolo === 'CLIENTE' && me.trainer && <NotaSchedeCliente testo={me.notaSchede} />}
        <div className="card py-14 text-center">
          <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-7 w-7"><rect x="6" y="4" width="12" height="17" rx="2" /><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3" /></svg>
          </span>
          <h2 className="text-2xl font-extrabold tracking-tight">{tr('Il tuo percorso inizia qui', 'Your journey starts here')}</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">{tr('Il tuo trainer non ti ha ancora assegnato una scheda. Quando sarà pronta, la troverai in questa pagina.', 'Your trainer hasn’t assigned you a programme yet. When it’s ready, you’ll find it on this page.')}</p>
          {personali > 0 && (
            <p className="mx-auto mt-3 max-w-sm text-xs text-muted">
              {tr('Le schede che ti eri creato da solo sono in pausa e restano salvate.', 'The programmes you created yourself are on pause and stay saved.')}
            </p>
          )}
        </div>
      </div>
    );
  }

  // ---------- HOME: la scheda da fare in primo piano, poi le altre ----------
  if (schedaAperta === null) {
    const stati = schede.map((scheda) => ({ scheda, ...statoScheda(scheda), sessioneOggi: sessioneDiOggi(scheda.id) }));
    const idProssima = prossimaScheda(stati.map((x) => ({ id: x.scheda.id, ultimaData: x.ultimaData, iniziataOggi: x.serieFatte > 0, chiusaOggi: !!x.sessioneOggi })));
    const prossima = stati.find((x) => x.scheda.id === idProssima)!;
    const altre = stati.filter((x) => x !== prossima);
    const allenatoOggi = stati.some((x) => x.sessioneOggi);
    const quando = (d: Date | null) =>
      d
        ? `${tr('Ultima volta', 'Last time')} ${eOggi(d.toISOString()) ? tr('oggi', 'today') : d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })}`
        : tr('Non ancora iniziata', 'Not started yet');
    const contenuto = (x: (typeof stati)[number]) => {
      const n = x.scheda.esercizi.length;
      return tr(`${n} ${n === 1 ? 'esercizio' : 'esercizi'}, ${x.serieTotali} serie`, `${n} ${n === 1 ? 'exercise' : 'exercises'}, ${x.serieTotali} sets`);
    };
    // Schede già chiuse oggi: il feedback si può lasciare o correggere anche dopo
    const tastoFeedback = (x: (typeof stati)[number]) =>
      x.sessioneOggi && riepilogo?.id !== x.sessioneOggi.id ? (
        <button
          type="button"
          className="btn-ghost min-h-11 w-full text-sm"
          onClick={() => {
            setRiepilogo(x.sessioneOggi!);
            vaiInCima();
          }}
        >
          {x.sessioneOggi.fatica != null || x.sessioneOggi.nota ? tr('Vedi il tuo feedback', 'See your feedback') : tr('Com’è andata? Lascia un feedback', 'How did it go? Leave feedback')}
        </button>
      ) : null;
    // Solo chi si allena da solo: modifica e archivia le sue schede
    const tastiAutonomo = (scheda: Scheda) =>
      autonomo ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost min-h-11 px-3 text-sm" onClick={() => setEditor(scheda)}>{tr('Modifica', 'Edit')}</button>
          <button type="button" className={`${daArchiviare === scheda.id ? 'btn-danger' : 'btn-ghost'} min-h-11 px-3 text-sm`} onClick={() => archivia(scheda.id)}>
            {daArchiviare === scheda.id ? tr('Sicuro? Tocca ancora', 'Sure? Tap again') : tr('Archivia', 'Archive')}
          </button>
        </div>
      ) : null;
    const rigaMenu = 'flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left';
    return (
      <div className="max-w-3xl space-y-4 pb-24 sm:pb-0">
        {barra}
        {errore && <p className="alert-error">{errore}</p>}

        <RigaSettimana giorni={settimana([...Object.values(storici).flat().map((x) => x.data), ...sessioni.map((x) => x.completataIl)])} />

        {riepilogo && (
          <div className="card border-success/40 bg-success-soft">
            <p className="text-sm font-semibold text-success">{tr('Allenamento completato', 'Workout complete')}</p>
            <p className="text-3xl leading-tight font-extrabold tracking-tight break-words">{riepilogo.scheda.nome}</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-bg/40 px-3 py-2">
                <p className="text-2xl font-extrabold tabular-nums">
                  {riepilogo.serieFatte}
                  <span className="text-base font-semibold text-muted">/{riepilogo.serieTotali}</span>
                </p>
                <p className="text-xs text-muted">{tr('serie', 'sets')}</p>
              </div>
              <div className="rounded-xl bg-bg/40 px-3 py-2">
                <p className="text-2xl font-extrabold tabular-nums">
                  {Math.round(riepilogo.volume).toLocaleString(locale)}
                  <span className="text-base font-semibold text-muted"> kg</span>
                </p>
                <p className="text-xs text-muted">{tr('sollevati in totale', 'lifted in total')}</p>
              </div>
            </div>
            {!autonomo && <p className="mt-3 text-sm text-soft">{tr('Il tuo trainer vedrà che hai concluso l’allenamento.', 'Your trainer will see that you finished the workout.')}</p>}

            {/* Feedback per il trainer: com'è andata oggi */}
            <div className="mt-4 space-y-3 rounded-xl bg-bg/40 p-3">
              <p className="font-bold">{tr('Com’è andato l’allenamento?', 'How did the workout go?')}</p>
              {statoFeedback === 'salvato' ? (
                <div className="space-y-2">
                  <p className="text-sm text-success">{autonomo ? tr('✓ Salvato', '✓ Saved') : tr('✓ Inviato al tuo trainer', '✓ Sent to your trainer')}</p>
                  {riepilogo.fatica != null && (
                    <p className="text-sm">
                      {tr('Fatica', 'Effort')}: <span className="font-bold">{riepilogo.fatica}/10</span>
                    </p>
                  )}
                  {riepilogo.nota && <p className="text-sm italic text-soft break-words">“{riepilogo.nota}”</p>}
                  <button className="btn-ghost min-h-10 px-3 text-sm" onClick={() => setStatoFeedback('modifica')}>
                    {tr('Modifica', 'Edit')}
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <p className="label">{tr('Quanto è stato faticoso?', 'How hard was it?')}</p>
                    <SceltaFatica valore={fatica} onChange={setFatica} />
                  </div>
                  <div>
                    <label className="label" htmlFor="nota-finale">{autonomo ? tr('Nota (facoltativa)', 'Note (optional)') : tr('Nota per il trainer (facoltativa)', 'Note for your trainer (optional)')}</label>
                    <textarea
                      id="nota-finale"
                      className="input min-h-[72px] resize-y"
                      maxLength={1000}
                      placeholder={tr('Es. "Oggi stanco, la panca è andata bene"', 'E.g. "Tired today, bench press went well"')}
                      value={notaFinale}
                      onChange={(e) => setNotaFinale(e.target.value)}
                    />
                  </div>
                  {erroreFeedback && <p className="alert-error">{erroreFeedback}</p>}
                  <button
                    className="btn-primary min-h-12 w-full"
                    disabled={statoFeedback === 'salvo' || (fatica === null && !notaFinale.trim() && riepilogo.fatica == null && !riepilogo.nota)}
                    onClick={inviaFeedback}
                  >
                    {statoFeedback === 'salvo' ? tr('Invio…', 'Sending…') : autonomo ? tr('Salva', 'Save') : tr('Invia al trainer', 'Send to trainer')}
                  </button>
                </>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => riprendiAllenamento(riepilogo.schedaId)}>
                {tr('Riprendi', 'Resume')}
              </button>
              <button className="btn-secondary" onClick={() => setRiepilogo(null)}>
                Ok
              </button>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {/* Nota del trainer sulle schede (es. "valide fino al 17/01") */}
          {me?.ruolo === 'CLIENTE' && me.trainer && <NotaSchedeCliente testo={me.notaSchede} />}

          {/* La scheda da fare */}
          <section className="space-y-4 rounded-2xl border border-accent-strong bg-surface p-4 sm:p-6" data-prossima>
            <div>
              <p className="text-sm font-semibold text-accent-strong">
                {prossima.sessioneOggi
                  ? tr('Completata oggi', 'Done today')
                  : prossima.serieFatte > 0
                    ? tr('Allenamento in corso', 'Workout in progress')
                    : allenatoOggi
                      ? tr('La prossima volta', 'Next time')
                      : tr('Tocca a questa', 'Up next')}
              </p>
              <h2 className="text-3xl leading-tight font-extrabold break-words sm:text-4xl">{prossima.scheda.nome}</h2>
              <p className="mt-1 text-sm text-muted">
                {contenuto(prossima)}. {prossima.serieFatte > 0 ? tr(`Fatte oggi: ${prossima.serieFatte}`, `Done today: ${prossima.serieFatte}`) : quando(prossima.ultimaData)}
              </p>
            </div>
            {prossima.serieFatte > 0 && (
              <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={tr(`Avanzamento ${prossima.scheda.nome}`, `Progress ${prossima.scheda.nome}`)} aria-valuenow={prossima.serieFatte} aria-valuemin={0} aria-valuemax={prossima.serieTotali}>
                <div className="h-full rounded-full bg-accent" style={{ width: `${(prossima.serieFatte / prossima.serieTotali) * 100}%` }} />
              </div>
            )}
            <AnteprimaEsercizi nomi={prossima.scheda.esercizi.map((e) => e.nome)} />
            <button
              type="button"
              className={`${prossima.sessioneOggi || (allenatoOggi && prossima.serieFatte === 0) ? 'btn-secondary' : 'btn-primary'} min-h-14 w-full text-base`}
              onClick={() => apriScheda(prossima.scheda.id)}
            >
              {prossima.sessioneOggi
                ? tr('Riprendi allenamento', 'Resume workout')
                : prossima.serieFatte > 0
                  ? tr('Continua allenamento', 'Continue workout')
                  : tr('Inizia allenamento', 'Start workout')}
            </button>
            {tastoFeedback(prossima)}
            {tastiAutonomo(prossima.scheda)}
          </section>

          {/* Le altre schede: un tocco e si aprono */}
          {altre.map((x) => (
            <article key={x.scheda.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
              <button type="button" className={`${rigaMenu} justify-between transition-colors hover:bg-surface-2`} onClick={() => apriScheda(x.scheda.id)}>
                <span className="min-w-0">
                  <span className="block text-lg font-bold break-words">{x.scheda.nome}</span>
                  <span className="block text-sm text-muted">
                    {contenuto(x)}. {x.sessioneOggi ? <span className="font-semibold text-success">{tr('Completata oggi', 'Done today')}</span> : quando(x.ultimaData)}
                  </span>
                </span>
                <Freccia />
              </button>
              {(autonomo || (x.sessioneOggi && riepilogo?.id !== x.sessioneOggi.id)) && (
                <div className="space-y-2 px-4 pb-3">
                  {tastoFeedback(x)}
                  {tastiAutonomo(x.scheda)}
                </div>
              )}
            </article>
          ))}

          {puoCreare && (
            <button type="button" className="btn-secondary min-h-12 w-full" onClick={() => setEditor('nuova')}>{tr('+ Nuova scheda', '+ New programme')}</button>
          )}
          {oltreGratis && cartaPro}

          {/* "Guarda le mie note" già inviata: resta in vista finché il trainer non le guarda */}
          {me?.ruolo === 'CLIENTE' && me.trainer && me.richiestaNoteIl && <ChiediGuardaNote me={me} onAggiornato={setMe} />}

          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {/* Tutti gli esercizi con le serie di tutte le schede, anche quelle vecchie */}
            <button type="button" className={`${rigaMenu} transition-colors hover:bg-surface-2`} onClick={() => setStoricoPesi(true)}>
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-accent-strong" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 5-6" /></svg>
              <span className="min-w-0 flex-1 font-semibold">{tr('Storico pesi', 'Weight history')}</span>
              <Freccia />
            </button>
            {me?.ruolo === 'CLIENTE' && me.trainer && !me.richiestaNoteIl && (
              <button type="button" className={`${rigaMenu} transition-colors hover:bg-surface-2`} aria-expanded={chiediNote} onClick={() => setChiediNote(!chiediNote)}>
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-accent-strong" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{tr(`Fai vedere le note a ${me.trainer.nome}`, `Show your notes to ${me.trainer.nome}`)}</span>
                  {me.noteVisteIl && <span className="block text-sm text-muted">{tr(`Le ha guardate ${quandoBreve(me.noteVisteIl)}`, `Looked at them ${quandoBreve(me.noteVisteIl)}`)}</span>}
                </span>
                <Freccia giu={!chiediNote} su={chiediNote} />
              </button>
            )}
          </div>
          {me?.ruolo === 'CLIENTE' && me.trainer && !me.richiestaNoteIl && chiediNote && <ChiediGuardaNote me={me} onAggiornato={setMe} />}
          {storicoPesi && <Suspense fallback={<InCaricamento />}><StoricoPesi onChiudi={() => setStoricoPesi(false)} /></Suspense>}
          {/* Archivio delle schede personali: si ripristinano con un tocco */}
          {autonomo && (
            <div className="space-y-2">
              <button type="button" className="btn-link text-sm" onClick={apriArchivio}>
                {archiviate ? tr('Nascondi le schede archiviate', 'Hide archived programmes') : tr('Schede archiviate', 'Archived programmes')}
              </button>
              {archiviate && archiviate.length === 0 && <p className="text-sm text-muted">{tr('Nessuna scheda archiviata.', 'No archived programmes.')}</p>}
              {archiviate && archiviate.map((a) => (
                <div key={a.id} className="card flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0 truncate font-semibold">{a.nome}</span>
                  <button type="button" className="btn-secondary shrink-0 px-3 text-sm" onClick={() => ripristina(a.id)}>{tr('Ripristina', 'Restore')}</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------- ALLENAMENTO sulla scheda aperta ----------
  return (
    // Spazio in fondo quando c'è la barra del timer, così non copre l'ultimo esercizio.
    <div className={`mx-auto max-w-3xl space-y-4 ${timer ? (timer.rp || timer.cluster || timer.emom ? 'pb-56' : 'pb-40') : avviso ? 'pb-32' : ''}`}>
      {schede.filter((s) => s.id === schedaAperta).map((scheda) => {
        const { serieFatte, serieTotali } = statoScheda(scheda);

        return (
          <section key={scheda.id} className="space-y-3">
            {/* Barra in alto, sempre visibile: indietro, scheda, serie fatte, suono del timer */}
            <div className="sticky top-0 z-10 -mx-4 border-b border-line bg-surface/95 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3 backdrop-blur sm:-mx-6 sm:px-6">
              <div className="flex items-center gap-1">
                <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-surface-2" aria-label={tr('Torna alle mie schede', 'Back to my programmes')} onClick={tornaAllaHome}>
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
                </button>
                <h2 className="min-w-0 flex-1 truncate text-lg font-extrabold">{scheda.nome}</h2>
                <span className="shrink-0 text-sm text-muted tabular-nums">
                  <span className="font-bold text-ink">{serieFatte}</span> {tr(`di ${serieTotali} serie`, `of ${serieTotali} sets`)}
                </span>
                <button
                  type="button"
                  onClick={cambiaMuto}
                  aria-label={muto ? tr('Riattiva il suono del timer', 'Turn the timer sound back on') : tr('Silenzia il timer', 'Mute the timer')}
                  aria-pressed={muto}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-surface-2 ${muto ? 'text-muted' : 'text-soft'}`}
                >
                  <IconaVolume muto={muto} />
                </button>
              </div>
              <div className="mx-2 mt-1 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={tr('Serie completate oggi', 'Sets completed today')} aria-valuenow={serieFatte} aria-valuemin={0} aria-valuemax={serieTotali}>
                <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${serieTotali ? (serieFatte / serieTotali) * 100 : 0}%` }} />
              </div>
            </div>
            {errore && <p className="alert-error">{errore}</p>}

            {scheda.esercizi.map((es, indice) => {
              const storico = storici[es.id] || [];
              const oggi = storico.filter((x) => eOggi(x.data)).length;
              const piano = pianoSerie(es);
              const completato = oggi >= piano.length;
              const prossima = piano[oggi]; // undefined se l'esercizio è finito
              // Recupero da far partire a mano. Se la serie da fare è un rest-pause, è la sua pausa
              // (si tocca arrivati a cedimento); altrimenti il recupero dell'ultima serie fatta.
              const semplice = !es.emomSecondi && serieSemplici(piano);
              const aperto = aperti.has(es.id);
              const pausaRp = prossima?.rpSecondi ?? null;
              const recuperoManuale = pausaRp ?? (oggi > 0 ? piano[oggi - 1]?.recuperoSecondi : undefined) ?? es.recuperoSecondi;
              const recuperoInCorso = timer !== null && timer.nome === es.nome;
              // La serie migliore dell'ultimo allenamento (non l'ultima serie, che può essere una extra più leggera).
              const ultimaVolta = ultimaVoltaMigliore(storico);
              // Quanti record (serie migliori di sempre) in ogni giorno, per la medaglia accanto alla data.
              const record = recordPerGiorno(storico);
              const recordSerie = serieRecord(storico);
              // Tutte le note scritte su questo esercizio, dalla più recente.
              // (nel cluster a totale le mini-serie "12+5+4…" non sono note del cliente)
              const leMieNote = [...storico].reverse().filter((x) => x.nota && x.nota.trim() && !(es.clusterTotale && leggiMiniSerie(x.nota) && /^[\d\s+]+$/.test(x.nota)));
              // Cluster a totale: le mini-serie stanno nella nota, non la mostriamo come "tua nota"
              // Le note dell'ultimo allenamento passato, ognuna con la sua serie (vedi noteSerie.ts)
              const notePassate = noteUltimoAllenamento(storico, eOggi, (n) => !!(es.clusterTotale && leggiMiniSerie(n)));
              const clTot = es.clusterTotale ? volteScorsaCluster(storico, oggi) : null;
              // Superset / jumpset: in che gruppo sta l'esercizio e cosa viene dopo
              const gruppi = gruppiCollegati(scheda.esercizi);
              const g = gruppi[indice];
              const nelMezzo = g !== null && g.posizione < g.dimensione; // ha un "successivo" nel gruppo
              const superset = nelMezzo && es.collegamento === 'SUPERSET';
              const dopo = g ? (nelMezzo ? sigla(gruppi[indice + 1]) : `${g.lettera}1`) : null;
              const testoDopo = !g
                ? testoRecupero(es.recuperoSecondi)
                : superset
                  ? tr(`poi subito ${dopo}`, `then straight to ${dopo}`)
                  : nelMezzo
                    ? tr(`${testoRecupero(es.recuperoSecondi)}, poi ${dopo}`, `${testoRecupero(es.recuperoSecondi)}, then ${dopo}`)
                    : tr(`${testoRecupero(es.recuperoSecondi)}, poi di nuovo ${dopo}`, `${testoRecupero(es.recuperoSecondi)}, then ${dopo} again`);

              return (
                <Fragment key={es.id}>
                {/* Inizio di un superset/jumpset: un'intestazione spiega come si fa */}
                {g && g.posizione === 1 && (
                  <div className="rounded-2xl border border-accent-strong/50 bg-accent-soft px-4 py-3">
                    <p className="text-xs font-bold tracking-[0.14em] text-accent-strong uppercase">
                      {g.nome} {g.lettera}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-soft">
                      {scheda.esercizi
                        .slice(g.inizio, g.fine + 1)
                        .map((e, k) => `${g.lettera}${k + 1} ${e.nome}`)
                        .join(' + ')}
                      .{' '}
                      {g.nome === 'Jumpset'
                        ? tr('Alterna gli esercizi, con il recupero tra uno e l’altro.', 'Alternate the exercises, resting between each one.')
                        : g.nome === tr('Circuito', 'Circuit')
                          ? tr('Alterna gli esercizi nell’ordine: l’app ti dice quando recuperare.', 'Alternate the exercises in order: the app tells you when to rest.')
                          : tr('Alterna gli esercizi senza recupero; recuperi a fine giro.', 'Alternate the exercises without resting; rest at the end of each round.')}
                    </p>
                  </div>
                )}
                <article
                  id={`esercizio-${es.id}`}
                  className={`card scroll-mt-24 space-y-4 transition ${!aperto ? '!p-2.5' : ''} ${completato ? 'border-success/30' : g ? 'border-accent-strong/50' : ''} ${
                    g && g.posizione > 1 ? '!mt-2' : ''
                  }`}
                >
                  {/* Chiuso: una riga con nome e programma; un tocco lo apre. Aperto: tutto quello che serve per la serie */}
                  <header className="flex items-center gap-3">
                    {!aperto && <MiniaturaEsercizio nome={es.nome} piccola />}
                    <h3 className="min-w-0 flex-1">
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-center gap-2 text-left"
                        aria-expanded={aperto}
                        onClick={() =>
                          setAperti((prev) => {
                            const n = new Set(prev);
                            if (!n.delete(es.id)) n.add(es.id);
                            return n;
                          })
                        }
                      >
                        <span className="min-w-0 flex-1">
                          <span className={`block leading-snug font-extrabold tracking-tight break-words ${aperto ? 'text-xl sm:text-2xl' : 'text-base'}`}>
                            {g && <span className="mr-1.5 text-accent-strong">{sigla(g)}</span>}
                            {es.nome}
                          </span>
                          <span className="mt-0.5 block text-sm font-normal text-muted">
                            {!aperto && completato ? (
                              <span className="font-semibold text-success">{tr(`✓ ${oggi} di ${piano.length} serie fatte`, `✓ ${oggi} of ${piano.length} sets done`)}</span>
                            ) : !aperto && oggi > 0 ? (
                              tr(`${oggi} di ${piano.length} serie fatte`, `${oggi} of ${piano.length} sets done`)
                            ) : (
                              <>
                                {riassuntoSerie(es)}
                                {aperto && semplice && <> · {g ? testoDopo : recuperoBreve(es.recuperoSecondi)}</>}
                                {aperto && !semplice && g && <> · {testoDopo}</>}
                              </>
                            )}
                          </span>
                          {aperto && ultimaVolta && !completato && (
                            <span className="block text-sm font-normal text-muted">
                              {tr('Ultima volta', 'Last time')}{' '}
                              <span className="font-bold text-ink">
                                {es.aTempo
                                  ? `${ultimaVolta.pesoUsato > 0 ? `${scriviNumero(ultimaVolta.pesoUsato)} kg · ` : ''}${testoTempo(ultimaVolta.repsFatte)}`
                                  : `${scriviNumero(ultimaVolta.pesoUsato)} kg × ${ultimaVolta.repsFatte}`}
                              </span>
                            </span>
                          )}
                        </span>
                        {!aperto && <Freccia giu />}
                      </button>
                    </h3>
                    {aperto && <MiniaturaEsercizio nome={es.nome} />}
                  </header>
                  {aperto && (<>

                  {/* Le serie una per riga, nell'ordine: fatte in verde (peso × reps), quella di adesso evidenziata.
                      L'EMOM (anche 60 giri) resta con le caselle Giri · Reps · Ogni e i pallini. */}
                  {es.emomSecondi ? (
                    <>
                      <TessereEsercizio
                        serie={piano.length}
                        ripetizioni={testoReps(es.repsTarget, es.repsMax, es.piuMax, es.rpSecondi, es.cluster)}
                        recuperoSecondi={es.recuperoSecondi}
                        senzaRecupero={superset}
                        emomSecondi={es.emomSecondi}
                      />
                      <div className="flex items-center gap-1.5" aria-label={tr(`${oggi} giri su ${piano.length} fatti oggi`, `${oggi} of ${piano.length} rounds done today`)}>
                        {piano.map((_, i) => (
                          <span key={i} className={`h-2 flex-1 rounded-full ${i < oggi ? (completato ? 'bg-success' : 'bg-accent') : 'bg-surface-2'}`} />
                        ))}
                      </div>
                    </>
                  ) : semplice ? (
                    <SerieInRiga piano={piano} fatte={storico.filter((x) => eOggi(x.data))} />
                  ) : (
                    <ElencoSerie
                      piano={piano}
                      fatte={storico.filter((x) => eOggi(x.data))}
                      senzaRecupero={superset}
                      dopoSuperset={superset ? testoDopo : undefined}
                    />
                  )}

                  {es.descrizione && (
                    <div className="rounded-xl border-l-4 border-accent-strong bg-accent-soft px-3 py-2.5">
                      <p className="text-xs font-semibold tracking-wide text-accent-strong uppercase">{tr('Dal tuo trainer', 'From your trainer')}</p>
                      <p className="mt-1 text-sm leading-relaxed text-soft">{es.descrizione}</p>
                    </div>
                  )}

                  {storiciFalliti.has(es.id) ? (
                    <div className="space-y-2">
                      <p className="alert-error">{tr('Non sono riuscito a caricare le tue serie di questo esercizio.', 'I couldn’t load your sets for this exercise.')}</p>
                      {erroreEsercizio?.id === es.id && <p className="alert-error">{erroreEsercizio.testo}</p>}
                      <button className="btn-secondary min-h-12 w-full" onClick={() => ricaricaStorico(es)}>
                        {tr('Riprova a caricare', 'Try loading again')}
                      </button>
                    </div>
                  ) : completato ? (
                    <p className="alert-success">{tr('Esercizio completato per oggi. Ottimo lavoro!', 'Exercise done for today. Great work!')}</p>
                  ) : (
                    <>
                      {/* Cosa fare nella prossima serie (cluster, + max, rp, Max, serie aggiunte) è già scritto nell'elenco qui sopra */}
                      {es.clusterTotale && clTot?.esito && <p className="rounded-xl bg-success-soft px-4 py-3 text-sm font-semibold text-soft">{clTot.esito}</p>}

                      {/* Le note dell'ultimo allenamento con note, ognuna accanto alla sua serie e al suo carico:
                          utili da rileggere prima di iniziare */}
                      {notePassate && notePassate.note.length > 0 && (
                        <div className="rounded-xl border-l-4 border-accent-strong bg-surface-2 px-4 py-3 text-sm text-muted">
                          <p>
                            {notePassate.note.length === 1 ? tr('La tua nota del', 'Your note from') : tr('Le tue note del', 'Your notes from')}{' '}
                            {new Date(notePassate.data).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })}:
                          </p>
                          <ul className="mt-1 space-y-1">
                            {notePassate.note.map(({ serie: x, numero }) => (
                              <li key={x.id ?? `${x.data}-${numero}`}>
                                <span className="font-bold text-accent-strong">S{numero}</span>{' '}
                                <span className="font-semibold text-soft">
                                  {es.aTempo
                                    ? `${x.pesoUsato > 0 ? `${scriviNumero(x.pesoUsato)} kg · ` : ''}${testoTempo(x.repsFatte)}`
                                    : `${scriviNumero(x.pesoUsato)} kg × ${x.repsFatte}`}
                                </span>{' '}
                                · <span className="italic text-soft">“{x.nota}”</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className={`grid gap-3 ${es.clusterTotale ? 'grid-cols-1' : 'grid-cols-2'}`}>
                        <div className={es.aTempo ? 'col-span-2' : ''}>
                        <Stepper
                          etichetta={tr('Peso (kg)', 'Weight (kg)')}
                          valore={peso[es.id] || ''}
                          passo={2.5}
                          minimo={0}
                          decimali
                          onChange={(v) => setPeso((prev) => ({ ...prev, [es.id]: v }))}
                        />
                        </div>
                        {es.aTempo && (
                          <CampoTempo
                            valore={reps[es.id] || ''}
                            obiettivo={prossima ? testoTempoObiettivo(prossima.reps, prossima.repsMax) : ''}
                            onChange={(v) => setReps((prev) => ({ ...prev, [es.id]: v }))}
                          />
                        )}
                        {!es.clusterTotale && !es.aTempo && <Stepper
                          etichetta={tr('Ripetizioni', 'Reps')}
                          valore={reps[es.id] || ''}
                          passo={1}
                          minimo={1}
                          decimali={false}
                          segnaposto={prossima ? (prossima.cluster ? String(repsTotali(prossima)) : testoReps(prossima.reps, prossima.repsMax)) : '0'}
                          onChange={(v) => setReps((prev) => ({ ...prev, [es.id]: v }))}
                        />}
                      </div>

                      {notaAperta === es.id && (
                        <input
                          className="input"
                          autoFocus
                          aria-label={tr('Nota per il trainer', 'Note for your trainer')}
                          placeholder={tr('Per il trainer, es. "fastidio alla spalla"', 'For your trainer, e.g. "shoulder discomfort"')}
                          value={nota[es.id] || ''}
                          maxLength={500}
                          onChange={(e) => setNota({ ...nota, [es.id]: e.target.value })}
                        />
                      )}

                      {erroreEsercizio?.id === es.id && <p className="alert-error">{erroreEsercizio.testo}</p>}

                      {es.clusterTotale ? (
                        <PannelloClusterTotale
                          rm={es.repsTarget ?? 12}
                          totale={es.clusterTotale}
                          esId={es.id}
                          pausa={es.rpSecondi ?? 15}
                          mini={miniCluster[es.id] || []}
                          volteScorsa={clTot?.scorsa ?? null}
                          occupato={inInvio.has(es.id)}
                          onMini={(n) => void miniFatta(es, n)}
                          onAnnulla={() => annullaMini(es)}
                        />
                      ) : <button
                        className="btn-primary min-h-14 w-full text-base"
                        disabled={inInvio.has(es.id)}
                        onClick={() => handleRegistra(es)}
                      >
                        {inInvio.has(es.id)
                          ? tr('Salvo…', 'Saving…')
                          : es.emomSecondi
                            ? tr(`Registra giro ${oggi + 1} di ${piano.length}`, `Log round ${oggi + 1} of ${piano.length}`)
                            : tr(`Registra serie ${oggi + 1} di ${piano.length}`, `Log set ${oggi + 1} of ${piano.length}`)}
                      </button>}
                      {/* EMOM: il timer fa partire un giro ogni N secondi; alla fine si segnano tutti i giri in un tocco */}
                      {es.emomSecondi ? (
                        <>
                          <button type="button" className="btn-secondary min-h-12 w-full gap-2" disabled={recuperoInCorso} onClick={() => avviaEmom(es)}>
                            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="12" cy="13" r="8" />
                              <path d="M12 9v4l2.5 2.5M9.5 2.5h5" />
                            </svg>
                            {recuperoInCorso
                              ? tr('EMOM in corso…', 'EMOM running…')
                              : tr(`Avvia EMOM · ${piano.length} giri ogni ${es.emomSecondi}s`, `Start EMOM · ${piano.length} rounds every ${es.emomSecondi}s`)}
                          </button>
                          {piano.length - oggi > 1 && (
                            <button type="button" className="btn-ghost min-h-11 w-full border border-dashed border-accent-strong/50 text-accent-strong" disabled={inInvio.has(es.id)} onClick={() => registraTuttiGiri(es, piano.length - oggi)}>
                              {tr(`Segna tutti i ${piano.length - oggi} giri con questo peso e queste reps`, `Log all ${piano.length - oggi} rounds with this weight and reps`)}
                            </button>
                          )}
                        </>
                      ) : null}
                      {/* Recupero anche a mano: ben visibile, per ricordare di rispettarlo tra una serie e l'altra.
                          (Dopo "Registra serie" parte comunque da solo.) */}
                      {!es.emomSecondi && !es.clusterTotale && pausaRp !== null && recuperoManuale > 0 && (
                        <button
                          type="button"
                          className="btn-secondary min-h-12 w-full gap-2"
                          disabled={recuperoInCorso}
                          onClick={() =>
                            prossima?.cluster
                              ? avviaPausaCluster(es.nome, recuperoManuale, 1, prossima.cluster)
                              : pausaRp !== null
                                ? avviaPausaRp(es.nome, recuperoManuale, prossima?.recuperoSecondi)
                                : avviaRecupero(es.nome, recuperoManuale)
                          }
                        >
                          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="13" r="8" />
                            <path d="M12 9v4l2.5 2.5M9.5 2.5h5" />
                          </svg>
                          {recuperoInCorso
                            ? tr('Recupero in corso…', 'Rest in progress…')
                            : prossima?.cluster
                              ? tr(`Fatta mini-serie 1 di ${prossima.cluster} · pausa ${recuperoManuale}s`, `Mini-set 1 of ${prossima.cluster} done · ${recuperoManuale}s break`)
                              : pausaRp !== null
                              ? tr(`Avvia pausa rp · ${formattaTempo(recuperoManuale)}`, `Start RP break · ${formattaTempo(recuperoManuale)}`)
                              : tr(`Avvia recupero · ${formattaTempo(recuperoManuale)}`, `Start rest · ${formattaTempo(recuperoManuale)}`)}
                        </button>
                      )}
                    </>
                  )}

                  {/* Azioni secondarie, piccole e in basso: non rubano spazio al bottone principale */}
                  <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 sm:flex">
                    {/* Solo link web normali: un link "javascript:" non viene mai reso cliccabile */}
                    {es.videoUrl && /^https?:\/\//i.test(es.videoUrl) && (
                      <a href={es.videoUrl} target="_blank" rel="noreferrer" className="btn-ghost flex-1">
                        {tr('Video esercizio', 'Exercise video')}
                      </a>
                    )}
                    {/* Recupero a mano (dopo "Registra serie" parte da solo) */}
                    {!completato && !es.emomSecondi && !es.clusterTotale && !superset && pausaRp === null && recuperoManuale > 0 && !timer && (
                      <button type="button" className="btn-ghost flex-1 whitespace-nowrap" onClick={() => avviaRecupero(es.nome, recuperoManuale)}>
                        {tr(`Recupero ${formattaTempo(recuperoManuale)}`, `Rest ${formattaTempo(recuperoManuale)}`)}
                      </button>
                    )}
                    {oggi > 0 && (
                      <button
                        type="button"
                        className={`btn-ghost flex-1 whitespace-nowrap ${correggi === es.id ? 'bg-accent-soft text-accent-strong' : ''}`}
                        aria-expanded={correggi === es.id}
                        onClick={() => setCorreggi(correggi === es.id ? null : es.id)}
                      >
                        {tr('Correggi serie', 'Edit sets')}
                      </button>
                    )}
                    {!completato && (
                      <button
                        className={`btn-ghost flex-1 ${nota[es.id] ? 'text-accent-strong' : ''}`}
                        onClick={() => setNotaAperta(notaAperta === es.id ? null : es.id)}
                      >
                        {nota[es.id] ? tr('Nota pronta', 'Note ready') : tr('Aggiungi nota', 'Add note')}
                      </button>
                    )}
                    {leMieNote.length > 0 && (
                      <button
                        className={`btn-ghost flex-1 ${noteAperte === es.id ? 'bg-accent-soft text-accent-strong' : ''}`}
                        aria-expanded={noteAperte === es.id}
                        onClick={() => setNoteAperte(noteAperte === es.id ? null : es.id)}
                      >
                        {tr('Le tue note', 'Your notes')} ({leMieNote.length})
                      </button>
                    )}
                    <button
                      className={`btn-ghost flex-1 ${progressiAperti === es.id ? 'bg-accent-soft text-accent-strong' : ''}`}
                      aria-expanded={progressiAperti === es.id}
                      onClick={() => setProgressiAperti(progressiAperti === es.id ? null : es.id)}
                    >
                      <span className="inline-flex items-center justify-center gap-1.5">
                        {/* icona grafico */}
                        <svg className="shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M3 3v18h18" />
                          <path d="m7 15 4-4 3 3 5-6" />
                        </svg>
                        {tr('Storico carichi', 'Load history')}
                      </span>
                    </button>
                  </div>

                  {/* Serie già fatte oggi: si possono correggere o eliminare se c'è stato un errore */}
                  {oggi > 0 && correggi === es.id && (
                    <div>
                      <p className="label">{tr('Serie di oggi', 'Today’s sets')}</p>
                      <p className="-mt-1 mb-2 text-xs text-muted">{tr('Tocca la matita per correggere peso, ripetizioni o nota.', 'Tap the pencil to correct weight, reps or note.')}</p>
                      <TabellaSerie conAzioni aTempo={!!es.aTempo}>
                        {storico
                          .filter((x) => eOggi(x.data))
                          .map((s, i) => (
                            <SerieRiga
                              key={s.id}
                              aTempo={!!es.aTempo}
                              serie={s}
                              etichetta={tr(`Serie ${i + 1}`, `Set ${i + 1}`)}
                              prima={String(i + 1)}
                              record={recordSerie.has(s.id)}
                              onModificata={(nuova) => sostituisciSerie(es.id, nuova)}
                              onEliminata={(id) => rimuoviSerie(es.id, id)}
                            />
                          ))}
                      </TabellaSerie>
                    </div>
                  )}

                  {/* Tutte le note scritte su questo esercizio, con data e serie: si possono anche correggere */}
                  {noteAperte === es.id && leMieNote.length > 0 && (
                    <div className="space-y-2 border-t border-line pt-4">
                      <p className="label">{tr(`Le tue note su ${es.nome}`, `Your notes on ${es.nome}`)}</p>
                      <TabellaSerie conAzioni primaColonna={tr('Data', 'Date')} aTempo={!!es.aTempo}>
                        {leMieNote.map((r) => (
                          <SerieRiga
                            key={r.id}
                            aTempo={!!es.aTempo}
                            serie={r}
                            etichetta={new Date(r.data).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })}
                            prima={new Date(r.data).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })}
                            onModificata={(nuova) => sostituisciSerie(es.id, nuova)}
                            onEliminata={(id) => rimuoviSerie(es.id, id)}
                          />
                        ))}
                      </TabellaSerie>
                    </div>
                  )}

                  {progressiAperti === es.id && (
                    <div className="space-y-3 border-t border-line pt-4">
                      <Suspense fallback={<InCaricamento />}><ProgressoChart storico={storico} /></Suspense>
                      {/* Le serie raggruppate per giorno, dal più recente (ultimi 5 giorni): si possono correggere */}
                      {storico.length > 0 && (
                        <div className="space-y-3">
                          <p className="label">{tr('Le tue serie, giorno per giorno', 'Your sets, day by day')}</p>
                          {seriePerGiorno(storico)
                            .slice(0, 5)
                            .map((giorno) => (
                              <div key={giorno.chiave} className="space-y-2">
                                <IntestazioneGiorno
                                  titolo={eOggi(giorno.data) ? tr('Oggi', 'Today') : new Date(giorno.data).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
                                  serie={giorno.serie.length}
                                  volumeKg={volumeSerie(giorno.serie)}
                                  record={record.get(giorno.chiave) ?? 0}
                                />
                                <TabellaSerie conAzioni aTempo={!!es.aTempo}>
                                  {giorno.serie.map((r, i) => (
                                    <SerieRiga
                                      key={r.id}
                                      aTempo={!!es.aTempo}
                                      serie={r}
                                      etichetta={tr(`Serie ${i + 1}`, `Set ${i + 1}`)}
                                      prima={String(i + 1)}
                                      record={recordSerie.has(r.id)}
                                      onModificata={(nuova) => sostituisciSerie(es.id, nuova)}
                                      onEliminata={(id) => rimuoviSerie(es.id, id)}
                                    />
                                  ))}
                                </TabellaSerie>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  )}
                  </>)}
                </article>
                </Fragment>
              );
            })}

            {/* Fine allenamento: salva il riepilogo e torna alla home */}
            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <h3 className="mb-2 text-xl font-extrabold tracking-tight">{tr('Hai concluso per oggi?', 'Done for today?')}</h3>
              <p className="mb-4 text-sm leading-relaxed text-muted">{tr('Salva il riepilogo dell’allenamento per condividerlo con il tuo trainer.', 'Save the workout summary to share it with your trainer.')}</p>
              {serieFatte < serieTotali && (
                <p className="mb-3 text-sm text-muted">
                  {tr(`Mancano ${serieTotali - serieFatte} serie: puoi chiudere lo stesso.`, `${serieTotali - serieFatte} sets left: you can finish anyway.`)}
                </p>
              )}
              <button
                className={`min-h-14 w-full text-base ${
                  serieFatte >= serieTotali ? 'btn-primary' : 'btn-secondary'
                }`}
                disabled={inChiusura}
                onClick={() => handleCompleta(scheda)}
              >
                {inChiusura ? tr('Salvo…', 'Saving…') : tr('Allenamento completato', 'Workout complete')}
              </button>
            </div>
          </section>
        );
      })}

      {/* Superset: niente recupero, si passa subito al prossimo esercizio */}
      {!timer && avviso && (
        <div
          role="status"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-accent-strong/60 bg-surface/95 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.3)] backdrop-blur"
        >
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">{tr('Niente recupero · tocca a', 'No rest · up next')}</p>
              <p className="truncate text-xl font-black text-accent-strong">{avviso}</p>
            </div>
            <button className="btn-secondary" onClick={() => setAvviso(null)}>
              Ok
            </button>
          </div>
        </div>
      )}

      {/* Barra del recupero, fissa in basso dove arriva il pollice */}
      {timer && (
        <div data-barra-timer className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.3)] backdrop-blur">
          {/* La prima volta: "Ti avviso a fine recupero?" (notifica anche fuori dall'app) */}
          <DomandaNotifica />
          <div className="absolute inset-x-0 top-0 h-1 bg-surface-2">
            <div
              className="h-full bg-accent transition-[width] duration-300 ease-linear"
              style={{ width: `${timer.totale ? Math.max(0, Math.min(100, ((timer.fine - ora) / timer.totale) * 100)) : 0}%` }}
            />
          </div>
          <div className="mx-auto max-w-3xl">
            <p className="min-w-0 flex-1 truncate text-xs text-muted">
              {timer.emom
                ? recuperoFinito && timer.emom.giro >= timer.emom.giri
                  ? tr('EMOM finito', 'EMOM done')
                  : tr(`EMOM · giro ${timer.emom.giro} di ${timer.emom.giri}`, `EMOM · round ${timer.emom.giro} of ${timer.emom.giri}`)
                : timer.clusterTot
                ? recuperoFinito
                  ? tr(`Via! · fatte ${timer.clusterTot.fatte} di ${timer.clusterTot.totale}`, `Go! · ${timer.clusterTot.fatte} of ${timer.clusterTot.totale} done`)
                  : tr(`Pausa cluster · fatte ${timer.clusterTot.fatte} di ${timer.clusterTot.totale}`, `Cluster break · ${timer.clusterTot.fatte} of ${timer.clusterTot.totale} done`)
                : timer.cluster
                ? recuperoFinito
                  ? tr('Pausa finita', 'Break over')
                  : tr(`Pausa cluster · ${timer.cluster.fatte} di ${timer.cluster.totale} fatte`, `Cluster break · ${timer.cluster.fatte} of ${timer.cluster.totale} done`)
                : timer.rp
                ? recuperoFinito
                  ? tr('Pausa rp finita', 'RP break over')
                  : tr('Pausa rp', 'RP break')
                : recuperoFinito
                  ? tr('Recupero finito', 'Rest over')
                  : tr('Recupero', 'Rest')}{' '}
              · {timer.nome}
            </p>
              {timer.emom && recuperoFinito && timer.emom.giro >= timer.emom.giri ? (
                <p className="truncate text-sm text-soft">{tr('Ora segna i giri fatti', 'Now log your rounds')}</p>
              ) : timer.poi && (
                <p className="truncate text-sm text-soft">
                  {tr('Poi', 'Next')}: <span className="font-bold text-ink">{timer.poi}</span>
                </p>
              )}
          </div>
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className={`text-3xl leading-tight font-black tabular-nums ${recuperoFinito ? 'text-success' : 'text-accent-strong'}`}>
                {timer.emom && recuperoFinito && timer.emom.giro >= timer.emom.giri ? tr('Fatto!', 'Done!') : recuperoFinito ? tr('Via!', 'Go!') : formattaTempo(secondiRimasti)}
              </p>
            </div>
            {!recuperoFinito && !timer.clusterTot &&
              [-15, 15].map((s) => (
                <button
                  key={s}
                  type="button"
                  className="btn-ghost shrink-0 px-3 tabular-nums"
                  aria-label={s > 0 ? tr(`Aggiungi ${s} secondi`, `Add ${s} seconds`) : tr(`Togli ${-s} secondi`, `Remove ${-s} seconds`)}
                  onClick={() => cambiaTempo(s)}
                >
                  {s > 0 ? `+${s}s` : `−${-s}s`}
                </button>
              ))}
            <button className="btn-secondary shrink-0" onClick={() => setTimer(null)}>
              {recuperoFinito ? tr('Chiudi', 'Close') : tr('Salta', 'Skip')}
            </button>
          </div>
          {/* Rest-pause: fatto il mini-set (anche prima che finisca la pausa), parte il recupero vero */}
          {/* Cluster: fatta la mini-serie, parte la pausa per quella dopo */}
          {timer.cluster && timer.cluster.fatte + 1 < timer.cluster.totale ? (
            <div className="mx-auto mt-2 max-w-3xl">
              <button
                className={`${recuperoFinito ? 'btn-primary' : 'btn-secondary'} min-h-11 w-full`}
                onClick={() => avviaPausaCluster(timer.nome, timer.cluster!.secondi, timer.cluster!.fatte + 1, timer.cluster!.totale)}
              >
                {tr(
                  `Fatta mini-serie ${timer.cluster.fatte + 1} di ${timer.cluster.totale} · pausa ${timer.cluster.secondi}s`,
                  `Mini-set ${timer.cluster.fatte + 1} of ${timer.cluster.totale} done · ${timer.cluster.secondi}s break`,
                )}
              </button>
            </div>
          ) : null}
          {timer.rp && timer.recuperoDopo ? (
            <div className="mx-auto mt-2 max-w-3xl">
              <button className={`${recuperoFinito ? 'btn-primary' : 'btn-secondary'} min-h-11 w-full`} onClick={() => avviaRecupero(timer.nome, timer.recuperoDopo!)}>
                {tr(`Fatto il rest-pause · avvia recupero ${formattaTempo(timer.recuperoDopo)}`, `Rest-pause done · start rest ${formattaTempo(timer.recuperoDopo)}`)}
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
