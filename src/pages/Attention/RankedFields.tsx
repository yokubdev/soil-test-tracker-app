import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { NeedBadge, Value } from 'components/values';
import { Card } from 'components/ui/card';
import { Input } from 'components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'components/ui/table';
import { Tabs, TabsList, TabsTrigger } from 'components/ui/tabs';
import { priorityOf, type FieldSummary } from 'modules/summary';
import { needLabel, NUTRIENTS } from 'modules/targets';
import type { Nutrient } from 'types';

interface Props {
  /** Sampled fields that need something, already in priority order for the filter. */
  ranked: FieldSummary[];
  sampled: FieldSummary[];
  unsampled: number;
  filter: Nutrient | 'all';
  onFilterChange: (filter: Nutrient | 'all') => void;
}

export function RankedFields({ ranked, sampled, unsampled, filter, onFilterChange }: Props) {
  const [query, setQuery] = useState('');
  const only = filter === 'all' ? undefined : filter;
  const q = query.trim().toLowerCase();
  const shown = q ? ranked.filter((s) => `${s.field.name} ${s.field.grower}`.toLowerCase().includes(q)) : ranked;
  const topScore = Math.max(...ranked.map((s) => priorityOf(s, only)), 0.01);
  const onTarget = sampled.filter((s) => s.needs.length === 0);
  const needing = sampled.length - onTarget.length;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <Tabs value={filter} onValueChange={(v) => onFilterChange(v as Props['filter'])}>
          <TabsList aria-label="Filter by need">
            <TabsTrigger value="all">All needs · {needing}</TabsTrigger>
            {NUTRIENTS.map((n) => (
              <TabsTrigger key={n} value={n}>
                {needLabel(n)} · {sampled.filter((s) => s.needs.includes(n)).length}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:w-60">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fields or growers"
            aria-label="Search fields or growers"
            className="pl-9"
          />
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-12">#</TableHead>
            <TableHead>Field</TableHead>
            <TableHead className="text-right">Acres</TableHead>
            <TableHead className="text-right">pH</TableHead>
            <TableHead className="text-right">P ppm</TableHead>
            <TableHead className="text-right">K ppm</TableHead>
            <TableHead>Needs</TableHead>
            <TableHead className="w-40">Priority</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                {q
                  ? `No field matches “${query}”.`
                  : `Nothing below target${only ? ` for ${needLabel(only).toLowerCase()}` : ''}.`}
              </TableCell>
            </TableRow>
          )}
          {shown.map((s) => (
            <RankedRow
              key={s.field.id}
              summary={s}
              rank={ranked.indexOf(s) + 1}
              score={priorityOf(s, only)}
              topScore={topScore}
            />
          ))}
        </TableBody>
      </Table>
      {(onTarget.length > 0 || unsampled > 0) && (
        <p className="border-t px-4 py-3 text-xs text-muted-foreground">
          {onTarget.length > 0 &&
            `On target: ${onTarget.map((s) => `${s.field.name} (${s.field.grower}, ${s.field.acres} ac)`).join(', ')}. `}
          {unsampled > 0 &&
            `${unsampled} field${unsampled > 1 ? 's have' : ' has'} no samples this season and ${unsampled > 1 ? 'are' : 'is'} not listed. `}
          Red values are below target; P and K converted from the lab's lb/A.
        </p>
      )}
    </Card>
  );
}

function RankedRow({
  summary: s,
  rank,
  score,
  topScore,
}: {
  summary: FieldSummary;
  rank: number;
  score: number;
  topScore: number;
}) {
  return (
    <TableRow>
      <TableCell className="text-muted-foreground">{rank}</TableCell>
      <TableCell>
        <Link to={`/fields/${s.field.id}`} className="flex flex-col hover:text-brand">
          <span className="font-semibold">{s.field.name}</span>
          <span className="text-xs text-muted-foreground">{s.field.grower}</span>
        </Link>
      </TableCell>
      <TableCell className="text-right tabular-nums">{s.field.acres}</TableCell>
      {NUTRIENTS.map((n) => (
        <TableCell key={n} className="text-right">
          <Value m={s.nutrients[n].average} nutrient={n} />
        </TableCell>
      ))}
      <TableCell>
        <div className="flex flex-wrap gap-1.5">
          {s.needs.map((n) => (
            <NeedBadge key={n} nutrient={n} />
          ))}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 rounded-full bg-zinc-100">
            <div
              className="h-1.5 rounded-full bg-zinc-900"
              style={{ width: `${Math.max(6, (score / topScore) * 100)}%` }}
            />
          </div>
          <span className="w-8 text-xs tabular-nums text-zinc-600">{score.toFixed(2)}</span>
        </div>
      </TableCell>
    </TableRow>
  );
}
