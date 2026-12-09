import { annullaAvvisoTimer, getChiavePush, programmaAvvisoTimer, salvaIscrizionePush, togliIscrizionePush } from './api';

// Notifica a fine recupero.
//
// Il timer della pagina suona solo finché la pagina è "sveglia": se il cliente va su un'altra app
// o spegne lo schermo, il telefono la addormenta. Per questo, quando esce dall'app con il timer
// che corre, chiediamo al server di mandargli una notifica allo scadere (anche con l'app chiusa).
// Quando torna nell'app l'avviso si cancella: lì suona già il timer.
//
// Pezzi:
// - public/sw.js: il "service worker", riceve la notifica e la mostra.
// - questo file: permesso, iscrizione del telefono, avviso da programmare/annullare.
// - la scelta (sì / no / mai chiesto) è salvata su questo telefono.

const CHIAVE = 'notificaTimer'; // 'si' | 'no' | assente = mai chiesto

export type SceltaNotifica = 'si' | 'no' | null;

export function leggiScelta(): SceltaNotifica {
  try {
    const v = localStorage.getItem(CHIAVE);
    return v === 'si' || v === 'no' ? v : null;
  } catch {
    return null;
  }
}

function salvaScelta(v: 'si' | 'no') {
  try {
    localStorage.setItem(CHIAVE, v);
  } catch {
    // vale fino alla chiusura della pagina
  }
}

// Il browser sa fare le notifiche push?
export function notificheSupportate(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

// iPhone/iPad: le notifiche funzionano solo se Liftio è stata aggiunta alla schermata Home.
export function iPhoneSenzaHome(): boolean {
  if (typeof window === 'undefined') return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installata = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  return ios && !installata;
}

// Permesso negato dalle impostazioni del telefono: da qui non si può più chiedere.
export function permessoNegato(): boolean {
  return notificheSupportate() && Notification.permission === 'denied';
}

// Registra il service worker (all'avvio dell'app). Se non va, l'app funziona lo stesso.
export function registraServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

// La chiave arriva in base64 "url": il browser la vuole in byte.
function chiaveInByte(base64: string): Uint8Array {
  const pulita = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const testo = atob(pulita);
  return Uint8Array.from(testo, (c) => c.charCodeAt(0));
}

export type EsitoAttivazione = 'attivate' | 'negate' | 'non-disponibili';

// "Sì, avvisami": va chiamata dentro un tocco (iPhone chiede il permesso solo così).
export async function attivaNotifiche(): Promise<EsitoAttivazione> {
  if (!notificheSupportate()) return 'non-disponibili';
  const permesso = await Notification.requestPermission();
  if (permesso !== 'granted') {
    salvaScelta('no');
    return 'negate';
  }
  try {
    const { chiave } = await getChiavePush();
    if (!chiave) return 'non-disponibili';
    const registrazione = await navigator.serviceWorker.ready;
    const iscrizione =
      (await registrazione.pushManager.getSubscription()) ??
      (await registrazione.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chiaveInByte(chiave) as BufferSource }));
    await salvaIscrizionePush(iscrizione.toJSON());
    salvaScelta('si');
    return 'attivate';
  } catch {
    return 'non-disponibili';
  }
}

// Spente dalle Impostazioni (o "Non ora"): togliamo il telefono dal server.
export async function disattivaNotifiche() {
  salvaScelta('no');
  if (!notificheSupportate()) return;
  try {
    const registrazione = await navigator.serviceWorker.getRegistration();
    const iscrizione = await registrazione?.pushManager.getSubscription();
    if (iscrizione) {
      await togliIscrizionePush(iscrizione.endpoint).catch(() => undefined);
      await iscrizione.unsubscribe();
    }
  } catch {
    // se non riesce, al massimo arriva qualche notifica: si può spegnere anche dal telefono
  }
}

export const notificheAttive = () => notificheSupportate() && leggiScelta() === 'si' && Notification.permission === 'granted';

// Avviso in attesa sul server (solo uno alla volta): ricordiamo se c'è, per non chiamare il server a vuoto.
let avvisoInAttesa = false;

export function programmaAvviso(traSecondi: number, titolo: string, testo: string) {
  if (!notificheAttive() || traSecondi < 1) return;
  avvisoInAttesa = true;
  void programmaAvvisoTimer(Math.min(3600, Math.round(traSecondi)), titolo.slice(0, 60), testo.slice(0, 160)).catch(() => undefined);
}

export function annullaAvviso() {
  if (!avvisoInAttesa) return;
  avvisoInAttesa = false;
  void annullaAvvisoTimer().catch(() => undefined);
}
