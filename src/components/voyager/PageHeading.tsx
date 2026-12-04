import type { ReactNode } from "react";

export function PageHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-1 md:mb-6">
      <h1 className="min-w-0 font-display text-3xl md:text-4xl">{title}</h1>
      <div className="col-start-2 row-span-2 row-start-1 shrink-0 self-end">{action}</div>
      <p className="col-span-2 min-w-0 break-words text-sm text-muted-foreground md:col-span-1">
        {subtitle}
      </p>
    </div>
  );
}
