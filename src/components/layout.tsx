import { NavLink, Outlet } from 'react-router-dom'
import { CheckSquare, Download, MapPin, Map as MapIcon, Sprout, TriangleAlert } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { needsAttention } from '@/lib/domain/summary'
import { round } from '@/lib/domain/units'
import { useFieldSummaries, useSeason } from '@/lib/season'
import { useData } from '@/lib/store'
import { cn } from '@/lib/utils'

export function Layout() {
  const data = useData()
  const summaries = useFieldSummaries()
  const { season, setSeason, all } = useSeason()
  const openReview = data.review.filter((r) => r.status === 'open').length
  const flagged = needsAttention(summaries.filter((s) => s.samples.length > 0)).length
  const acres = round(
    data.fields.reduce((sum, f) => sum + f.acres, 0),
    0,
  )
  const seasonSamples = summaries.reduce((n, s) => n + s.samples.length, 0)

  const links = [
    { to: '/', label: 'Needs attention', icon: TriangleAlert, end: true, hint: flagged || undefined },
    { to: '/fields', label: 'Fields', icon: MapIcon, hint: data.fields.length || undefined },
    { to: '/map', label: 'Map', icon: MapPin, hint: acres ? `${acres} ac` : undefined },
    { to: '/review', label: 'To review', icon: CheckSquare, badge: openReview },
    { to: '/import', label: 'Import lab file', icon: Download },
  ]

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-6 border-b bg-card px-3.5 py-5 md:sticky md:top-0 md:h-screen md:w-60 md:border-b-0 md:border-r">
        <div className="flex items-center gap-2.5 px-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-brand text-white">
            <Sprout className="size-[18px]" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold">Harrow Agronomy</span>
            <span className="text-xs text-muted-foreground">Soil tests</span>
          </div>
        </div>

        <nav aria-label="Main" className="flex flex-row flex-wrap gap-0.5 md:flex-col">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-zinc-700 hover:bg-secondary',
                  isActive && 'bg-secondary font-medium text-foreground',
                )
              }
            >
              <l.icon className="size-4" />
              {l.label}
              {l.hint != null && (
                <span className="ml-auto pl-2 text-xs font-normal text-muted-foreground">{l.hint}</span>
              )}
              {!!l.badge && (
                <span className="ml-auto rounded-full bg-orange-700 px-[7px] py-px text-[11px] font-semibold text-white">
                  {l.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {all.length > 0 && (
          <div className="flex flex-col gap-2 rounded-lg border p-3 md:mt-auto">
            <span className="text-xs text-muted-foreground" id="season-label">
              Showing season
            </span>
            <Select value={season ?? undefined} onValueChange={setSeason}>
              <SelectTrigger className="h-9 bg-card" aria-labelledby="season-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {all.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">
              {seasonSamples} samples · {data.fields.length} fields · {acres} ac
            </span>
          </div>
        )}
      </aside>
      <main className="min-w-0 flex-1 px-5 py-6 md:px-8 md:py-7">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-[280px] flex-1 flex-col gap-1">
        {eyebrow && <span className="text-[13px] text-muted-foreground">{eyebrow}</span>}
        <h1 className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
        {description && <p className="text-sm text-zinc-600">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}
