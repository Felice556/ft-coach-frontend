import { useId, useState } from 'react';
import { salvaNotaSchede } from './api';
import { locale, tr } from './lingua';

// Nota generale in cima alla sezione Schede (es. "Schede valide fino al 17/01").
// La scrive il trainer, la vede anche il cliente nella sua app. Vuota = non compare.

const ICONA = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5 shrink-0" aria-hidden="true">
    <path d="M5 4h11l3 3v13H5z" />
    <path d="M8 10h8M8 14h8M8 18h4" />
  </svg>
);

const MASSIMO = 500;
const dataBreve = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });

// TRAINER: sulla pagina del cliente, sopra le schede.
export function NotaSchedeTrainer({
  clienteId,
  nomeCliente,
  testo,
  aggiornataIl,
  onSalvata,
}: {
  clienteId: number;
  nomeCliente: string;
  testo: string | null | undefined;
  aggiornataIl: string | null | undefined;
  onSalvata: (notaSchede: string | null, notaSchedeIl: string | null) => void;
}) {
  const id = useId();
  const [inModifica, setInModifica] = useState(false);
  const [bozza, setBozza] = useState('');
  const [inSalvataggio, setInSalvataggio] = useState(false);
  const [errore, setErrore] = useState('');

  const apri = () => {
    setBozza(testo ?? '');
    setErrore('');
    setInModifica(true);
  };

  async function salva(nuovo: string) {
    setInSalvataggio(true);
    setErrore('');
    try {
      const r = await salvaNotaSchede(clienteId, nuovo);
      onSalvata(r.notaSchede, r.notaSchedeIl);
      setInModifica(false);
    } catch (err) {
      setErrore(err instanceof Error ? err.message : tr('Nota non salvata', 'Note not saved'));
    } finally {
      setInSalvataggio(false);
    }
  }

  if (!inModifica && !testo) {
    return (
      <button type="button" className="btn-secondary w-full sm:w-auto" onClick={apri}>
        {tr('📝 Aggiungi una nota sulle schede', '📝 Add a note about the programmes')}
      </button>
    );
  }

  if (!inModifica) {
    return (
      <div className="card space-y-2" data-nota-schede>
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-accent-strong uppercase">
            {ICONA}
            {tr('Nota sulle schede', 'Note about the programmes')}
          </p>
          <button type="button" className="btn-link shrink-0 text-sm" onClick={apri}>
            {tr('Modifica', 'Edit')}
          </button>
        </div>
        <p className="text-base break-words whitespace-pre-line">{testo}</p>
        <p className="text-xs text-muted">
          {aggiornataIl && `${tr('Aggiornata il', 'Updated on')} ${dataBreve(aggiornataIl)} · `}
          {tr(`la vede anche ${nomeCliente}`, `${nomeCliente} sees it too`)}
        </p>
      </div>
    );
  }

  return (
    <div className="card space-y-3" data-nota-schede>
      <div>
        <label htmlFor={`${id}-nota`} className="label">{tr('Nota sulle schede', 'Note about the programmes')}</label>
        <textarea
          id={`${id}-nota`}
          className="input min-h-[88px] resize-y"
          maxLength={MASSIMO}
          autoFocus
          placeholder={tr('Es. "Schede valide fino al 17/01"', 'E.g. "Programmes valid until 17/01"')}
          value={bozza}
          onChange={(e) => setBozza(e.target.value)}
        />
        <p className="mt-1 flex justify-between gap-2 text-xs text-muted">
          <span>{tr(`La vede anche ${nomeCliente}, sopra le sue schede.`, `${nomeCliente} sees it too, above their programmes.`)}</span>
          <span className="tabular-nums">{bozza.length}/{MASSIMO}</span>
        </p>
      </div>
      {errore && <p className="alert-error">{errore}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={inSalvataggio} onClick={() => salva(bozza)}>
          {inSalvataggio ? tr('Salvo…', 'Saving…') : tr('Salva', 'Save')}
        </button>
        <button type="button" className="btn-secondary" disabled={inSalvataggio} onClick={() => setInModifica(false)}>
          {tr('Annulla', 'Cancel')}
        </button>
        {testo && (
          <button type="button" className="btn-ghost ml-auto text-sm" disabled={inSalvataggio} onClick={() => salva('')}>
            {tr('Togli la nota', 'Remove note')}
          </button>
        )}
      </div>
    </div>
  );
}

// CLIENTE: sopra le sue schede, solo se il trainer ha scritto qualcosa.
export function NotaSchedeCliente({ testo }: { testo: string | null | undefined }) {
  if (!testo) return null;
  return (
    <div className="card space-y-1 border-accent-strong/30" data-nota-schede>
      <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-accent-strong uppercase">
        {ICONA}
        {tr('Nota del tuo trainer', 'Note from your trainer')}
      </p>
      <p className="text-base break-words whitespace-pre-line">{testo}</p>
    </div>
  );
}
