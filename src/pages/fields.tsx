import { Link } from 'react-router-dom'
import { FieldMap } from '@/components/lazy-map'
import { PageHeader } from '@/components/layout'
import { NeedBadge, Value } from '@/components/values'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { NUTRIENTS } from '@/lib/domain/targets'
import { useFieldSummaries } from '@/lib/season'
import { useStore } from '@/lib/store'

export function FieldsPage() {
  const { data } = useStore()
  const summaries = useFieldSummaries()
  const flagged = new Set(summaries.filter((s) => s.needs.length).map((s) => s.field.id))
  const byGrower = [...summaries].sort(
    (a, b) => a.field.grower.localeCompare(b.field.grower) || a.field.name.localeCompare(b.field.name),
  )

  return (
    <>
      <PageHeader title="Fields" />
      <Card className="mb-6 overflow-hidden">
        <FieldMap
          fields={data.fields}
          samples={summaries.flatMap((s) => s.samples)}
          flagged={flagged}
          className="h-[380px]"
        />
      </Card>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Grower</TableHead>
              <TableHead>Field</TableHead>
              <TableHead className="text-right">Acres</TableHead>
              <TableHead className="text-right">Samples</TableHead>
              <TableHead className="text-right">pH</TableHead>
              <TableHead className="text-right">P ppm</TableHead>
              <TableHead className="text-right">K ppm</TableHead>
              <TableHead>Needs</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {byGrower.map((s) => (
              <TableRow key={s.field.id}>
                <TableCell>{s.field.grower}</TableCell>
                <TableCell className="font-medium">
                  <Link to={`/fields/${s.field.id}`} className="hover:underline">
                    {s.field.name}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">{s.field.acres}</TableCell>
                <TableCell className="text-right tabular-nums">{s.samples.length || '—'}</TableCell>
                {NUTRIENTS.map((n) => (
                  <TableCell key={n} className="text-right">
                    <Value m={s.nutrients[n].average} nutrient={n} />
                  </TableCell>
                ))}
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {s.needs.map((n) => (
                      <NeedBadge key={n} nutrient={n} />
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  )
}
