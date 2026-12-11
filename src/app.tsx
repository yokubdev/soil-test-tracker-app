import type { ReactNode } from 'react'
import type { RouteObject } from 'react-router-dom'
import { Layout } from '@/components/layout'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { SeasonProvider } from '@/lib/season'
import { StoreProvider } from '@/lib/store'
import { AttentionPage } from '@/pages/attention'
import { FieldPage } from '@/pages/field'
import { FieldsPage } from '@/pages/fields'
import { ImportPage } from '@/pages/import'
import { ReviewPage } from '@/pages/review'

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <AttentionPage /> },
      { path: '/fields', element: <FieldsPage /> },
      { path: '/fields/:id', element: <FieldPage /> },
      { path: '/review', element: <ReviewPage /> },
      { path: '/import', element: <ImportPage /> },
    ],
  },
]

export function Providers({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <SeasonProvider>
        <TooltipProvider delayDuration={200}>
          {children}
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </SeasonProvider>
    </StoreProvider>
  )
}
