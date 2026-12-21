import type { ReactNode } from 'react';
import { Area, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import { RegistroAllenamento } from './api';
import { migliorePerGiorno, record, variazione } from './calcoloProgressi';

// I colori del grafico mantengono il contrasto sulle superfici scure dell'interfaccia.
import { useColoriTema } from './tema';
import { locale, tr } from './lingua';

interface Props {
  storico: RegistroAllenamento[];
  titolo?: string; // es. "Progressi di Marco" nella vista del trainer
}

function Dato({ etichetta, valore, sotto }: { etichetta: string; valore: ReactNode; sotto?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-2 px-2.5 py-2.5">
      <p className="whitespace-nowrap text-xs font-semibold text-muted">{etichetta}</p>
      <p className="mt-0.5 whitespace-nowrap text-[15px] font-extrabold leading-tight tabular-nums">{valore}</p>
      {sotto && <p className="mt-0.5 text-xs text-muted">{sotto}</p>}
    </div>
  );
}

const kg = (n: number) => `${n.toLocaleString(locale, { maximumFractionDigits: 2 })} kg`;

export default function ProgressoChart({ storico, titolo = tr('Storico carichi', 'Load history') }: Props) {
  // Colori letti dal tema attuale: il grafico cambia insieme a chiaro/scuro.
  const COLORI = useColoriTema();
  // Il cliente registra ogni serie: in un giorno ci sono più righe.
  // Per il grafico teniamo la serie migliore di ogni giorno (più peso, a parità più reps),
  // altrimenti la linea farebbe su e giù dentro la stessa giornata.
  const dati = migliorePerGiorno(storico);
  const rec = record(dati);
  const v = variazione(dati);

  if (!rec || !v) {
    // Con un solo giorno non c'è una "progressione" da disegnare.
    return (
      <p className="rounded-xl border border-line bg-surface-2 px-4 py-4 text-sm leading-relaxed text-muted">
        {tr('Lo storico carichi compare dopo almeno due giorni di allenamento su questo esercizio.', 'The load history appears after at least two training days on this exercise.')}
      </p>
    );
  }
  const ultimo = dati[dati.length - 1];

  // Asse Y calcolato da noi: limiti e tacche a multipli "tondi" (5 kg, o 10 se
  // l'intervallo è ampio), così le etichette sono corte e leggibili sul telefono.
  const pesi = dati.map((d) => d.peso);
  const passo = Math.max(...pesi) - Math.min(...pesi) > 40 ? 10 : 5;
  const minimoY = Math.max(0, Math.floor((Math.min(...pesi) - 1) / passo) * passo);
  const massimoY = Math.ceil((Math.max(...pesi) + 2) / passo) * passo;
  const tacche: number[] = [];
  for (let t = minimoY; t <= massimoY; t += passo) tacche.push(t);

  // Con pochi punti scriviamo il peso sopra ogni punto: si legge senza toccare il grafico.
  const mostraValori = dati.length <= 8;
  const iRecord = dati.indexOf(rec);
  const idGradiente = `area-progressi-${titolo.replace(/\W/g, '')}`;
  const testoAndamento =
    v.kg !== 0 ? `${v.kg > 0 ? '+' : '−'}${kg(Math.abs(v.kg))}` : v.reps !== 0 ? `${v.reps > 0 ? '+' : '−'}${Math.abs(v.reps)} ${tr('rip.', 'reps')}` : tr('Stabile', 'Steady');

  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface px-3 py-4 sm:px-4">
      <div className="px-1">
        <p className="text-sm font-extrabold uppercase tracking-wide text-ink">{titolo}</p>
        <p className="mt-1 text-xs text-muted">{tr('Ogni punto è la serie più pesante di quel giorno.', 'Each point is the heaviest set of that day.')}</p>
      </div>

      {/* I tre numeri che contano, prima del grafico */}
      <div className="grid grid-cols-3 gap-2">
        <Dato etichetta={tr('Record', 'Best')} valore={kg(rec.peso)} sotto={`× ${rec.reps} · ${rec.etichetta}`} />
        <Dato etichetta={tr('Ultima volta', 'Last time')} valore={kg(ultimo.peso)} sotto={`× ${ultimo.reps} · ${ultimo.etichetta}`} />
        <Dato
          etichetta={tr('Andamento', 'Trend')}
          valore={
            <span className={`inline-flex items-center gap-1 ${v.tendenza === 'su' ? 'text-success' : v.tendenza === 'giu' ? 'text-warning' : ''}`}>
              {testoAndamento}
            </span>
          }
          sotto={tr(`dal ${v.dal}`, `since ${v.dal}`)}
        />
      </div>

      {/* ResponsiveContainer: il grafico prende sempre tutta la larghezza del telefono */}
      <ResponsiveContainer width="100%" height={230}>
        <ComposedChart data={dati} margin={{ top: 24, right: 16, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={idGradiente} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLORI.principale} stopOpacity={0.3} />
              <stop offset="100%" stopColor={COLORI.principale} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={COLORI.griglia} strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="etichetta" tick={{ fontSize: 12, fill: COLORI.testo }} stroke={COLORI.griglia} tickLine={false} axisLine={false} tickMargin={10} minTickGap={20} />
          <YAxis
            tick={{ fontSize: 12, fill: COLORI.testo }}
            stroke={COLORI.griglia}
            tickLine={false}
            axisLine={false}
            width={40}
            domain={[minimoY, massimoY]}
            ticks={tacche}
          />
          <Tooltip
            cursor={{ stroke: COLORI.testo, strokeDasharray: '3 3' }}
            separator=": "
            formatter={(value: number, _name, item) => [`${value.toLocaleString(locale)} kg × ${item.payload.reps}`, tr('Serie migliore', 'Best set')]}
            contentStyle={{
              background: COLORI.tooltip,
              border: `1px solid ${COLORI.griglia}`,
              borderRadius: 12,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
              padding: '10px 14px',
              fontSize: 13,
              color: COLORI.inchiostro,
            }}
            labelStyle={{ color: COLORI.testo }}
            itemStyle={{ color: COLORI.inchiostro }}
          />
          <Area tooltipType="none" type="monotone" dataKey="peso" stroke="none" fill={`url(#${idGradiente})`} isAnimationActive={false} activeDot={false} />
          <Line
            type="monotone"
            dataKey="peso"
            isAnimationActive={false}
            stroke={COLORI.principale}
            strokeWidth={3}
            // Il record ha un punto più grande, con l'anello colorato
            dot={(p: { cx?: number; cy?: number; index?: number }) => (
              <circle
                key={`punto-${p.index}`}
                cx={p.cx}
                cy={p.cy}
                r={p.index === iRecord ? 7 : 4}
                fill={p.index === iRecord ? COLORI.successo : COLORI.principale}
                stroke={COLORI.sfondo}
                strokeWidth={2}
              />
            )}
            activeDot={{ r: 6, fill: COLORI.principale, stroke: COLORI.sfondo, strokeWidth: 2 }}
          >
            {mostraValori && (
              <LabelList
                dataKey="peso"
                position="top"
                offset={12}
                formatter={(val: number) => val.toLocaleString(locale)}
                style={{ fontSize: 12, fontWeight: 700, fill: COLORI.inchiostro }}
              />
            )}
          </Line>
        </ComposedChart>
      </ResponsiveContainer>
      <p className="flex items-center gap-2 px-1 text-xs text-muted">
        <span className="inline-block h-3 w-3 rounded-full" style={{ background: COLORI.successo }} />
        {tr('Il punto verde è il tuo record.', 'The green dot is your best.')}
      </p>
    </div>
  );
}
