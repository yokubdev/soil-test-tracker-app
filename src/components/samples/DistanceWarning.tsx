import { TriangleAlert } from 'lucide-react';
import type { Sample } from 'types';
import { gpsDistanceNote } from 'store/app.reducer';
import { useData } from 'store/app.store';

/** Shown before a sample is placed on a field its GPS point isn't in. */
export function DistanceWarning({
  fieldId,
  point,
}: {
  fieldId: string | undefined;
  point: Pick<Sample, 'lat' | 'lng'>;
}) {
  const data = useData();
  const field = data.fields.find((f) => f.id === fieldId);
  const note = field && gpsDistanceNote(field, point);
  if (!note) return null;
  return (
    <p className="flex items-center gap-1.5 text-sm text-amber-700">
      <TriangleAlert className="size-4 shrink-0" /> {note}
    </p>
  );
}
