import { useEffect, useRef, useState } from 'react';
import { tr } from './lingua';
import { testoTempo } from './serie';

// Esercizi a tempo (plank e simili): il cliente segna minuti e secondi, oppure usa il cronometro.
// Il valore è sempre in SECONDI, come stringa (come le reps negli altri esercizi).

const CONTO_ALLA_ROVESCIA = 3; // secondi per mettersi in posizione

function Campo({ etichetta, valore, massimo, onChange }: { etichetta: string; valore: number; massimo: number; onChange: (n: number) => void }) {
  const limita = (n: number) => Math.max(0, Math.min(massimo, Math.round(n) || 0));
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-field transition focus-within:border-accent-strong focus-within:ring-2 focus-within:ring-accent-strong/15">
      <span className="block pt-2 text-center text-xs font-medium text-muted">{etichetta}</span>
      <div className="flex items-stretch">
        <button type="button" aria-label={tr(`Diminuisci ${etichetta}`, `Decrease ${etichetta}`)} className="w-9 shrink-0 text-2xl font-medium text-soft transition hover:bg-surface-2 active:bg-accent-soft min-[380px]:w-10" onClick={() => onChange(limita(valore - (massimo === 59 ? 5 : 1)))}>
          −
        </button>
        <input
          className="min-h-13 w-full min-w-0 bg-transparent text-center text-[clamp(1.25rem,7vw,1.75rem)] font-bold tracking-tight tabular-nums outline-none"
          inputMode="numeric"
          aria-label={etichetta}
          value={String(valore)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onChange(limita(Number(e.target.value.replace(/\D/g, ''))))}
        />
        <button type="button" aria-label={tr(`Aumenta ${etichetta}`, `Increase ${etichetta}`)} className="w-9 shrink-0 text-2xl font-medium text-soft transition hover:bg-surface-2 active:bg-accent-soft min-[380px]:w-10" onClick={() => onChange(limita(valore + (massimo === 59 ? 5 : 1)))}>
          +
        </button>
      </div>
    </div>
  );
}

export function CampoTempo({ valore, obiettivo, onChange }: { valore: string; obiettivo: string; onChange: (secondi: string) => void }) {
  const totale = Math.max(0, Math.round(Number(valore)) || 0);
  const minuti = Math.floor(totale / 60);
  const secondi = totale % 60;
  // cronometro: null = fermo; altrimenti quando è partito (dopo il conto alla rovescia)
  const [partito, setPartito] = useState<number | null>(null);
  const [ora, setOra] = useState(0);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (partito === null) return;
    timer.current = window.setInterval(() => setOra(Date.now()), 200);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [partito]);

  const trascorsi = partito === null ? 0 : (ora - partito) / 1000;
  const inPreparazione = partito !== null && trascorsi < 0;

  function avvia() {
    const adesso = Date.now();
    setOra(adesso);
    setPartito(adesso + CONTO_ALLA_ROVESCIA * 1000);
    try {
      navigator.vibrate?.(30);
    } catch {
      /* non tutti i telefoni vibrano */
    }
  }
  function ferma() {
    const fatti = Math.max(0, Math.floor((Date.now() - (partito ?? Date.now())) / 1000));
    setPartito(null);
    if (fatti > 0) onChange(String(fatti));
  }

  return (
    <div className="col-span-2 space-y-3" data-campo-tempo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etichetta={tr('Minuti', 'Minutes')} valore={minuti} massimo={15} onChange={(m) => onChange(String(m * 60 + secondi))} />
        <Campo etichetta={tr('Secondi', 'Seconds')} valore={secondi} massimo={59} onChange={(s) => onChange(String(minuti * 60 + s))} />
      </div>
      {partito === null ? (
        <button type="button" className="btn-secondary min-h-12 w-full gap-2" onClick={avvia}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 2M9 2h6" />
          </svg>
          {tr('Usa il cronometro', 'Use the stopwatch')}
          {obiettivo && <span className="font-normal text-muted">· {obiettivo}</span>}
        </button>
      ) : (
        <div className="rounded-2xl border border-accent-strong/50 bg-accent-soft p-4 text-center" role="timer" aria-live="polite">
          <p className="text-5xl font-black tabular-nums text-accent-strong">{inPreparazione ? Math.ceil(-trascorsi) : testoTempo(Math.floor(trascorsi))}</p>
          <p className="mt-1 text-sm text-soft">{inPreparazione ? tr('Mettiti in posizione…', 'Get into position…') : tr(`Obiettivo ${obiettivo}`, `Target ${obiettivo}`)}</p>
          <button type="button" className="btn-primary mt-3 min-h-12 w-full" onClick={inPreparazione ? () => setPartito(null) : ferma}>
            {inPreparazione ? tr('Annulla', 'Cancel') : tr(`Stop: segna ${testoTempo(Math.floor(trascorsi))}`, `Stop: log ${testoTempo(Math.floor(trascorsi))}`)}
          </button>
        </div>
      )}
    </div>
  );
}
