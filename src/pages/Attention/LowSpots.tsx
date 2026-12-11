import { Link } from 'react-router-dom';
import { NeedBadge, Value } from 'components/values';
import { Card, CardDescription, CardHeader, CardTitle } from 'components/ui/card';
import { Table, TableBody, TableCell, TableRow } from 'components/ui/table';
import type { FieldSummary } from 'modules/summary';
import type { Nutrient } from 'types';

interface Props {
  sampled: FieldSummary[];
  filter: Nutrient | 'all';
}

/** Fields that are fine on average but have individual low samples. */
export function LowSpots({ sampled, filter }: Props) {
  const spots = sampled
    .flatMap((s) => s.lowSpots.map((n) => ({ summary: s, nutrient: n })))
    .filter(({ nutrient }) => filter === 'all' || nutrient === filter);
  if (spots.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4">
        <CardTitle className="text-[15px]">On target on average, but with low spots</CardTitle>
        <CardDescription>
          These fields don't need a whole-field application, but some samples came back low. Worth a look before
          spreading, especially with variable-rate equipment.
        </CardDescription>
      </CardHeader>
      <Table>
        <TableBody>
          {spots.map(({ summary: s, nutrient: n }) => (
            <TableRow key={`${s.field.id}-${n}`}>
              <TableCell>
                <Link to={`/fields/${s.field.id}`} className="flex flex-col hover:text-brand">
                  <span className="font-semibold">{s.field.name}</span>
                  <span className="text-xs text-muted-foreground">{s.field.grower}</span>
                </Link>
              </TableCell>
              <TableCell>
                <NeedBadge nutrient={n} />
              </TableCell>
              <TableCell className="text-sm">
                {s.nutrients[n].samplesBelow} of {s.nutrients[n].samplesWithValue} samples below target, lowest{' '}
                <Value m={s.nutrients[n].min} nutrient={n} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
