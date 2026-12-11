import type { ReactNode } from 'react'
import type { RouteObject } from 'react-router-dom'
import { Layout } from '@/components/layout'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'

// Each screen is its own chunk, so the first load only pulls in the page being opened.
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', lazy: async () => ({ Component: (await import('@/pages/attention')).AttentionPage }) },
      { path: '/fields', lazy: async () => ({ Component: (await import('@/pages/fields')).FieldsPage }) },
      { path: '/fields/:id', lazy: async () => ({ Component: (await import('@/pages/field')).FieldPage }) },
      { path: '/map', lazy: async () => ({ Component: (await import('@/pages/map')).MapPage }) },
      { path: '/review', lazy: async () => ({ Component: (await import('@/pages/review')).ReviewPage }) },
      { path: '/import', lazy: async () => ({ Component: (await import('@/pages/import')).ImportPage }) },
    ],
  },
]

export function Providers({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={200}>
      {children}
      <Toaster position="bottom-right" />
    </TooltipProvider>
  )
}
