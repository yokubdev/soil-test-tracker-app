import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { FieldMap } from 'components/map';
import { Card } from 'components/ui/card';
import { totalAcres } from 'modules/fields';
import type { FieldSummary } from 'modules/summary';
import { round } from 'modules/targets';
import type { Field } from 'types';

export function FieldMapCard({ fields, summaries }: { fields: Field[]; summaries: FieldSummary[] }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3.5">
        <h2 className="text-[15px] font-semibold">Field map · {round(totalAcres(fields), 0)} ac</h2>
        <Link to="/map" className="flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
          Open full map <ArrowRight className="size-3.5" />
        </Link>
      </div>
      <FieldMap fields={fields} summaries={summaries} legend={false} className="h-[340px]" />
      <div className="flex flex-wrap gap-3.5 px-4 py-3 text-xs text-zinc-600">
        <Swatch color="bg-red-500">Far below</Swatch>
        <Swatch color="bg-amber-500">Below target</Swatch>
        <Swatch color="bg-green-500">On target</Swatch>
      </div>
    </Card>
  );
}

function Swatch({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2.5 rounded-[3px] ${color}`} />
      {children}
    </span>
  );
}
