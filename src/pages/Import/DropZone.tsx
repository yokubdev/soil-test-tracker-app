import { useState } from 'react';
import { FileUp } from 'lucide-react';
import { Button } from 'components/ui/button';
import { cn } from 'lib/utils';
import exampleCsv from '../../../sample-data/lab_results_fall_2026.csv?raw';
import demo2024Csv from '../../../sample-data/demo_fall_2024.csv?raw';

interface Props {
  onFile: (text: string, fileName: string) => void;
  /** Opens the file picker, which the page owns so it can reopen it from the preview. */
  onChoose: () => void;
}

export function DropZone({ onFile, onChoose }: Props) {
  const [dragging, setDragging] = useState(false);

  const read = async (file: File | undefined) => {
    if (file) onFile(await file.text(), file.name);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        read(e.dataTransfer.files[0]);
      }}
      className={cn(
        'flex flex-col items-center gap-3 rounded-lg border-2 border-dashed bg-card px-6 py-12 text-center',
        dragging && 'border-brand bg-green-50',
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-full bg-zinc-100">
        <FileUp className="size-6 text-zinc-600" />
      </div>
      <p className="text-sm font-medium">Drop the lab's CSV here</p>
      <p className="max-w-md text-[13px] text-muted-foreground">
        You'll see where every row will go before anything is saved. Title lines above the header, any column order and
        lb/A units are fine.
      </p>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        <Button onClick={onChoose}>Choose file</Button>
        <Button variant="outline" onClick={() => onFile(exampleCsv, 'lab_results_fall_2026.csv')}>
          Use the fall 2026 file
        </Button>
        <Button
          variant="ghost"
          title="Made-up results for the same fields, to try the season picker and trend charts"
          onClick={() => onFile(demo2024Csv, 'demo_fall_2024.csv')}
        >
          Add a demo 2024 season
        </Button>
      </div>
    </div>
  );
}
