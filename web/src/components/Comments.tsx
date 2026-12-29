import { Send, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { errorMessage } from '../api';
import { useAuth } from '../auth';
import { ago } from '../format';
import { useGame, useStateCtx } from '../state';

/** The talk about one match; it is also part of the shared chat (pages/Chat). */
export default function Comments({ matchId }: { matchId: string }) {
  const s = useGame();
  const { change } = useStateCtx();
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const list = s.comments.filter((c) => c.matchId === matchId).reverse().slice(0, 50);

  async function send(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try { await change('/api/comments', { method: 'POST', json: { matchId, text } }); setText(''); } catch (err) { setError(errorMessage(err)); }
  }
  return (
    <div>
      <form onSubmit={send} className="mb-4 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} aria-label="Kommentar" placeholder="Skriv til de andre…" className="field" />
        <button type="submit" disabled={!text.trim()} aria-label="Send" className="btn-primary px-4"><Send className="h-5 w-5" /></button>
      </form>
      {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
      <ul className="space-y-3">
        {list.map((c) => (
          <li key={c.id} className="card p-4">
            <p className="mb-1 flex items-center gap-2 text-xs text-muted"><span className="font-semibold text-fg">{c.by}</span>{ago(c.at)}
              {(c.by === user?.name || user?.admin) && (
                <button aria-label="Slet kommentar" className="ml-auto rounded-lg p-1 hover:bg-soft"
                  onClick={() => { if (confirm('Slet kommentaren?')) void change(`/api/comments/${c.id}`, { method: 'DELETE' }); }}><Trash2 className="h-4 w-4" /></button>
              )}</p>
            <p className="break-words whitespace-pre-wrap">{c.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
