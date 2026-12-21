import { tr } from './lingua';

// Voto di fatica (1-10) a fine allenamento: la scelta del cliente e l'etichetta che vede il trainer.

// Una parola per ogni voto, così il numero ha un significato chiaro per tutti.
export function testoFatica(n: number): string {
  if (n <= 2) return tr('Facile', 'Easy');
  if (n <= 4) return tr('Leggero', 'Light');
  if (n <= 6) return tr('Impegnativo', 'Challenging');
  if (n <= 8) return tr('Duro', 'Hard');
  if (n === 9) return tr('Durissimo', 'Very hard');
  return tr('Al limite', 'Maximal');
}

// Colore del voto: verde se leggero, giallo se impegnativo, rosso se al limite.
function coloreFatica(n: number): string {
  if (n <= 4) return 'bg-success-soft text-success';
  if (n <= 7) return 'bg-warning-soft text-warning';
  return 'bg-danger-soft text-danger';
}

export function ChipFatica({ fatica }: { fatica: number }) {
  return (
    <span className={`chip max-w-full tabular-nums ${coloreFatica(fatica)}`}>
      {tr('Fatica', 'Effort')} {fatica}/10 · {testoFatica(fatica)}
    </span>
  );
}

// Dieci bottoni grandi (due righe da 5): si sceglie col pollice. Toccare di nuovo lo stesso voto lo toglie.
export function SceltaFatica({ valore, onChange }: { valore: number | null; onChange: (v: number | null) => void }) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={tr('Fatica da 1 a 10', 'Effort from 1 to 10')}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={valore === n}
            aria-label={`${n}: ${testoFatica(n)}`}
            className={`min-h-12 rounded-xl border text-lg font-black tabular-nums transition ${
              valore === n ? 'border-accent-strong bg-accent text-accent-ink' : 'border-line bg-surface hover:border-accent-strong/60'
            }`}
            onClick={() => onChange(valore === n ? null : n)}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="mt-2 flex justify-between text-xs text-muted">
        <span>{tr('1 = facilissimo', '1 = very easy')}</span>
        <span className="font-semibold text-ink">{valore ? testoFatica(valore) : ''}</span>
        <span>{tr('10 = al limite', '10 = maximal')}</span>
      </p>
    </div>
  );
}
