import { Link } from 'react-router-dom'
import { BoundaryUpload } from '@/components/boundary-upload'
import { PageHeader } from '@/components/layout'
import { NeedBadge, Value } from '@/components/values'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { severityOf } from '@/lib/domain/summary'
import { NUTRIENTS } from '@/lib/domain/targets'
import { round } from '@/lib/domain/units'
import { useFieldSummaries, useSeason } from '@/lib/season'

const DOT = { urgent: 'bg-red-500', below: 'bg-amber-500', ok: 'bg-green-500', unsampled: 'bg-zinc-300' }

export function FieldsPage() {
  const summaries = useFieldSummaries()
  const { season } = useSeason()
  const growers = [...new Set(summaries.map((s) => s.field.grower))].sort()
  const acres = round(
    summaries.reduce((sum, s) => sum + s.field.acres, 0),
    1,
  )

  return (
    <>
      <PageHeader
        eyebrow={`${season ?? 'No samples yet'} · ${growers.length} growers · ${acres} ac`}
        title="Fields"
        description="Every field from the boundary file, grouped by grower. Averages are for the season picked in the sidebar."
      >
        <Button variant="outline" asChild>
          <Link to="/map">Open map</Link>
        </Button>
        <BoundaryUpload />
      </PageHeader>

      {growers.map((grower) => {
        const rows = summaries
          .filter((s) => s.field.grower === grower)
          .sort((a, b) => a.field.name.localeCompare(b.field.name))
        return (
          <Card key={grower} className="overflow-hidden">
            <div className="flex items-baseline justify-between px-4 py-3.5">
              <h2 className="text-[15px] font-semibold">{grower}</h2>
              <span className="text-xs text-muted-foreground">
                {rows.length} field{rows.length > 1 ? 's' : ''} ·{' '}
                {round(
                  rows.reduce((sum, s) => sum + s.field.acres, 0),
                  1,
                )}{' '}
                ac
              </span>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[30%]">Field</TableHead>
                  <TableHead className="text-right">Acres</TableHead>
                  <TableHead className="text-right">Samples</TableHead>
                  <TableHead className="text-right">pH</TableHead>
                  <TableHead className="text-right">P ppm</TableHead>
                  <TableHead className="text-right">K ppm</TableHead>
                  <TableHead className="w-[22%]">Needs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((s) => (
                  <TableRow key={s.field.id}>
                    <TableCell>
                      <Link
                        to={`/fields/${s.field.id}`}
                        className="flex items-center gap-2.5 font-semibold hover:text-brand"
                      >
                        <span className={`size-2.5 rounded-[3px] ${DOT[severityOf(s)]}`} aria-hidden />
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
                      <div className="flex flex-wrap gap-1.5">
                        {s.needs.map((n) => (
                          <NeedBadge key={n} nutrient={n} />
                        ))}
                        {s.samples.length > 0 && s.needs.length === 0 && (
                          <span className="text-xs text-muted-foreground">On target</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )
      })}
    </>
  )
}
