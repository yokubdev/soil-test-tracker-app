import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { DataCard } from 'components/data/DataCard';
import { PageHeader } from 'components/layout';
import { Alert, AlertDescription, AlertTitle } from 'components/ui/alert';
import { importLabFile, type ImportSuccess } from 'modules/import';
import { useData, useDispatch } from 'store/app.store';
import { DropZone } from './DropZone';
import { ImportHistory } from './ImportHistory';
import { ImportResult } from './ImportResult';
import { type ImportStep, ImportSteps } from './ImportSteps';

export function ImportPage() {
  const data = useData();
  const dispatch = useDispatch();
  const [preview, setPreview] = useState<ImportSuccess | null>(null);
  const [done, setDone] = useState<ImportSuccess | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const step: ImportStep = preview ? 'check' : done ? 'done' : 'choose';

  // Nothing is saved until the office has seen what will happen to every row.
  const check = (text: string, fileName: string) => {
    const outcome = importLabFile({
      text,
      fileName,
      fields: data.fields,
      existingSamples: data.samples,
      existingReview: data.review,
      deletedLabNos: data.deletedLabNos,
    });
    setDone(null);
    if (!outcome.ok) {
      setError(outcome.error);
      setPreview(null);
      return;
    }
    setError(null);
    setPreview(outcome);
  };

  const confirm = () => {
    if (!preview) return;
    dispatch({ type: 'import', outcome: preview });
    toast.success(`Imported ${preview.record.fileName}`);
    setDone(preview);
    setPreview(null);
  };

  return (
    <>
      <PageHeader
        title="Import lab file"
        description="Drop the CSV exactly as the lab sent it. Every row ends up on a field or on the review list, with a reason."
      />

      <ImportSteps step={step} />

      {step === 'choose' && <DropZone onFile={check} onChoose={() => input.current?.click()} />}
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        aria-label="Lab CSV file"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) check(await file.text(), file.name);
        }}
      />

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Couldn't read that file</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {preview && (
        <ImportResult
          outcome={preview}
          mode="check"
          onCancel={() => setPreview(null)}
          onConfirm={confirm}
          onChooseAgain={() => {
            setPreview(null);
            setTimeout(() => input.current?.click());
          }}
        />
      )}

      {done && <ImportResult outcome={done} mode="done" onCancel={() => setDone(null)} />}

      {step === 'choose' && <ImportHistory imports={data.imports} />}

      {step === 'choose' && <DataCard onReset={() => setDone(null)} />}
    </>
  );
}
