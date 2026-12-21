// Logica della home del cliente: quale scheda proporre per prima e quali giorni della settimana sono già allenati.

export interface StatoPerScelta {
  id: number;
  ultimaData: Date | null; // ultima serie registrata su questa scheda
  iniziataOggi: boolean;
  chiusaOggi: boolean; // oggi ha già toccato "Allenamento completato"
}

// La scheda da mettere in primo piano:
// 1. quella iniziata oggi e non ancora chiusa (si stava allenando);
// 2. altrimenti quella dopo l'ultima fatta, nell'ordine scelto dal trainer (dopo l'ultima si riparte dalla prima);
// 3. se non ha mai fatto niente, la prima.
export function prossimaScheda(schede: StatoPerScelta[]): number | null {
  if (schede.length === 0) return null;
  const inCorso = schede.find((s) => s.iniziataOggi && !s.chiusaOggi);
  if (inCorso) return inCorso.id;
  let ultima = -1;
  schede.forEach((s, i) => {
    if (s.ultimaData && (ultima < 0 || s.ultimaData > schede[ultima].ultimaData!)) ultima = i;
  });
  return schede[(ultima + 1) % schede.length].id;
}

export interface GiornoSettimana {
  data: Date;
  allenato: boolean;
  oggi: boolean;
}

// I 7 giorni di questa settimana, da lunedì a domenica.
export function settimana(dateAllenate: (string | Date)[], adesso = new Date()): GiornoSettimana[] {
  const fatti = new Set(dateAllenate.map((d) => new Date(d).toDateString()));
  const daLunedi = (adesso.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const data = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() - daLunedi + i);
    return { data, allenato: fatti.has(data.toDateString()), oggi: i === daLunedi };
  });
}
