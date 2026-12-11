import type { ReactNode } from 'react';

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-[280px] flex-1 flex-col gap-1">
        {eyebrow && <span className="text-[13px] text-muted-foreground">{eyebrow}</span>}
        <h1 className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
        {description && <p className="text-sm text-zinc-600">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
