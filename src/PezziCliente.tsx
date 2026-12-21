import { useState } from 'react';
import { GiornoSettimana } from './prossimaScheda';
import { immagineEsercizio } from './immaginiEsercizi';
import { SerieDaFare, testoReps, testoTempo, testoTempoObiettivo } from './serie';
import { impostaSuono, impostaVolume, leggiVolume, provaSuono, sbloccaAudio, suonoAttivo } from './suono';
import { locale, tr } from './lingua';

// Pezzi grafici della home e dell'allenamento del cliente.

export const Freccia = ({ giu = false, su = false }: { giu?: boolean; su?: boolean }) => (
  <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 text-muted transition-transform ${giu ? 'rotate-90' : su ? '-rotate-90' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

const Spunta = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

// La settimana in una riga: spunta sui giorni allenati, cerchio su oggi.
export function RigaSettimana({ giorni }: { giorni: GiornoSettimana[] }) {
  const fatti = giorni.filter((g) => g.allenato).length;
  return (
    <div className="flex justify-between gap-1" role="img" aria-label={tr(`Questa settimana: ${fatti} giorni di allenamento`, `This week: ${fatti} training days`)}>
      {giorni.map((g) => (
        <div key={g.data.getTime()} className="flex flex-col items-center gap-1.5 text-xs text-muted" aria-hidden="true">
          <span className="uppercase">{g.data.toLocaleDateString(locale, { weekday: 'narrow' })}</span>
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
              g.allenato ? 'bg-success-soft text-success' : 'bg-surface text-soft'
            } ${g.oggi ? 'shadow-[inset_0_0_0_2px_var(--color-accent-strong)]' : ''}`}
          >
            {g.allenato ? <Spunta /> : g.data.getDate()}
          </span>
        </div>
      ))}
    </div>
  );
}

// Anteprima degli esercizi di una scheda: le prime immagini, poi "+3".
export function AnteprimaEsercizi({ nomi }: { nomi: string[] }) {
  const immagini = nomi.map(immagineEsercizio).filter((x): x is string => !!x);
  if (immagini.length === 0) return null;
  const mostrate = immagini.slice(0, immagini.length === 4 ? 4 : 3);
  const altri = nomi.length - mostrate.length;
  return (
    <div className="flex gap-2.5" aria-hidden="true">
      {mostrate.map((src, i) => (
        <img key={i} src={src} alt="" width={72} height={72} loading="lazy" className="h-[4.5rem] w-[4.5rem] min-w-0 rounded-xl border border-line object-cover" />
      ))}
      {altri > 0 && <span className="flex h-[4.5rem] w-12 items-center justify-center rounded-xl bg-surface-2 text-sm font-bold text-soft">+{altri}</span>}
    </div>
  );
}

// Le serie si possono mostrare in caselle affiancate solo se non hanno niente da spiegare:
// con note, tecniche (+ max, rest-pause, cluster) o recuperi diversi serve l'elenco completo.
export function serieSemplici(piano: SerieDaFare[]): boolean {
  return (
    piano.length <= 10 &&
    piano.every((s) => !s.nota && !s.piuMax && s.rpSecondi == null && !s.cluster && !s.totale && s.recuperoSecondi === piano[0].recuperoSecondi)
  );
}

// Serie affiancate: fatte in verde (peso e reps), quella di adesso evidenziata, le altre con l'obiettivo.
export function SerieInRiga({ piano, fatte }: { piano: SerieDaFare[]; fatte: { pesoUsato: number; repsFatte: number }[] }) {
  const numero = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 2 });
  const colonne = piano.length <= 5 ? piano.length : piano.length === 6 ? 3 : piano.length <= 8 ? 4 : 5;
  return (
    <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${colonne}, minmax(0, 1fr))` }} aria-label={tr(`${fatte.length} serie su ${piano.length} fatte oggi`, `${fatte.length} of ${piano.length} sets done today`)}>
      {piano.map((s, i) => {
        const fatta = i < fatte.length ? fatte[i] : null;
        const ora = i === fatte.length;
        const obiettivo = s.aTempo ? testoTempoObiettivo(s.reps, s.repsMax) : testoReps(s.reps, s.repsMax);
        return (
          <li
            key={i}
            aria-current={ora ? 'step' : undefined}
            className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-xl px-0.5 text-center leading-tight tabular-nums ${
              fatta ? 'bg-success-soft text-success' : ora ? 'bg-accent-soft text-accent-strong shadow-[inset_0_0_0_2px_var(--color-accent-strong)]' : 'bg-surface-2 text-muted'
            }`}
          >
            {fatta ? (
              s.aTempo ? (
                <>
                  <span className="text-sm font-extrabold">{testoTempo(fatta.repsFatte)}</span>
                  <span className="text-xs font-semibold">{fatta.pesoUsato > 0 ? `${numero(fatta.pesoUsato)} kg` : '✓'}</span>
                </>
              ) : (
                <>
                  <span className="text-[0.8rem] font-extrabold tracking-tight whitespace-nowrap">{numero(fatta.pesoUsato)} kg</span>
                  <span className="text-xs font-semibold">× {fatta.repsFatte}</span>
                </>
              )
            ) : (
              <>
                <span className="text-sm font-extrabold">{s.numero}</span>
                <span className="text-xs font-medium">{obiettivo}</span>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// Icona altoparlante: con le onde se il suono è attivo, con la X se è silenziato.
export function IconaVolume({ muto }: { muto: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
      {muto ? (
        <path d="m16 9 5 6m0-6-5 6" />
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 5.5a9 9 0 0 1 0 13" />
        </>
      )}
    </svg>
  );
}

// Impostazioni: volume del suono di fine recupero (salvato su questo telefono).
export function ImpostazioneVolume() {
  const [volume, setVolume] = useState(() => (suonoAttivo() ? leggiVolume() : 0));
  function cambia(valore: number) {
    setVolume(valore);
    impostaVolume(valore);
    impostaSuono(valore > 0);
  }
  const prova = () => {
    sbloccaAudio();
    provaSuono();
  };
  return (
    <div>
      <label htmlFor="volume-timer" className="label">{tr('Volume del timer', 'Timer volume')}</label>
      <div className="flex min-h-12 items-center gap-3 rounded-xl border border-line bg-field px-4 text-accent-strong">
        <IconaVolume muto={volume === 0} />
        <input
          id="volume-timer"
          type="range"
          min={0}
          max={100}
          step={5}
          value={volume}
          aria-valuetext={volume === 0 ? tr('silenziato', 'muted') : `${volume}%`}
          onChange={(e) => cambia(Number(e.target.value))}
          onPointerUp={prova}
          onKeyUp={prova}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-accent-strong"
        />
        <span className="w-10 text-right text-sm font-semibold tabular-nums text-soft">{volume}%</span>
      </div>
    </div>
  );
}
