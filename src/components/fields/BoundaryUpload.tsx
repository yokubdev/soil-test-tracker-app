import { useRef, useState } from 'react';
import { Map as MapIcon } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from 'components/ui/alert-dialog';
import { Button } from 'components/ui/button';
import { applyBoundaries, type BoundaryChange, readBoundaries } from 'modules/fields';
import type { Field } from 'types';
import { useData, useDispatch } from 'store/app.store';

const names = (fields: Field[]) => fields.map((f) => f.name).join(', ');

export function BoundaryUpload() {
  const data = useData();
  const dispatch = useDispatch();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ fields: Field[]; change: BoundaryChange } | null>(null);

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    const parsed = readBoundaries(await file.text());
    if (!parsed.ok) {
      toast.error("Couldn't read those boundaries", { description: parsed.error });
      return;
    }
    // Preview only: ids here are throwaway, the store makes its own when applying.
    setPreview({ fields: parsed.fields, change: applyBoundaries(data, parsed.fields, () => '') });
  };

  const change = preview?.change;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
        <MapIcon /> Update boundaries
      </Button>
      <input
        ref={input}
        type="file"
        accept=".geojson,.json,application/geo+json,application/json"
        className="hidden"
        onChange={(e) => {
          pickFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <AlertDialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Use these field boundaries?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>
                  {preview?.fields.length} fields in the file. Samples placed by GPS are placed again; samples you
                  placed by hand stay where they are.
                </p>
                {change && (
                  <ul className="list-disc space-y-1 pl-5">
                    {change.added.length > 0 && <li>New: {names(change.added)}</li>}
                    {change.updated.length > 0 && <li>Redrawn: {names(change.updated)}</li>}
                    {change.removed.length > 0 && <li>No longer in the file: {names(change.removed)}</li>}
                    <li>
                      {change.moved.length} sample{change.moved.length === 1 ? '' : 's'} move to a different field
                    </li>
                    <li>
                      {change.toReview.length} sample{change.toReview.length === 1 ? '' : 's'} go to the review list
                    </li>
                  </ul>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!preview) return;
                dispatch({ type: 'replaceBoundaries', fields: preview.fields });
                toast.success('Field boundaries updated');
              }}
            >
              Update boundaries
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
