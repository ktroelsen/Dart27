import { Bot } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth';
import { PageHeader } from '../components/Layout';
import PointsTable from '../components/PointsTable';
import { useGame } from '../state';

const RULES: [string, string][] = [
  ['Vinder af kampen, mest for en underdog', '1–5'], ['Præcist sætresultat', '+2'], ["Over/under antal 180'ere", '2'], ['Tættest på højeste lukning', '2'],
  ["Flest 180'ere", '1'], ["Lige mange 180'ere", '4'], ['9-darter: rigtigt nej', '1'], ['9-darter: rigtigt ja', '10'],
  ['Træet: kvartfinalist', '1'], ['Træet: semifinalist', '3'], ['Træet: finalist', '6'], ['Træet: verdensmester', '12'],
];

export default function Standings() {
  const s = useGame();
  const { user } = useAuth();
  // In the address, so that Back from a match returns to the same view.
  const [params, setParams] = useSearchParams();
  const detailed = params.get('vis') === 'kampe';
  // Equal points share a place.
  const place = (i: number) => s.table.findIndex((r) => r.points === s.table[i].points) + 1;
  return (
    <>
      <PageHeader title="Stilling" sub="Kan I slå Claude?" />
      <div role="group" aria-label="Visning" className="mb-4 grid grid-cols-2 gap-2">
        {([[false, 'Samlet'], [true, 'Kamp for kamp']] as const).map(([v, text]) => (
          <button key={text} type="button" aria-pressed={detailed === v} onClick={() => setParams(v ? { vis: 'kampe' } : {}, { replace: true })}
            className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${detailed === v ? 'bg-accent text-on-accent' : 'bg-soft hover:bg-line'}`}>{text}</button>
        ))}
      </div>
      {detailed ? <PointsTable /> : <ol className="space-y-2">
        {s.table.map((r, i) => (
          <li key={r.name} className={`card flex items-center gap-4 p-4 ${r.name === user?.name ? 'ring-2 ring-accent' : ''}`}>
            <span className={`w-8 text-center text-xl font-extrabold num ${['', 'text-gold', 'text-silver', 'text-bronze'][r.points ? place(i) : 0] ?? 'text-muted'}`}>{place(i)}</span>
            <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 truncate font-bold">{r.name}{r.name === 'Claude' && <Bot className="h-4 w-4 text-muted" />}</span>
              <span className="text-xs text-muted">{r.guesses} gæt · {r.winners} rigtige vindere · {r.exact} præcise{r.bracketPoints ? ` · ${r.bracketPoints} fra træet` : ''}</span></span>
            <span className="text-2xl font-extrabold num">{r.points}</span>
          </li>
        ))}
      </ol>}
      <h2 className="mt-10 mb-3 text-xl font-bold">Sådan får I point</h2>
      <dl className="card divide-y divide-line">{RULES.map(([k, v]) => <div key={k} className="flex justify-between px-4 py-3 text-sm"><dt>{k}</dt><dd className="font-bold num">{v}</dd></div>)}</dl>
      <p className="mt-3 text-sm text-muted">De to spilleres sejre giver 6 point tilsammen: 3 og 3 i en lige kamp, 1 og 5 når den ene er stor favorit. Pointene følger de nyeste odds, indtil kampen låser.</p>
      <p className="mt-3 text-sm text-muted">Gæt låser, når admin starter kampen, og senest når den ventes at starte. Er to lige tæt på lukningen, får begge point. Claude gætter på samme vilkår.</p>
    </>
  );
}
