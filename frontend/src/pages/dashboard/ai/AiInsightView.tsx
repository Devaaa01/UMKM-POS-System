import React, { useState } from 'react';
import { AlertTriangle, RefreshCw, Sparkles } from 'lucide-react';
import { api, type AiAnswer, type AiPeriod } from '../../../services/api';
import { Button } from '../../../components/ui/Button';
import { describeAiError, sourceLabel, timeWib, type AiProblem } from './aiView';

const warningBox = 'bg-amber-50 border border-amber-200 text-amber-800';
const errorBox = 'bg-rose-50 border border-rose-200 text-rose-700';

export const SourceBadge: React.FC<{ answer: AiAnswer }> = ({ answer }) => {
  const style =
    answer.source === 'gemini'
      ? 'bg-accent-soft text-accent-text'
      : answer.source === 'cache'
      ? 'bg-subtle text-ink-secondary'
      : warningBox;
  return (
    <p className="text-xs text-ink-secondary flex items-center gap-2">
      <span className={`px-1.5 py-0.5 rounded ${style}`}>{sourceLabel(answer.source)}</span>
      <span>{timeWib(answer.generated_at)}</span>
    </p>
  );
};

const AnswerList: React.FC<{ title: string; items: string[] }> = ({ title, items }) =>
  items.length === 0 ? null : (
    <div>
      <p className="text-xs font-semibold text-ink-secondary">{title}</p>
      <ul className="list-disc pl-5 text-sm text-ink leading-relaxed">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );

export const AnswerBody: React.FC<{ answer: AiAnswer }> = ({ answer }) => (
  <div className="space-y-2">
    <p className="text-sm text-ink leading-relaxed whitespace-pre-line">{answer.summary}</p>
    <AnswerList title="Sorotan" items={answer.highlights ?? []} />
    <AnswerList title="Saran" items={answer.recommendations ?? []} />
  </div>
);

export const ProblemBox: React.FC<{ problem: AiProblem; onRetry: () => void; disabled: boolean }> = ({
  problem,
  onRetry,
  disabled,
}) => (
  <div className="space-y-2">
    <div className={`rounded-xl p-3 text-xs space-y-2 ${problem.tone === 'warning' ? warningBox : errorBox}`}>
      <p className="flex items-start gap-1.5">
        <AlertTriangle className="w-4 h-4 flex-shrink-0" />
        <span>
          {problem.message} {problem.hint}
          {problem.waitSeconds ? ` Coba lagi setelah ${problem.waitSeconds} detik.` : ''}
        </span>
      </p>
      {problem.retry && (
        <Button variant="outline" size="sm" onClick={onRetry} disabled={disabled}>
          Coba lagi
        </Button>
      )}
    </div>
    {problem.fallback && (
      <div className="border border-border rounded-xl p-3 space-y-2">
        <SourceBadge answer={{ ...problem.fallback, source: 'rule_based' }} />
        <AnswerBody answer={problem.fallback} />
      </div>
    )}
  </div>
);

interface AiInsightViewProps {
  period: AiPeriod;
  limited: boolean;
  onLimited: () => void;
}

export const AiInsightView: React.FC<AiInsightViewProps> = ({ period, limited, onLimited }) => {
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<AiAnswer | null>(null);
  const [problem, setProblem] = useState<AiProblem | null>(null);

  // Only on request: calling on every dashboard visit would use up the AI quota
  const load = async () => {
    setLoading(true);
    setAnswer(null);
    setProblem(null);
    try {
      setAnswer(await api.aiInsight(period));
    } catch (err) {
      const found = describeAiError(err);
      setProblem(found);
      if (found.waitSeconds) onLimited();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2 min-w-0">
      <p className="text-xs font-bold text-ink-secondary uppercase tracking-wider">Ringkasan</p>
      <div className="space-y-2" id="ai-insight" aria-live="polite" aria-busy={loading}>
        {!loading && !answer && !problem && (
          <Button size="sm" onClick={load} disabled={limited}>
            <Sparkles className="w-3.5 h-3.5" />
            Buat ringkasan
          </Button>
        )}
        {loading && (
          <div className="space-y-2">
            <div className="h-3 rounded bg-subtle animate-pulse" />
            <div className="h-3 rounded bg-subtle animate-pulse w-5/6" />
            <div className="h-3 rounded bg-subtle animate-pulse w-2/3" />
            <p className="text-xs text-ink-secondary">Menyusun ringkasan, bisa sampai 20 detik</p>
          </div>
        )}
        {answer && (
          <>
            <AnswerBody answer={answer} />
            <div className="flex items-center gap-2">
              <SourceBadge answer={answer} />
              <Button variant="ghost" size="sm" onClick={load} disabled={limited} aria-label="Buat ulang ringkasan">
                <RefreshCw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </>
        )}
        {problem && <ProblemBox problem={problem} onRetry={load} disabled={limited} />}
      </div>
    </div>
  );
};
