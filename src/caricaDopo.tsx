import { ComponentType, lazy } from 'react';
import { tr } from './lingua';

// Parti dell'app che si scaricano solo quando servono (es. la parte trainer non arriva ai clienti).
// Con poca linea si riprova; se il pezzo non esiste più perché nel frattempo è uscita una versione
// nuova, si mostra un avviso con il tasto per ricaricare: mai una pagina bianca.
function Avviso() {
  return (
    <div className="card space-y-3 text-center" role="alert">
      <p className="text-sm text-soft">{tr('Non riesco a caricare questa parte. Controlla la connessione e ricarica.', 'I can’t load this part. Check your connection and reload.')}</p>
      <button type="button" className="btn-secondary min-h-11" onClick={() => window.location.reload()}>{tr('Ricarica', 'Reload')}</button>
    </div>
  );
}

const attesa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function caricaDopo<P extends ComponentType<any>>(importa: () => Promise<{ default: P }>) {
  const conRitenti = async () => {
    for (const pausa of [800, 2000]) {
      try {
        return await importa();
      } catch {
        await attesa(pausa);
      }
    }
    return importa().catch(() => ({ default: Avviso as unknown as P }));
  };
  // anticipa(): lo scarica in sottofondo, così al tocco è già pronto anche senza linea.
  return Object.assign(lazy(conRitenti), { anticipa: () => void importa().catch(() => undefined) });
}

export const InCaricamento = () => <p className="py-10 text-center text-sm text-muted" role="status">{tr('Carico…', 'Loading…')}</p>;
