import { Card } from 'components/ui/card';

export function RankingNote() {
  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <h2 className="text-[15px] font-semibold">How the order is decided</h2>
      <p className="text-[13px] leading-relaxed text-zinc-600">
        Each field is judged on the <strong>average</strong> of its samples this season. Shortfalls are measured against
        the size of each target range (pH 0.8, P 20 ppm, K 50 ppm) and added up, so a field far below target, or short
        on several things, comes first. Ties go to the bigger field.
      </p>
      <p className="text-[13px] leading-relaxed text-zinc-600">
        The lab reports P and K in lb/A; we convert at 2 lb/A = 1 ppm. “&lt;10” counts as 10 lb/A (5 ppm), so the real
        number may be lower still.
      </p>
      <p className="text-xs text-muted-foreground">Targets: pH 6.2–7.0 · P 30–50 ppm · K 120–170 ppm</p>
    </Card>
  );
}
