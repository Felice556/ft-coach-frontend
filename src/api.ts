import { lingua, tr } from './lingua';

// Indirizzo del backend, dalla variabile VITE_API_URL (file .env o impostazioni di Cloudflare Pages).
function risolviApiUrl(): string {
  const daEnv = import.meta.env.VITE_API_URL as string | undefined;
  if (!daEnv) {
    // Meglio un errore chiaro in console che un'app che non funziona senza motivo apparente.
    throw new Error('VITE_API_URL non impostata: aggiungila nel file .env (o su Cloudflare Pages) e riavvia');
  }
  // SOLO in sviluppo: se apri l'app dal telefono (es. http://192.168.1.20:5173),
  // "localhost" indicherebbe il telefono stesso, non il PC con il backend,
  // quindi usiamo l'indirizzo da cui è stata aperta la pagina.
  // In produzione (import.meta.env.DEV = false) l'indirizzo si usa così com'è.
  if (import.meta.env.DEV && daEnv.includes('localhost') && window.location.hostname !== 'localhost') {
    return daEnv.replace('localhost', window.location.hostname);
  }
  return daEnv;
}

const API_URL = risolviApiUrl();

export type Ruolo = 'TRAINER' | 'CLIENTE';

// Serie aggiunta dal trainer dopo le serie normali di un esercizio, con numeri propri.
// reps = null significa "Max" (a cedimento).
export interface SerieExtra {
  id?: number;
  reps: number | null;
  repsMax?: number | null; // per gli intervalli: "6-9" → reps 6, repsMax 9
  piuMax?: boolean; // "+ max" (drop set): "6-9 + max"
  rpSecondi?: number | null; // "+ rp" (rest-pause) con la pausa in secondi: "6-9 + rp 15"; nel cluster la pausa tra le mini-serie
  cluster?: number | null; // cluster: mini-serie da "reps" ripetizioni ("5+5+5+5" → reps 5, cluster 4)
  recuperoSecondi: number;
  nota?: string | null;
}

// Collegamento con l'esercizio SUCCESSIVO della scheda:
// SUPERSET = si passa subito al successivo; JUMPSET = si alterna con un recupero in mezzo.
export type TipoCollegamento = 'SUPERSET' | 'JUMPSET';

export interface Esercizio {
  id: number;
  nome: string;
  videoUrl?: string | null;
  descrizione?: string | null;
  serieTarget: number;
  repsTarget: number | null; // null = "Max"; negli intervalli è il minimo
  repsMax?: number | null; // per gli intervalli: "6-9" → repsTarget 6, repsMax 9
  piuMax?: boolean; // "+ max" (drop set): fatte le reps, si scala il peso e si va a cedimento
  rpSecondi?: number | null; // "+ rp" (rest-pause): pausa in secondi, poi si riprende con lo stesso peso; nel cluster la pausa tra le mini-serie
  cluster?: number | null; // cluster: mini-serie da "repsTarget" ripetizioni ("5+5+5+5" → 4)
  emomSecondi?: number | null; // EMOM: un giro ogni N secondi; serieTarget = giri (null = esercizio normale)
  // Cluster a totale: peso da repsTarget RM, a cedimento e poi pause da rpSecondi finché si arriva a clusterTotale reps
  clusterTotale?: number | null;
  // A tempo (plank e simili): repsTarget/repsMax sono secondi e il cliente registra i secondi
  aTempo?: boolean;
  recuperoSecondi: number;
  schedaId: number;
  serieExtra: SerieExtra[];
  collegamento?: TipoCollegamento | null; // null = esercizio singolo
}

export interface Scheda {
  id: number;
  nome: string;
  clienteId: number;
  archiviataIl?: string | null;
  creataIl: string; // data di creazione della scheda
  esercizi: Esercizio[];
  haStorico?: boolean; // solo nell'elenco archiviate: true = non eliminabile definitivamente
}

export interface RegistroAllenamento {
  id: number;
  pesoUsato: number;
  repsFatte: number;
  nota?: string | null;
  data: string;
  esercizioId: number;
  clienteId: number;
}

// Evento lanciato quando il server risponde 401 (sessione scaduta): lo ascolta App.
export const EVENTO_SESSIONE_SCADUTA = 'palestra:sessione-scaduta';
// Evento lanciato quando il server chiede di scegliere una nuova password (dopo un reset del trainer).
export const EVENTO_CAMBIO_PASSWORD = 'palestra:cambio-password';
// Evento lanciato quando il server dice che il trainer è ancora in attesa di approvazione.
export const EVENTO_IN_ATTESA = 'palestra:in-attesa';
// Evento lanciato quando l'account (o il suo trainer) è stato sospeso: App esce e mostra il motivo.
export const EVENTO_SOSPESO = 'palestra:sospeso';

// Nomi leggibili dei campi, per i messaggi di errore.
const NOMI_CAMPI: Record<string, string> = {
  nome: tr('nome', 'name'),
  clienteId: tr('cliente', 'client'),
  videoUrl: 'video',
  descrizione: tr('note', 'notes'),
  serieTarget: tr('serie', 'sets'),
  repsTarget: 'reps',
  repsMax: 'reps',
  reps: 'reps',
  recuperoSecondi: tr('recupero', 'rest'),
  nota: tr('nota', 'note'),
};

// Da { path: ['esercizi', 1, 'videoUrl'], message: '...' } a "Esercizio 2 → video: ..."
function descriviErrore(e: { path?: (string | number)[]; message?: string }): string {
  const path = e.path || [];
  const parti: string[] = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (p === 'esercizi' && typeof path[i + 1] === 'number') {
      parti.push(tr(`Esercizio ${(path[i + 1] as number) + 1}`, `Exercise ${(path[i + 1] as number) + 1}`));
      i++;
    } else if (p === 'serieExtra' && typeof path[i + 1] === 'number') {
      parti.push(tr(`serie aggiunta ${(path[i + 1] as number) + 1}`, `extra set ${(path[i + 1] as number) + 1}`));
      i++;
    } else if (typeof p === 'string') {
      parti.push(NOMI_CAMPI[p] || p);
    }
  }
  const dove = parti.length ? `${parti.join(' → ')}: ` : '';
  return `${dove}${e.message || tr('valore non valido', 'invalid value')}`;
}

// Wrapper unico per fetch: aggiunge automaticamente il token (se presente)
// e trasforma una risposta non-ok in un errore leggibile, invece di dover
// ripetere lo stesso if/else in ogni chiamata.
async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');

  const risposta = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      // Il server risponde con i messaggi (errori compresi) nella lingua dell'app.
      'Accept-Language': lingua,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  // Sessione che si rinnova da sola: ogni tanto il server manda un token nuovo (valido
  // altri 30 giorni). Lo salviamo solo se nel frattempo l'utente non è uscito o cambiato.
  const nuovoToken = risposta.headers.get('X-Nuovo-Token');
  if (nuovoToken && token && localStorage.getItem('token') === token) {
    localStorage.setItem('token', nuovoToken);
  }

  // Token scaduto o non più valido. NON ricarichiamo la pagina: si perderebbe quello che
  // l'utente sta scrivendo (kg/reps a metà serie, o un'intera scheda nel form del trainer).
  // Avvisiamo App, che mostra un piccolo login SOPRA la pagina: dopo l'accesso si riprova
  // la stessa azione e tutto quello che era scritto è ancora lì.
  // (/login escluso: lì un 401 vuol dire solo "email o password sbagliate".)
  if (risposta.status === 401 && token && path !== '/login') {
    window.dispatchEvent(new Event(EVENTO_SESSIONE_SCADUTA));
    throw new Error(tr('Sessione scaduta: accedi di nuovo qui sopra, poi riprova', 'Session expired: sign in again above, then try again'));
  }

  if (!risposta.ok) {
    const corpo = await risposta.json().catch(() => ({}));
    // Password temporanea impostata dal trainer: App mostra la schermata "Scegli una nuova password".
    if (risposta.status === 403 && corpo.codice === 'CAMBIO_PASSWORD') {
      window.dispatchEvent(new Event(EVENTO_CAMBIO_PASSWORD));
    }
    // Trainer non ancora approvato dall'amministratore: App mostra la schermata d'attesa.
    if (risposta.status === 403 && corpo.codice === 'IN_ATTESA') {
      window.dispatchEvent(new Event(EVENTO_IN_ATTESA));
    }
    // Account sospeso mentre era dentro: App esce e mostra il motivo nella schermata di accesso.
    // (Al login il motivo arriva già come messaggio d'errore normale.)
    if (risposta.status === 403 && corpo.codice === 'SOSPESO' && path !== '/login') {
      window.dispatchEvent(new CustomEvent(EVENTO_SOSPESO, { detail: corpo.errore }));
    }
    if (corpo.errore) throw new Error(corpo.errore);
    // Errori di validazione (zod): il backend manda un elenco "errori" con il percorso del campo.
    // Li traduciamo in qualcosa di leggibile, es. "Esercizio 2 → video: link non valido".
    if (Array.isArray(corpo.errori) && corpo.errori.length > 0) {
      throw new Error(corpo.errori.map(descriviErrore).join(' · '));
    }
    throw new Error(tr(`Errore ${risposta.status}`, `Error ${risposta.status}`));
  }

  if (risposta.status === 204) {
    return undefined as T;
  }
  return risposta.json();
}

// Conferma dell'email: cosa dice il link (nome, email, se è già confermata, se si può annullare).
export interface LinkEmail { nome: string; email: string; confermata: boolean; annullabile: boolean }
export function leggiLinkEmail(token: string) {
  return apiFetch<LinkEmail>(`/email/link?token=${encodeURIComponent(token)}`);
}
export function confermaEmail(token: string) {
  return apiFetch<{ confermata: boolean; nome: string }>('/email/conferma', { method: 'POST', body: JSON.stringify({ token }) });
}
// "Non sono stato io": cancella un'iscrizione mai confermata fatta con la propria email.
export function annullaRegistrazione(token: string) {
  return apiFetch<void>('/email/annulla', { method: 'POST', body: JSON.stringify({ token }) });
}
// Dall'app: manda di nuovo l'email di conferma.
export function rimandaConfermaEmail() {
  return apiFetch<void>('/email/rimanda', { method: 'POST' });
}
// Dall'app: cambia la propria email (serve la password); la nuova va confermata.
export function cambiaEmail(email: string, password: string) {
  return apiFetch<{ email: string; emailConfermata: boolean }>('/me/email', { method: 'PUT', body: JSON.stringify({ email, password }) });
}

// "Password dimenticata?": se l'email è registrata arriva un link per sceglierne una nuova.
// La risposta è sempre la stessa (204), che l'email esista o no.
export function chiediLinkPassword(email: string) {
  return apiFetch<void>('/password/dimenticata', { method: 'POST', body: JSON.stringify({ email }) });
}

// Nuova password dal link dell'email (token = il codice nel link).
export function reimpostaPasswordDaLink(token: string, nuovaPassword: string) {
  return apiFetch<void>('/password/reimposta', { method: 'POST', body: JSON.stringify({ token, nuovaPassword }) });
}

export function login(email: string, password: string) {
  // passwordTemporanea = true: il trainer ha reimpostato la password, va scelta una nuova.
  // inAttesa = true: trainer registrato da solo, non ancora approvato dall'amministratore.
  return apiFetch<{ token: string; ruolo: Ruolo; nome: string; passwordTemporanea?: boolean; inAttesa?: boolean }>('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

// codiceInvito: l'invito personale. Per un CLIENTE lo dà il suo trainer (obbligatorio se il server
// lo richiede); per un TRAINER è l'invito trainer creato dall'amministratore. Un TRAINER senza invito
// si presenta in due righe (presentazione) e resta in attesa finché l'amministratore non lo approva.
// Fasce di clienti seguiti: le chiediamo ai trainer che si registrano senza invito.
export const FASCE_CLIENTI = [
  { valore: '1-10', testo: tr('Da 1 a 10', '1 to 10') },
  { valore: '11-30', testo: tr('Da 11 a 30', '11 to 30') },
  { valore: '31-50', testo: tr('Da 31 a 50', '31 to 50') },
  { valore: '50+', testo: tr('Più di 50', 'More than 50') },
] as const;

export function register(
  nome: string,
  email: string,
  password: string,
  ruolo: Ruolo,
  codiceInvito?: string,
  presentazione?: string,
  fasciaClienti?: string,
) {
  return apiFetch<{ id: number; nome: string; ruolo: Ruolo; inAttesa?: boolean }>('/register', {
    method: 'POST',
    body: JSON.stringify({
      nome,
      email,
      password,
      ruolo,
      codiceInvito: codiceInvito?.trim() || undefined,
      presentazione: presentazione?.trim() || undefined,
      fasciaClienti: fasciaClienti || undefined,
    }),
  });
}

// Dice alla schermata di registrazione se il codice invito è obbligatorio.
export function getInfoRegistrazione() {
  return apiFetch<{ invitoObbligatorio: boolean }>('/registrazione/info');
}

// Chi sono: serve, ad esempio, a sapere se mostrare la sezione dell'amministratore.
// Per i clienti: chi è il loro trainer (null = si allenano da soli) e quante schede si sono creati.
export interface Me {
  id: number;
  nome: string;
  ruolo: Ruolo;
  admin: boolean;
  inAttesa?: boolean;
  trainer?: { nome: string } | null;
  schedePersonali?: number;
  limiteSchede?: number;
  email?: string;
  // false = non ha ancora cliccato il link di conferma (l'app mostra un avviso).
  emailConfermata?: boolean;
  // "Guarda le mie note" (clienti con un trainer): richiesta aperta, messaggio, quando il trainer le ha viste.
  richiestaNoteIl?: string | null;
  richiestaNoteTesto?: string | null;
  noteVisteIl?: string | null;
  // Nota del trainer in cima alle schede (null = nessuna)
  notaSchede?: string | null;
  notaSchedeIl?: string | null;
}
export function getMe() {
  return apiFetch<Me>('/me');
}

// Il cliente chiede al suo trainer di guardare le note: deve scrivere cosa guardare (5-300 caratteri).
export function chiediGuardaNote(messaggio: string) {
  return apiFetch<Me>('/me/richiesta-note', { method: 'POST', body: JSON.stringify({ messaggio: messaggio.trim() }) });
}
export function annullaRichiestaNote() {
  return apiFetch<Me>('/me/richiesta-note', { method: 'DELETE' });
}

// Il cliente si collega a un trainer con il suo codice invito (o cambia trainer).
export function collegaTrainer(codiceInvito: string) {
  return apiFetch<Me>('/me/trainer', { method: 'POST', body: JSON.stringify({ codiceInvito }) });
}

// Il cliente smette di allenarsi con il suo trainer e torna ad allenarsi da solo (serve la password).
export function lasciaTrainer(password: string) {
  return apiFetch<Me>('/me/trainer', { method: 'DELETE', body: JSON.stringify({ password }) });
}

// ---------- Inviti ----------
// CLIENTE: ogni trainer crea gli inviti per i suoi clienti.
// TRAINER: inviti per i nuovi trainer, li crea SOLO l'amministratore.
export type StatoInvito = 'attivo' | 'usato' | 'scaduto' | 'annullato';
export type TipoInvito = 'CLIENTE' | 'TRAINER';

export interface Invito {
  id: number;
  codice: string;
  nota: string | null;
  ruolo: TipoInvito;
  creatoIl: string;
  scadeIl: string;
  usatoIl: string | null;
  annullatoIl: string | null;
  stato: StatoInvito;
  usatoDa: { nome: string; email: string } | null;
}

const percorsoInviti = (tipo: TipoInvito) => (tipo === 'TRAINER' ? '/admin/inviti-trainer' : '/inviti');

export function getInviti(tipo: TipoInvito = 'CLIENTE') {
  return apiFetch<Invito[]>(percorsoInviti(tipo));
}

export function creaInvito(nota: string, giorni: number, tipo: TipoInvito = 'CLIENTE') {
  return apiFetch<Invito>(percorsoInviti(tipo), {
    method: 'POST',
    body: JSON.stringify({ nota: nota.trim() || undefined, giorni }),
  });
}

export function annullaInvito(id: number, tipo: TipoInvito = 'CLIENTE') {
  return apiFetch<void>(`${percorsoInviti(tipo)}/${id}/annulla`, { method: 'POST' });
}

// Link di registrazione già con il codice: chi lo apre trova il campo compilato
// (e, per un invito trainer, "Sono un trainer" già scelto).
export function linkInvito(codice: string, tipo: TipoInvito = 'CLIENTE') {
  const ruolo = tipo === 'TRAINER' ? '&ruolo=trainer' : '';
  return `${window.location.origin}/?invito=${encodeURIComponent(codice)}${ruolo}`;
}

// ---------- Panoramica trainer (solo amministratore) ----------
// Solo numeri: nessun dato dei clienti degli altri trainer.
export interface RigaTrainer {
  id: number;
  nome: string;
  email: string;
  admin: boolean;
  sospeso: boolean;
  registratoIl: string | null;
  clienti: number;
  clientiAttivi: number; // con almeno un allenamento negli ultimi 30 giorni
  schedeAttive: number;
  allenamenti30: number;
  ultimoAllenamento: string | null;
}

export interface PanoramicaTrainer {
  totali: { trainer: number; clienti: number; clientiAttivi: number; allenamenti30: number; autonomi?: number };
  trainer: RigaTrainer[];
}

export function getPanoramicaTrainer() {
  return apiFetch<PanoramicaTrainer>('/admin/trainer');
}

// Solo amministratore: sospendere o riattivare un trainer (anche i suoi clienti restano fuori).
export function sospendiTrainer(id: number) {
  return apiFetch<void>(`/admin/trainer/${id}/sospendi`, { method: 'POST' });
}
export function riattivaTrainer(id: number) {
  return apiFetch<void>(`/admin/trainer/${id}/riattiva`, { method: 'POST' });
}

// Solo amministratore: trainer registrati da soli, in attesa di approvazione.
export interface TrainerInAttesa {
  id: number;
  nome: string;
  email: string;
  presentazione: string | null;
  fasciaClienti: string | null;
  richiestaIl: string | null;
}

export function getTrainerInAttesa() {
  return apiFetch<TrainerInAttesa[]>('/admin/trainer-in-attesa');
}

export function approvaTrainer(id: number) {
  return apiFetch<void>(`/admin/trainer/${id}/approva`, { method: 'POST' });
}

export function rifiutaTrainer(id: number) {
  return apiFetch<void>(`/admin/trainer/${id}/rifiuta`, { method: 'POST' });
}

export interface Cliente {
  id: number;
  nome: string;
  email: string;
  sospeso?: boolean; // sospeso dal trainer: non può accedere, i dati restano
  emailConfermata?: boolean; // false = non ha ancora confermato l'email (forse è scritta male)
  richiestaNoteIl?: string | null; // il cliente chiede di guardare le sue note (null = nessuna richiesta)
  richiestaNoteTesto?: string | null;
  notaSchede?: string | null; // nota del trainer in cima alle schede, la vede anche il cliente
  notaSchedeIl?: string | null;
  ultimoAllenamento?: string | null; // ultima serie segnata (null = mai); assente se il server non lo manda ancora
}

// Nota in cima alla sezione Schede di un cliente: testo vuoto la toglie.
export function salvaNotaSchede(clienteId: number, testo: string) {
  return apiFetch<{ id: number; notaSchede: string | null; notaSchedeIl: string | null }>(`/clienti/${clienteId}/nota-schede`, {
    method: 'PUT',
    body: JSON.stringify({ testo }),
  });
}

// Il trainer ha guardato le note del cliente: la richiesta si chiude.
export function segnaNoteViste(clienteId: number) {
  return apiFetch<{ id: number }>(`/clienti/${clienteId}/note-viste`, { method: 'POST' });
}

// Il trainer sospende o riattiva l'accesso di un suo cliente (nessun dato viene cancellato).
export function sospendiCliente(clienteId: number) {
  return apiFetch<Cliente>(`/clienti/${clienteId}/sospendi`, { method: 'POST' });
}
export function riattivaCliente(clienteId: number) {
  return apiFetch<Cliente>(`/clienti/${clienteId}/riattiva`, { method: 'POST' });
}

// Elenco clienti per il menu a tendina del trainer.
export function getClienti() {
  return apiFetch<Cliente[]>('/clienti');
}

// Cambio della propria password: restituisce un token nuovo (gli altri dispositivi vengono disconnessi).
export function cambiaMiaPassword(passwordAttuale: string, nuovaPassword: string) {
  return apiFetch<{ token: string }>('/me/password', {
    method: 'PUT',
    body: JSON.stringify({ passwordAttuale, nuovaPassword }),
  });
}

// Elimina il PROPRIO account (definitivo): servono la password e la parola "ELIMINA".
export function eliminaMioAccount(password: string, conferma: string) {
  return apiFetch<void>('/me', {
    method: 'DELETE',
    body: JSON.stringify({ password, conferma }),
  });
}

// Solo trainer: imposta una password temporanea per un cliente (lui dovrà cambiarla al primo accesso).
export function reimpostaPasswordCliente(clienteId: number, nuovaPassword: string) {
  return apiFetch<void>(`/clienti/${clienteId}/password`, {
    method: 'PUT',
    body: JSON.stringify({ nuovaPassword }),
  });
}

// Solo trainer: corregge l'email (cioè il nome utente per accedere) di un cliente.
export function cambiaEmailCliente(clienteId: number, email: string) {
  return apiFetch<Cliente>(`/clienti/${clienteId}/email`, {
    method: 'PUT',
    body: JSON.stringify({ email }),
  });
}

export function getSchede(clienteId?: number) {
  const query = clienteId ? `?clienteId=${clienteId}` : '';
  return apiFetch<Scheda[]>(`/schede${query}`);
}

// clienteId: il cliente a cui il trainer la prepara (chi si allena da solo non lo indica).
export function creaScheda(nome: string, clienteId: number | undefined, esercizi: Omit<Esercizio, 'id' | 'schedaId'>[]) {
  return apiFetch<Scheda>('/schede', {
    method: 'POST',
    body: JSON.stringify({ nome, clienteId, esercizi }),
  });
}

// In modifica: gli esercizi con `id` vengono aggiornati (storico conservato),
// quelli senza `id` creati, quelli mancanti rispetto a prima cancellati.
export function aggiornaScheda(
  id: number,
  nome: string,
  clienteId: number | undefined,
  esercizi: (Omit<Esercizio, 'id' | 'schedaId'> & { id?: number })[]
) {
  return apiFetch<Scheda>(`/schede/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ nome, clienteId, esercizi }),
  });
}

// Le schede non si cancellano: si archiviano (spariscono dalle viste, lo storico resta).
export function archiviaScheda(id: number) {
  return apiFetch<void>(`/schede/${id}/archivia`, { method: 'POST' });
}

export function ripristinaScheda(id: number) {
  return apiFetch<void>(`/schede/${id}/ripristina`, { method: 'POST' });
}

// Il trainer mette in fila le schede attive di un cliente (frecce): tutti gli id nell'ordine nuovo.
// È l'ordine in cui il cliente le vede nell'app.
export function ordinaSchede(clienteId: number, ids: number[]) {
  return apiFetch<void>('/schede/ordine', { method: 'PUT', body: JSON.stringify({ clienteId, ids }) });
}

export function getSchedeArchiviate() {
  return apiFetch<Scheda[]>('/schede?archiviate=1');
}

// Solo per schede archiviate SENZA storico: il server rifiuta negli altri casi.
export function eliminaSchedaDefinitivamente(id: number) {
  return apiFetch<void>(`/schede/${id}`, { method: 'DELETE' });
}

export function registraAllenamento(
  esercizioId: number,
  pesoUsato: number,
  repsFatte: number,
  nota?: string
) {
  return apiFetch<RegistroAllenamento>('/registro', {
    method: 'POST',
    body: JSON.stringify({ esercizioId, pesoUsato, repsFatte, nota: nota || undefined }),
  });
}

export type GruppoMuscolare = 'PETTO' | 'DORSO' | 'SPALLE' | 'BICIPITI' | 'TRICIPITI' | 'BRACCIA' | 'GAMBE' | 'ADDOME' | 'CARDIO' | 'ALTRO';

export interface EsercizioPreset {
  id: number;
  nome: string;
  videoUrl?: string | null;
  descrizione?: string | null;
  gruppo?: GruppoMuscolare | null; // null = non ancora assegnato
}

export function getPreset() {
  return apiFetch<EsercizioPreset[]>('/preset-esercizi');
}

export function creaPreset(nome: string, videoUrl?: string, descrizione?: string, gruppo?: GruppoMuscolare | null) {
  return apiFetch<EsercizioPreset>('/preset-esercizi', {
    method: 'POST',
    body: JSON.stringify({ nome, videoUrl: videoUrl || undefined, descrizione: descrizione || undefined, gruppo: gruppo ?? null }),
  });
}

// Sposta un esercizio della libreria in un altro gruppo muscolare.
export function cambiaGruppoPreset(id: number, gruppo: GruppoMuscolare | null) {
  return apiFetch<EsercizioPreset>(`/preset-esercizi/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ gruppo }),
  });
}

export function cancellaPreset(id: number) {
  return apiFetch<void>(`/preset-esercizi/${id}`, { method: 'DELETE' });
}

// Nota/tecnica salvata dal trainer, riutilizzabile su qualsiasi esercizio.
export interface NotaPreset {
  id: number;
  testo: string;
}

export function getNotePreset() {
  return apiFetch<NotaPreset[]>('/preset-note');
}

export function creaNotaPreset(testo: string) {
  return apiFetch<NotaPreset>('/preset-note', { method: 'POST', body: JSON.stringify({ testo }) });
}

export function cancellaNotaPreset(id: number) {
  return apiFetch<void>(`/preset-note/${id}`, { method: 'DELETE' });
}

export function modificaSerie(id: number, pesoUsato: number, repsFatte: number, nota?: string) {
  return apiFetch<RegistroAllenamento>(`/registro/serie/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ pesoUsato, repsFatte, nota: nota || undefined }),
  });
}

export function eliminaSerie(id: number) {
  return apiFetch<void>(`/registro/serie/${id}`, { method: 'DELETE' });
}

export interface SessioneAllenamento {
  id: number;
  completataIl: string;
  serieFatte: number;
  serieTotali: number;
  volume: number;
  schedaId: number;
  clienteId: number;
  scheda: { nome: string };
  cliente: { nome: string };
  // Feedback del cliente a fine allenamento (facoltativi)
  nota?: string | null;
  fatica?: number | null; // da 1 a 10
}

// Il cliente salva com'è andato l'allenamento: nota e voto di fatica (null = toglie).
export function salvaFeedback(sessioneId: number, nota: string | null, fatica: number | null) {
  return apiFetch<SessioneAllenamento>(`/sessioni/${sessioneId}/feedback`, {
    method: 'PUT',
    body: JSON.stringify({ nota, fatica }),
  });
}

// Storico completo di una scheda (solo trainer): esercizi, anche quelli tolti, con tutte le serie del cliente.
export interface EsercizioConStorico extends Esercizio {
  archiviatoIl: string | null;
  registri: RegistroAllenamento[];
}

export interface StoricoScheda {
  id: number;
  nome: string;
  clienteId: number;
  archiviataIl: string | null;
  creataIl: string;
  cliente: { nome: string };
  esercizi: EsercizioConStorico[];
}

export function getStoricoScheda(schedaId: number) {
  return apiFetch<StoricoScheda>(`/schede/${schedaId}/storico`);
}

export function getSessioni(clienteId?: number) {
  const query = clienteId ? `?clienteId=${clienteId}` : '';
  return apiFetch<SessioneAllenamento[]>(`/sessioni${query}`);
}

export function completaAllenamento(schedaId: number) {
  // Mezzanotte di oggi secondo il telefono: il server conta le serie da qui in poi.
  const inizio = new Date();
  inizio.setHours(0, 0, 0, 0);
  return apiFetch<SessioneAllenamento>('/sessioni', {
    method: 'POST',
    body: JSON.stringify({ schedaId, inizioGiornata: inizio.toISOString() }),
  });
}

// Esercizi tolti da una scheda: restano salvati (con lo storico) e si possono rimettere.
export interface EsercizioArchiviato extends Esercizio {
  archiviatoIl: string;
  _count: { registri: number }; // quante serie ha registrato il cliente su questo esercizio
}

export function getEserciziArchiviati(schedaId: number) {
  return apiFetch<EsercizioArchiviato[]>(`/schede/${schedaId}/esercizi-archiviati`);
}

export function ripristinaEsercizio(id: number) {
  return apiFetch<void>(`/esercizi/${id}/ripristina`, { method: 'POST' });
}

export function getStorico(esercizioId: number) {
  return apiFetch<RegistroAllenamento[]>(`/registro/${esercizioId}`);
}

// Storico pesi generale: tutte le serie del cliente su tutte le schede (anche vecchie o archiviate),
// con il nome dell'esercizio e della scheda. L'app le raggruppa per nome dell'esercizio.
export interface SerieStorico extends RegistroAllenamento {
  nomeEsercizio: string;
  aTempo?: boolean; // plank e simili: repsFatte = secondi
  schedaId: number;
  nomeScheda: string;
}
export function getStoricoPesi(clienteId?: number) {
  return apiFetch<SerieStorico[]>(`/storico-pesi${clienteId ? `?clienteId=${clienteId}` : ''}`);
}

// ---------- Misure del corpo: peso (lo scrive il cliente) e % massa grassa (la scrive il trainer) ----------

export type TipoMisura = 'PESO' | 'MASSA_GRASSA' | 'TORACE' | 'FIANCHI' | 'BICIPITE' | 'COSCIA';

export interface MisuraCorporea {
  id: number;
  tipo: TipoMisura;
  valore: number;
  data: string; // "2026-09-29T00:00:00.000Z": conta solo il giorno
  clienteId: number;
}

// Cliente: le proprie. Trainer: quelle del cliente indicato.
export function getMisure(clienteId?: number) {
  return apiFetch<MisuraCorporea[]>(`/misure${clienteId ? `?clienteId=${clienteId}` : ''}`);
}

// Salva o corregge (se quel giorno c'è già) una misura. data = "AAAA-MM-GG".
export function salvaMisura(tipo: TipoMisura, valore: number, data: string, clienteId?: number) {
  return apiFetch<MisuraCorporea>('/misure', {
    method: 'PUT',
    body: JSON.stringify({ tipo, valore, data, clienteId }),
  });
}

export function eliminaMisura(id: number) {
  return apiFetch<void>(`/misure/${id}`, { method: 'DELETE' });
}

// ---------- Cardio e passi ----------
// Il trainer decide il piano cardio e l'obiettivo di passi; il cliente segna cardio fatto e passi.

export interface ObiettivoCardio {
  id: number;
  attivita: string;
  minuti: number;
  volteSettimana: number;
  nota: string | null;
}

export interface CardioFatto {
  id: number;
  attivita: string;
  minuti: number;
  distanzaKm: number | null;
  nota: string | null;
  data: string; // "2026-10-21T00:00:00.000Z": conta solo il giorno
  obiettivoId: number | null;
}

export interface PassiGiorno {
  id: number;
  passi: number;
  data: string;
}

export interface DatiCardio {
  obiettivoPassi: number | null;
  obiettivi: ObiettivoCardio[];
  sessioni: CardioFatto[]; // dalla più recente
  passi: PassiGiorno[]; // dal giorno più vecchio
}

export type NuovoObiettivoCardio = { attivita: string; minuti: number; volteSettimana: number; nota?: string };

// Cliente: i propri. Trainer: quelli del cliente indicato.
export function getCardio(clienteId?: number) {
  return apiFetch<DatiCardio>(`/cardio${clienteId ? `?clienteId=${clienteId}` : ''}`);
}

// clienteId: il cliente del trainer (chi si allena da solo non lo indica).
export function creaObiettivoCardio(clienteId: number | undefined, dati: NuovoObiettivoCardio) {
  return apiFetch<ObiettivoCardio>('/cardio/obiettivi', { method: 'POST', body: JSON.stringify({ clienteId, ...dati }) });
}

export function modificaObiettivoCardio(id: number, dati: NuovoObiettivoCardio) {
  return apiFetch<ObiettivoCardio>(`/cardio/obiettivi/${id}`, { method: 'PUT', body: JSON.stringify(dati) });
}

export function eliminaObiettivoCardio(id: number) {
  return apiFetch<void>(`/cardio/obiettivi/${id}`, { method: 'DELETE' });
}

// passi = null toglie l'obiettivo.
export function salvaObiettivoPassi(clienteId: number | undefined, passi: number | null) {
  return apiFetch<{ obiettivoPassi: number | null }>('/cardio/obiettivo-passi', {
    method: 'PUT',
    body: JSON.stringify({ clienteId, passi }),
  });
}

export function segnaCardio(dati: {
  attivita: string;
  minuti: number;
  data: string; // "AAAA-MM-GG"
  distanzaKm?: number | null;
  nota?: string;
  obiettivoId?: number | null;
}) {
  return apiFetch<CardioFatto>('/cardio/sessioni', { method: 'POST', body: JSON.stringify(dati) });
}

export function eliminaCardio(id: number) {
  return apiFetch<void>(`/cardio/sessioni/${id}`, { method: 'DELETE' });
}

// Salva o corregge (se quel giorno ci sono già) i passi di un giorno.
export function salvaPassi(data: string, passi: number) {
  return apiFetch<PassiGiorno>('/cardio/passi', { method: 'PUT', body: JSON.stringify({ data, passi }) });
}

// ---------- Diario alimentare ----------
// Il cliente scrive i pasti di ogni giorno (con il suo consenso); il trainer legge e commenta.

// I 5 pasti fissi, più EXTRA: voce aggiunta dal cliente con un nome suo ("Post cena"…).
export type TipoPasto = 'COLAZIONE' | 'SPUNTINO_MATTINA' | 'PRANZO' | 'SPUNTINO_POMERIGGIO' | 'CENA' | 'EXTRA';

export interface PastoDiario {
  tipo: TipoPasto;
  nome: string | null; // solo per EXTRA
  testo: string;
  ora: string | null; // "13:15"
}

export interface GiornoDiario {
  id: number;
  data: string; // "2026-10-21T00:00:00.000Z": conta solo il giorno
  olioCucchiai: number | null;
  acquaLitri: number | null;
  sensazioni: string | null;
  commentoTrainer: string | null;
  commentatoIl: string | null;
  pasti: PastoDiario[];
}

export interface DatiDiario {
  consenso: boolean;
  giorni: GiornoDiario[]; // dal più recente
}

export type GiornataDaSalvare = {
  pasti: Partial<Record<Exclude<TipoPasto, 'EXTRA'>, { testo: string; ora?: string | null }>>;
  extra: { nome: string; testo: string; ora?: string | null }[];
  olioCucchiai: number | null;
  acquaLitri: number | null;
  sensazioni: string;
};

// Cliente: il proprio. Trainer: quello del cliente indicato.
export function getDiario(clienteId?: number) {
  return apiFetch<DatiDiario>(`/diario${clienteId ? `?clienteId=${clienteId}` : ''}`);
}

// false = ritira il consenso: il diario viene cancellato.
export function salvaConsensoDiario(consenso: boolean) {
  return apiFetch<{ consenso: boolean }>('/diario/consenso', { method: 'PUT', body: JSON.stringify({ consenso }) });
}

// Salva tutta la giornata (data = "AAAA-MM-GG"). Risposta null = giornata vuota, tolta.
export function salvaGiornataDiario(data: string, giornata: GiornataDaSalvare) {
  return apiFetch<GiornoDiario | null>(`/diario/${data}`, { method: 'PUT', body: JSON.stringify(giornata) });
}

// Il trainer commenta una giornata (commento vuoto = tolto).
export function commentaGiornataDiario(clienteId: number, data: string, commento: string) {
  return apiFetch<GiornoDiario>(`/diario/${data}/commento`, { method: 'PUT', body: JSON.stringify({ clienteId, commento }) });
}

// ---------- Programmi Liftio in arrivo ----------
// Per ora si guardano soltanto: "Avvisami" salva l'interesse (nessun prezzo, nessun acquisto).
// Annuncio dell'amministratore a chi aspetta un programma (es. "Il programma Principiante è pronto!").
export interface AnnuncioProgramma {
  id: number;
  programma: string;
  messaggio: string;
  creatoIl: string;
}

// avvisi: i programmi per cui ho toccato "Avvisami"; annunci: quelli nuovi, non ancora visti.
export function getAvvisiProgrammi() {
  return apiFetch<{ avvisi: string[]; annunci?: AnnuncioProgramma[] }>('/programmi/avvisi');
}

// "Ok, visto": spegne il pallino su Programmi.
export function segnaAnnunciVisti() {
  return apiFetch<void>('/programmi/annunci/visti', { method: 'POST' });
}

export function salvaAvvisoProgramma(chiave: string, attivo: boolean) {
  return apiFetch<{ programma: string; attivo: boolean }>(`/programmi/${encodeURIComponent(chiave)}/avviso`, {
    method: 'PUT',
    body: JSON.stringify({ attivo }),
  });
}

// Solo amministratore: quante persone aspettano ogni programma.
export interface DatiProgrammiAdmin {
  conteggi: Record<string, number>;
  ultimoAvvisoIl?: string | null; // quando è arrivato l'ultimo "Avvisami" (per il pallino)
  ultimiAnnunci?: Record<string, { messaggio: string; creatoIl: string }>;
}
export function getConteggiProgrammi() {
  return apiFetch<DatiProgrammiAdmin>('/admin/programmi');
}

// Solo amministratore: manda un messaggio a chi aspetta quel programma.
export function inviaAnnuncioProgramma(chiave: string, messaggio: string) {
  return apiFetch<AnnuncioProgramma & { destinatari: number }>(`/admin/programmi/${encodeURIComponent(chiave)}/annuncio`, {
    method: 'POST',
    body: JSON.stringify({ messaggio }),
  });
}

// ---- Notifica a fine recupero (vedi notifiche.ts) ----
// Chiave pubblica del server per iscrivere il telefono (null = notifiche non attive sul server).
export function getChiavePush() {
  return apiFetch<{ chiave: string | null }>('/push/chiave');
}
export function salvaIscrizionePush(iscrizione: PushSubscriptionJSON) {
  return apiFetch<{ ok: true }>('/push/iscrizione', { method: 'POST', body: JSON.stringify(iscrizione) });
}
export function togliIscrizionePush(endpoint: string) {
  return apiFetch<{ ok: true }>('/push/iscrizione', { method: 'DELETE', body: JSON.stringify({ endpoint }) });
}
// keepalive: la richiesta parte anche se il telefono sta mettendo l'app in sottofondo.
export function programmaAvvisoTimer(traSecondi: number, titolo: string, testo: string) {
  return apiFetch<{ ok: true }>('/push/avviso', { method: 'PUT', keepalive: true, body: JSON.stringify({ traSecondi, titolo, testo }) });
}
export function annullaAvvisoTimer() {
  return apiFetch<{ ok: true }>('/push/avviso', { method: 'DELETE', keepalive: true });
}
