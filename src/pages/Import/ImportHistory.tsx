import { Card } from 'components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'components/ui/table';
import type { ImportRecord } from 'types';

export function ImportHistory({ imports }: { imports: ImportRecord[] }) {
  if (imports.length === 0) return null;
  return (
    <Card className="overflow-hidden">
      <h2 className="px-4 py-3.5 text-[15px] font-semibold">Earlier imports</h2>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>File</TableHead>
            <TableHead>When</TableHead>
            <TableHead className="text-right">Rows</TableHead>
            <TableHead className="text-right">On fields</TableHead>
            <TableHead className="text-right">To review</TableHead>
            <TableHead className="text-right">Already in</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {imports.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="font-medium">{r.fileName}</TableCell>
              <TableCell>{new Date(r.importedAt).toLocaleString()}</TableCell>
              <TableCell className="text-right tabular-nums">{r.totalRows}</TableCell>
              <TableCell className="text-right tabular-nums">{r.assigned}</TableCell>
              <TableCell className="text-right tabular-nums">{r.toReview + r.supersededLabNos.length}</TableCell>
              <TableCell className="text-right tabular-nums">{r.skipped}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
