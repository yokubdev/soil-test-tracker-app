import { type ComponentProps, lazy, Suspense } from 'react';

// Leaflet is most of the bundle, so load it only when a page shows a map.
const Map = lazy(() => import('./FieldMap').then((m) => ({ default: m.FieldMap })));

export function FieldMap(props: ComponentProps<typeof Map>) {
  return (
    <Suspense fallback={<div className={`${props.className ?? ''} animate-pulse bg-muted`} />}>
      <Map {...props} />
    </Suspense>
  );
}
