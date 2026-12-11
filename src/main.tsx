import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Layout } from '@/components/layout'
import { SeasonProvider } from '@/lib/season'
import { StoreProvider } from '@/lib/store'
import { AttentionPage } from '@/pages/attention'
import { FieldPage } from '@/pages/field'
import { FieldsPage } from '@/pages/fields'
import { ImportPage } from '@/pages/import'
import { ReviewPage } from '@/pages/review'
import './index.css'

// Hash routing so the built app works from any static host or straight off disk.
const router = createHashRouter([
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
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <SeasonProvider>
        <TooltipProvider delayDuration={200}>
          <RouterProvider router={router} />
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </SeasonProvider>
    </StoreProvider>
  </StrictMode>,
)
