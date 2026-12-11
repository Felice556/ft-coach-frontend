// Le note scritte nell'ultimo allenamento passato con almeno una nota, ognuna con il numero
// della sua serie (contando anche le serie senza nota). Così sotto "Ultima volta" il cliente
// rilegge tutte le note di quel giorno accanto al loro carico, non solo quella dell'ultima serie.
export interface SerieConNota {
  data: string;
  nota?: string | null;
}

export function noteUltimoAllenamento<T extends SerieConNota>(
  storico: T[], // dalla serie più vecchia alla più recente
  oggi: (dataIso: string) => boolean,
  escludi: (nota: string) => boolean = () => false, // es. le mini-serie "12+5+4" del cluster a totale
): { data: string; note: { serie: T; numero: number }[] } | null {
  const conNota = (x: T) => !!x.nota && !!x.nota.trim() && !escludi(x.nota);
  const ultima = [...storico].reverse().find((x) => conNota(x) && !oggi(x.data));
  if (!ultima) return null;
  const giorno = new Date(ultima.data).toDateString();
  const note = storico
    .filter((x) => new Date(x.data).toDateString() === giorno)
    .map((serie, i) => ({ serie, numero: i + 1 }))
    .filter(({ serie }) => conNota(serie));
  return { data: ultima.data, note };
}
