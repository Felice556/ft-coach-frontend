import { useEffect, useState } from 'react';
import { getChiavePush } from './api';
import { tr } from './lingua';
import {
  attivaNotifiche,
  disattivaNotifiche,
  iPhoneSenzaHome,
  leggiScelta,
  notificheAttive,
  notificheSupportate,
  permessoNegato,
  SceltaNotifica,
} from './notifiche';

// Interfaccia della notifica a fine recupero (la logica è in notifiche.ts):
// - DomandaNotifica: la domanda "Ti avviso a fine recupero?" nella barra del timer, una volta sola.
// - ImpostazioneNotifica: l'interruttore nelle Impostazioni, per accenderla o spegnerla quando si vuole.

function IconaCampanella() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-accent-strong" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

const testoIPhone = () =>
  tr(
    'Su iPhone l’avviso fuori dall’app arriva solo se aggiungi Liftio alla schermata Home: in Safari tocca Condividi, poi "Aggiungi alla schermata Home", e apri Liftio da lì.',
    'On iPhone the alert outside the app only works if you add Liftio to your Home Screen: in Safari tap Share, then "Add to Home Screen", and open Liftio from there.',
  );

// Il server ha le notifiche attive? (finché non lo sappiamo, non proponiamo niente)
function useNotificheDisponibili(chiedi: boolean) {
  const [disponibili, setDisponibili] = useState(false);
  useEffect(() => {
    if (!chiedi) return;
    let attivo = true;
    getChiavePush()
      .then((r) => attivo && setDisponibili(!!r.chiave))
      .catch(() => undefined);
    return () => {
      attivo = false;
    };
  }, [chiedi]);
  return disponibili;
}

// Nella barra del timer, la prima volta: "Ti avviso a fine recupero?"
export function DomandaNotifica() {
  const [scelta, setScelta] = useState<SceltaNotifica>(leggiScelta);
  const [inCorso, setInCorso] = useState(false);
  const daChiedere = scelta === null && notificheSupportate() && !permessoNegato();
  const iPhone = scelta === null && iPhoneSenzaHome();
  const disponibili = useNotificheDisponibili(daChiedere || iPhone);
  if (!disponibili || (!daChiedere && !iPhone)) return null;

  if (iPhone) {
    return (
      <div className="mx-auto mb-3 flex max-w-3xl items-start gap-2 rounded-xl border border-accent-strong/50 bg-accent-soft p-3 text-sm">
        <IconaCampanella />
        <p className="min-w-0 flex-1 text-soft">{testoIPhone()}</p>
        <button
          type="button"
          className="btn-secondary min-h-9 shrink-0 px-3 text-sm"
          onClick={() => {
            void disattivaNotifiche();
            setScelta('no');
          }}
        >
          {tr('Ok', 'Ok')}
        </button>
      </div>
    );
  }

  async function si() {
    setInCorso(true);
    await attivaNotifiche();
    setScelta(leggiScelta() ?? 'no');
    setInCorso(false);
  }
  return (
    <div className="mx-auto mb-3 max-w-3xl rounded-xl border border-accent-strong/50 bg-accent-soft p-3">
      <div className="flex items-start gap-2">
        <IconaCampanella />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">{tr('Ti avviso a fine recupero?', 'Alert you when rest is over?')}</p>
          <p className="text-xs text-soft">{tr('Anche se sei su un’altra app o lo schermo è spento.', 'Even if you’re in another app or the screen is off.')}</p>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" className="btn-primary min-h-10 text-sm" disabled={inCorso} onClick={si}>
          {tr('Sì, avvisami', 'Yes, alert me')}
        </button>
        <button
          type="button"
          className="btn-secondary min-h-10 text-sm"
          onClick={() => {
            void disattivaNotifiche();
            setScelta('no');
          }}
        >
          {tr('Non ora', 'Not now')}
        </button>
      </div>
    </div>
  );
}

// Nelle Impostazioni (solo clienti): interruttore per accendere o spegnere la notifica.
export function ImpostazioneNotifica() {
  const [attive, setAttive] = useState(notificheAttive);
  const [inCorso, setInCorso] = useState(false);
  const [messaggio, setMessaggio] = useState<string | null>(null);
  const supportate = notificheSupportate();
  const iPhone = iPhoneSenzaHome();
  const disponibili = useNotificheDisponibili(supportate || iPhone);
  if (!disponibili) return null;

  async function cambia() {
    setMessaggio(null);
    setInCorso(true);
    if (attive) {
      await disattivaNotifiche();
      setAttive(false);
    } else {
      const esito = await attivaNotifiche();
      setAttive(esito === 'attivate');
      if (esito === 'negate')
        setMessaggio(tr('Notifiche bloccate: puoi riattivarle dalle impostazioni del telefono, alla voce Liftio.', 'Notifications blocked: you can turn them back on in your phone settings, under Liftio.'));
      if (esito === 'non-disponibili') setMessaggio(tr('Non è stato possibile attivarle, riprova tra poco.', 'Couldn’t turn them on, try again shortly.'));
    }
    setInCorso(false);
  }

  return (
    <div>
      <p className="label">{tr('Timer di recupero', 'Rest timer')}</p>
      {iPhone ? (
        <p className="text-sm text-soft">{testoIPhone()}</p>
      ) : !supportate ? (
        <p className="text-sm text-soft">{tr('Questo browser non supporta le notifiche.', 'This browser doesn’t support notifications.')}</p>
      ) : (
        <>
          <button
            type="button"
            role="switch"
            aria-checked={attive}
            disabled={inCorso}
            onClick={cambia}
            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line bg-field px-4 text-left"
          >
            <span>
              <span className="block text-sm font-semibold text-ink">{tr('Notifica a fine recupero', 'Notification when rest is over')}</span>
              <span className="block text-xs text-muted">{tr('Anche fuori dall’app o con lo schermo spento', 'Even outside the app or with the screen off')}</span>
            </span>
            <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${attive ? 'bg-accent-strong' : 'bg-surface-2'}`} aria-hidden="true">
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${attive ? 'left-[1.375rem]' : 'left-0.5'}`} />
            </span>
          </button>
          {messaggio && <p className="mt-2 text-xs text-muted">{messaggio}</p>}
          <p className="mt-2 text-xs text-muted">{tr('Vale per questo telefono o computer.', 'Applies to this phone or computer.')}</p>
        </>
      )}
    </div>
  );
}
