// Attività del trainer: chi si è allenato questa settimana e chi è fermo da un po'.
import type { Cliente } from './api';

export const GIORNI_FERMO = 7;

export interface ClienteFermo {
  cliente: Cliente;
  giorni: number | null; // null = non si è mai allenato
}

const inizioGiorno = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const giorniPassati = (iso: string, adesso = new Date()) => Math.round((inizioGiorno(adesso) - inizioGiorno(new Date(iso))) / 86_400_000);

// Clienti fermi da almeno 7 giorni, da chi manca da più tempo; in fondo chi non ha mai iniziato.
// Restano fuori i sospesi e i clienti di cui il server non dice niente (campo assente: server non aggiornato).
export function clientiFermi(clienti: Cliente[], adesso = new Date()): ClienteFermo[] {
  return clienti
    .filter((c) => !c.sospeso && c.ultimoAllenamento !== undefined)
    .map((cliente) => ({ cliente, giorni: cliente.ultimoAllenamento ? giorniPassati(cliente.ultimoAllenamento, adesso) : null }))
    .filter((x) => x.giorni === null || x.giorni >= GIORNI_FERMO)
    .sort((a, b) => (b.giorni ?? -1) - (a.giorni ?? -1) || a.cliente.nome.localeCompare(b.cliente.nome));
}

// Quanti clienti hanno segnato almeno una serie da lunedì a oggi.
export function allenatiQuestaSettimana(clienti: Cliente[], adesso = new Date()): number {
  const daLunedi = (adesso.getDay() + 6) % 7;
  return clienti.filter((c) => c.ultimoAllenamento && giorniPassati(c.ultimoAllenamento, adesso) <= daLunedi).length;
}
