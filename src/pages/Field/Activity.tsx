import { Card } from 'components/ui/card';
import { recentActivity } from 'modules/summary';
import type { Sample } from 'types';
import { cn } from 'lib/utils';

export function Activity({ samples }: { samples: Sample[] }) {
  const items = recentActivity(samples);
  if (items.length === 0) return null;
  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <h2 className="text-[15px] font-semibold">Activity</h2>
      <ul className="flex flex-col gap-2.5 text-[13px]">
        {items.map((i, k) => (
          <li key={k} className="flex gap-2.5">
            <span
              className={cn('mt-1.5 size-2 shrink-0 rounded-full', i.kind === 'import' ? 'bg-brand' : 'bg-zinc-400')}
            />
            <span className="flex flex-col">
              <span>{i.text}</span>
              <span className="text-xs text-muted-foreground">
                {new Date(i.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                {i.file && ` · ${i.file}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
