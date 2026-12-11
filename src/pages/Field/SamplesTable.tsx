import { Info } from 'lucide-react';
import { SampleActions } from 'components/samples';
import { Value } from 'components/values';
import { Card } from 'components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from 'components/ui/tooltip';
import { LB_PER_ACRE_PER_PPM } from 'modules/targets';
import type { Sample } from 'types';

interface Props {
  samples: Sample[];
  season: string | null;
  /** Names the lab used for this field that differ from ours. */
  labNames: string[];
}

export function SamplesTable({ samples, season, labNames }: Props) {
  return (
    <Card className="min-w-0 flex-[999_1_560px] overflow-hidden">
      <div className="flex flex-col gap-0.5 p-4">
        <h2 className="text-[15px] font-semibold">Samples · {season ?? '—'}</h2>
        <span className="text-[13px] text-muted-foreground">
          P and K in ppm. Use the ••• menu to edit, move or delete a sample.
        </span>
      </div>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Sample</TableHead>
            <TableHead>Lab no.</TableHead>
            <TableHead className="text-right">pH</TableHead>
            <TableHead className="text-right">P</TableHead>
            <TableHead className="text-right">K</TableHead>
            <TableHead className="text-right">CEC</TableHead>
            <TableHead>Placed by</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {samples.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                No samples on this field for {season ?? 'this season'}.
              </TableCell>
            </TableRow>
          )}
          {samples.map((s) => (
            <TableRow key={s.id}>
              <TableCell className="font-semibold">{s.sampleId || '—'}</TableCell>
              <TableCell className="text-muted-foreground">{s.labNo}</TableCell>
              <TableCell className="text-right">
                <Value m={s.results.pH} nutrient="pH" />
              </TableCell>
              <TableCell className="text-right" title={lbA(s, 'pPpm')}>
                <ResultOrMissing s={s} nutrient="P" />
              </TableCell>
              <TableCell className="text-right" title={lbA(s, 'kPpm')}>
                <ResultOrMissing s={s} nutrient="K" />
              </TableCell>
              <TableCell className="text-right">
                <Value m={s.results.cec} />
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-1.5 text-xs text-zinc-600">
                  {s.assignment === 'manual' ? 'Placed by hand' : 'GPS inside field'}
                  {s.notes.length > 0 && (
                    <Tooltip>
                      <TooltipTrigger aria-label="Notes">
                        <Info className="size-4 text-amber-600" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        {s.notes.map((n) => (
                          <p key={n}>{n}</p>
                        ))}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </span>
              </TableCell>
              <TableCell className="text-right">
                <SampleActions sample={s} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="border-t px-4 py-3 text-xs text-muted-foreground">
        {labNames.length > 0 &&
          `The lab wrote this field as ${labNames.map((l) => `“${l}”`).join(' and ')}. Samples were matched by GPS, not by name. `}
        P and K converted from the lab's lb/A at {LB_PER_ACRE_PER_PPM} lb/A = 1 ppm; hover a value to see the original.
      </p>
    </Card>
  );
}

function ResultOrMissing({ s, nutrient }: { s: Sample; nutrient: 'P' | 'K' }) {
  const m = nutrient === 'P' ? s.results.pPpm : s.results.kPpm;
  if (m) return <Value m={m} nutrient={nutrient} />;
  return (
    <span title="Not reported by the lab" className="rounded bg-zinc-100 px-1.5 py-px text-xs text-muted-foreground">
      missing
    </span>
  );
}

function lbA(s: Sample, key: 'pPpm' | 'kPpm') {
  const raw = s.raw[key === 'pPpm' ? 'P (lb/A)' : 'K (lb/A)'];
  const ppm = s.results[key]?.value;
  return raw ? `${raw} lb/A as reported` : ppm == null ? undefined : `${ppm * LB_PER_ACRE_PER_PPM} lb/A`;
}
