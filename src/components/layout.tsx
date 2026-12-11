import { NavLink, Outlet } from 'react-router-dom'
import { Sprout } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useSeason } from '@/lib/season'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export function Layout() {
  const { data } = useStore()
  const { season, setSeason, all } = useSeason()
  const openReview = data.review.filter((r) => r.status === 'open').length

  const links = [
    { to: '/', label: 'Needs attention', end: true },
    { to: '/fields', label: 'Fields' },
    { to: '/review', label: 'To review', count: openReview },
    { to: '/import', label: 'Import' },
  ]

  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-3">
          <div className="flex items-center gap-2 font-semibold">
            <Sprout className="size-5 text-primary" />
            Harrow Soil Tests
          </div>
          <nav className="flex flex-1 gap-1 text-sm">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground',
                    isActive && 'bg-secondary font-medium text-foreground',
                  )
                }
              >
                {l.label}
                {!!l.count && (
                  <span className="ml-1.5 rounded-full bg-destructive px-1.5 py-0.5 text-[11px] font-semibold text-destructive-foreground">
                    {l.count}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
          {all.length > 0 && (
            <Select value={season ?? undefined} onValueChange={setSeason}>
              <SelectTrigger className="h-8 w-36 text-sm" aria-label="Season">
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
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  )
}

export function PageHeader({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  )
}
