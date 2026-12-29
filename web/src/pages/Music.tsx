import { PageHeader } from '../components/Layout';
import Walkon, { SongButton } from '../components/Walkon';
import { useGame } from '../state';
import { DARTS_SONGS, WALKONS } from '../walkons';

const LIST = 'grid gap-3 sm:grid-cols-2';

/** Every song of the darts in one place: the hall's, our players' and the best known of the rest. */
export default function Music() {
  const s = useGame();
  const songs = (kind: 'hall' | 'legend') => DARTS_SONGS.filter((x) => x.kind === kind).map((x) => (
    <SongButton key={x.id} id={x.id} song={x} label={x.title} note={x.note} />
  ));
  return (
    <>
      <PageHeader title="Dartmusik" sub="30 sekunder af hver sang" />
      <h2 className="mb-3 text-xl font-bold">Salens sange</h2>
      <div className={LIST}>{songs('hall')}</div>
      <h2 className="mt-8 mb-3 text-xl font-bold">Spillernes kendingsmelodier</h2>
      <div className={LIST}>{s.players.filter((p) => WALKONS[p.player.id]).map((p) => <Walkon key={p.player.id} id={p.player.id} name={p.player.name} />)}</div>
      <h2 className="mt-8 mb-3 text-xl font-bold">Andre kendte</h2>
      <div className={LIST}>{songs('legend')}</div>
    </>
  );
}
