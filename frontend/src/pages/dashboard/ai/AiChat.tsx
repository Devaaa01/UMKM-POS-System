import React, { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { api, ApiError, type AiAnswer, type AiPeriod } from '../../../services/api';
import { Button } from '../../../components/ui/Button';
import { describeAiError, type AiProblem } from './aiView';
import { AnswerBody, ProblemBox, SourceBadge } from './AiInsightView';

const EXAMPLES = ['Jam berapa paling sepi?', 'Menu apa yang paling laris?', 'Saran promo untuk jam sepi'];
const MAX_CHARS = 500;

interface Entry {
  id: number;
  question: string;
  answer?: AiAnswer;
  problem?: AiProblem;
}

interface AiChatProps {
  period: AiPeriod;
  limited: boolean;
  onLimited: () => void;
}

export const AiChat: React.FC<AiChatProps> = ({ period, limited, onLimited }) => {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(false);
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const locked = waiting || limited;

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [entries]);

  // Each question is answered on its own; the list is only kept on screen
  const ask = async (raw: string, replaceId?: number) => {
    const question = raw.trim();
    if (!question || locked) return;
    const id = nextId.current++;
    setEntries((prev) => [...prev.filter((e) => e.id !== replaceId), { id, question }]);
    setText('');
    setWaiting(true);
    const finish = (result: Partial<Entry>) =>
      setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...result } : e)));
    try {
      finish({ answer: await api.aiChat(question, period) });
    } catch (err) {
      const problem = describeAiError(err);
      finish({ problem });
      if (problem.waitSeconds) onLimited();
      // The server refused the question itself: put it back so it can be corrected
      if (err instanceof ApiError && err.status === 400) setText(question);
    } finally {
      setWaiting(false);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void ask(text);
  };

  return (
    <div className="space-y-2 min-w-0">
      <p className="text-xs font-bold text-ink-secondary uppercase tracking-wider">Tanya Asisten</p>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => void ask(example)}
            disabled={locked}
            className="ai-example btn-touch text-xs px-2.5 py-1.5 rounded-lg border border-border bg-subtle text-ink cursor-pointer disabled:opacity-50"
          >
            {example}
          </button>
        ))}
      </div>

      <div ref={listRef} id="ai-chat" className="max-h-72 overflow-y-auto space-y-3" aria-live="polite" aria-busy={waiting}>
        {entries.map((entry) => (
          <div key={entry.id} className="space-y-2">
            <p className="ml-8 text-sm bg-accent-soft text-accent-text rounded-xl px-3 py-2 break-words">
              {entry.question}
            </p>
            {entry.answer && (
              <div className="mr-8 border border-border rounded-xl px-3 py-2 space-y-2">
                <AnswerBody answer={entry.answer} />
                <SourceBadge answer={entry.answer} />
              </div>
            )}
            {entry.problem && (
              <ProblemBox problem={entry.problem} disabled={locked} onRetry={() => void ask(entry.question, entry.id)} />
            )}
          </div>
        ))}
        {waiting && <p className="text-xs text-ink-secondary">Sedang menjawab...</p>}
      </div>

      <form onSubmit={submit} className="flex items-center gap-2">
        <input
          type="text"
          id="ai-question"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_CHARS}
          disabled={locked}
          placeholder="Tulis pertanyaan..."
          aria-label="Pertanyaan untuk asisten"
          className="flex-1 min-w-0 text-sm px-3 py-2 bg-surface border border-border rounded-lg text-ink disabled:opacity-50"
        />
        <Button type="submit" size="sm" disabled={locked || !text.trim()} aria-label="Kirim pertanyaan">
          <Send className="w-4 h-4" />
        </Button>
      </form>
      <p className="text-xs text-ink-secondary">
        Setiap pertanyaan dijawab sendiri; asisten tidak mengingat pesan sebelumnya.
        {text.length > 400 ? ` Sisa ${MAX_CHARS - text.length} karakter.` : ''}
      </p>
    </div>
  );
};
