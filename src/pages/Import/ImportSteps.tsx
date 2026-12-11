import { Check } from 'lucide-react';
import { cn } from 'lib/utils';

export type ImportStep = 'choose' | 'check' | 'done';

const STEPS: { id: ImportStep; label: string }[] = [
  { id: 'choose', label: 'Choose file' },
  { id: 'check', label: 'Check what will happen' },
  { id: 'done', label: 'Done' },
];

export function ImportSteps({ step }: { step: ImportStep }) {
  const at = STEPS.findIndex((s) => s.id === step);
  return (
    <ol aria-label="Import steps" className="flex flex-wrap items-center gap-2">
      {STEPS.map((s, i) => (
        <li key={s.id} className="contents">
          {i > 0 && <span aria-hidden className="h-px w-10 bg-zinc-300" />}
          <span
            aria-current={i === at ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 text-sm',
              i < at && 'text-zinc-600',
              i === at && 'font-semibold',
              i > at && 'text-zinc-400',
            )}
          >
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full text-xs',
                i < at && 'bg-brand text-white',
                i === at && 'bg-zinc-900 text-white',
                i > at && 'border border-zinc-300',
              )}
            >
              {i < at || (i === at && s.id === 'done') ? <Check className="size-3.5" /> : i + 1}
            </span>
            {s.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
