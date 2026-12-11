import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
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
  AlertDialogTrigger,
} from 'components/ui/alert-dialog';
import { Button } from 'components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'components/ui/card';
import { createBackup, readBackup, STORAGE_LIMIT_BYTES, storageBytes } from 'modules/backup';
import type { AppData } from 'types';
import { downloadFile } from 'modules/export';
import { useData, useDispatch } from 'store/app.store';

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(bytes < 100 * 1024 ? 2 : 1)} MB`;

export function DataCard({ onReset }: { onReset: () => void }) {
  const data = useData();
  const dispatch = useDispatch();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: AppData; exportedAt: string | null } | null>(null);
  const used = storageBytes(data);

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    const result = readBackup(await file.text());
    if (!result.ok) toast.error("Couldn't restore that file", { description: result.error });
    else setPending(result);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Your data</CardTitle>
        <CardDescription>
          Everything is saved in this browser only ({mb(used)} of about {mb(STORAGE_LIMIT_BYTES)} used). Download a
          backup now and then, and to move the data to another computer.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() =>
            downloadFile(
              `harrow-soil-tests-backup-${new Date().toLocaleDateString('en-CA')}.json`,
              createBackup(data),
              'application/json',
            )
          }
        >
          <Download /> Download backup
        </Button>
        <Button variant="outline" onClick={() => input.current?.click()}>
          <Upload /> Restore from backup
        </Button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            pickFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" className="ml-auto text-muted-foreground">
              Reset all data…
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Reset all data?</AlertDialogTitle>
              <AlertDialogDescription>
                Removes every imported sample, review item and edit from this browser. Field boundaries go back to the
                original file. Download a backup first if you might need it.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  dispatch({ type: 'reset' });
                  onReset();
                }}
              >
                Reset
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Replace your data with this backup?</AlertDialogTitle>
              <AlertDialogDescription>
                The backup{pending?.exportedAt && ` from ${new Date(pending.exportedAt).toLocaleString()}`} has{' '}
                {pending?.data.samples.length} samples on {pending?.data.fields.length} fields. It replaces the{' '}
                {data.samples.length} samples in this browser now.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (!pending) return;
                  dispatch({ type: 'restoreBackup', data: pending.data });
                  onReset();
                  toast.success('Backup restored');
                }}
              >
                Restore
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
