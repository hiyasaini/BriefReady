import { cn } from "@/lib/cn";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
  icon: Icon,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className={cn("flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="flex min-w-0 gap-4">
        {Icon ? (
          <span className="hidden size-12 shrink-0 place-items-center rounded-xl bg-charcoal text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] sm:grid">
            <Icon className="size-5" />
          </span>
        ) : null}
        <div className="min-w-0">
          {eyebrow ? <div className="t-eyebrow mb-2 text-muted">{eyebrow}</div> : null}
          <h1 className="t-h1 text-ink">{title}</h1>
          {description ? <p className="mt-2 max-w-3xl text-[14.5px] leading-relaxed text-muted">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Page container. Uses the full workspace width up to --container-app. */
export function PageBody({ children, className, narrow = false }: { children: React.ReactNode; className?: string; narrow?: boolean; wide?: boolean }) {
  return <div className={cn("container-app py-6 md:py-8", narrow && "max-w-5xl", className)}>{children}</div>;
}
