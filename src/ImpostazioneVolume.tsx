import { useState } from 'react';
import { impostaSuono, impostaVolume, leggiVolume, provaSuono, sbloccaAudio, suonoAttivo } from './suono';
import { tr } from './lingua';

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
