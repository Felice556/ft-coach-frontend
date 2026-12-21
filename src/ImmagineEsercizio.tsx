// Miniatura dell'esercizio accanto al nome: toccandola si apre grande (si chiude toccando ovunque o con Esc).
import { useEffect, useState } from 'react';
import { immagineEsercizio } from './immaginiEsercizi';
import { tr } from './lingua';

export function MiniaturaEsercizio({ nome, piccola = false }: { nome: string; piccola?: boolean }) {
  const src = immagineEsercizio(nome);
  const [aperta, setAperta] = useState(false);
  const [rotta, setRotta] = useState(false);

  useEffect(() => {
    if (!aperta) return;
    const chiudi = (e: KeyboardEvent) => e.key === 'Escape' && setAperta(false);
    window.addEventListener('keydown', chiudi);
    return () => window.removeEventListener('keydown', chiudi);
  }, [aperta]);

  if (!src || rotta) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setAperta(true)}
        className="shrink-0 overflow-hidden rounded-xl border border-line"
        aria-label={tr(`Ingrandisci l'immagine di ${nome}`, `Enlarge the picture of ${nome}`)}
      >
        <img src={src} alt="" width={80} height={80} loading="lazy" onError={() => setRotta(true)} className={`block ${piccola ? 'h-12 w-12' : 'h-20 w-20'}`} />
      </button>
      {aperta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={nome}
          onClick={() => setAperta(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/85 p-4"
        >
          <img src={src} alt={nome} className="w-full max-w-md rounded-2xl" />
          <p className="text-center text-base font-bold text-white">{nome}</p>
          <p className="text-sm text-white/70">{tr('Tocca per chiudere', 'Tap to close')}</p>
        </div>
      )}
    </>
  );
}
