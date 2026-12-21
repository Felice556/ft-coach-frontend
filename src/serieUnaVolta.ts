// Registrare una serie UNA volta sola, anche con poca linea.
//
// Il problema: la serie arriva al server e viene salvata, ma la risposta si perde per strada.
// Il cliente vede un errore, ritocca il pulsante e la stessa serie finirebbe nello storico due volte.
// Qui, dopo un errore, prima di mandarla di nuovo guardiamo nello storico se c'era già.

type Serie = { id: number; pesoUsato: number; repsFatte: number };

// Una serie mandata senza sapere com'è andata. dopoId = l'ultima serie che conoscevamo prima di mandarla.
export interface SerieInSospeso {
  pesoUsato: number;
  repsFatte: number;
  dopoId: number;
}

const ultimoId = (serie: { id: number }[], almeno = 0) => serie.reduce((m, s) => Math.max(m, s.id), almeno);

// La serie in sospeso è arrivata al server? È quella nuova (id più alto) con gli stessi numeri.
export function trovaSalvata<S extends Serie>(storico: S[], sospesa: SerieInSospeso): S | undefined {
  return storico.find((s) => s.id > sospesa.dopoId && s.pesoUsato === sospesa.pesoUsato && s.repsFatte === sospesa.repsFatte);
}

export async function registraUnaVolta<S extends Serie>(p: {
  pesoUsato: number;
  repsFatte: number;
  note: { id: number }[]; // le serie già conosciute di questo esercizio
  sospesa: SerieInSospeso | null; // rimasta da un tentativo precedente
  segnaSospesa: (s: SerieInSospeso | null) => void;
  invia: () => Promise<S>;
  leggiStorico: () => Promise<S[]>;
}): Promise<{ serie: S; giaSalvata: boolean }> {
  let dopoId = ultimoId(p.note);

  // Un tentativo di prima è finito con un errore: era arrivato? Se lo storico non si legge
  // (ancora senza linea) ci fermiamo qui: meglio ritoccare che rischiare un doppione.
  if (p.sospesa) {
    const storico = await p.leggiStorico();
    // Se intanto lo storico a schermo si è aggiornato e la mostra già, questa è una serie nuova.
    const trovata = trovaSalvata(storico, { ...p.sospesa, dopoId: ultimoId(p.note, p.sospesa.dopoId) });
    p.segnaSospesa(null);
    if (trovata) return { serie: trovata, giaSalvata: true };
    dopoId = ultimoId(storico, dopoId);
  }

  try {
    return { serie: await p.invia(), giaSalvata: false };
  } catch (err) {
    const sospesa = { pesoUsato: p.pesoUsato, repsFatte: p.repsFatte, dopoId };
    p.segnaSospesa(sospesa);
    // Se la linea è già tornata lo scopriamo subito, senza far ritoccare niente.
    const storico = await p.leggiStorico().catch(() => null);
    const trovata = storico && trovaSalvata(storico, sospesa);
    if (!trovata) throw err;
    p.segnaSospesa(null);
    return { serie: trovata, giaSalvata: true };
  }
}
