import type { RouteObject } from 'react-router-dom';
import { MainLayout } from 'layouts';

// Each screen is its own chunk, so the first load only pulls in the page being opened.
export const routes: RouteObject[] = [
  {
    element: <MainLayout />,
    children: [
      { path: '/', lazy: async () => ({ Component: (await import('pages/Attention')).AttentionPage }) },
      { path: '/fields', lazy: async () => ({ Component: (await import('pages/Fields')).FieldsPage }) },
      { path: '/fields/:id', lazy: async () => ({ Component: (await import('pages/Field')).FieldPage }) },
      { path: '/map', lazy: async () => ({ Component: (await import('pages/Map')).MapPage }) },
      { path: '/review', lazy: async () => ({ Component: (await import('pages/Review')).ReviewPage }) },
      { path: '/import', lazy: async () => ({ Component: (await import('pages/Import')).ImportPage }) },
    ],
  },
];
