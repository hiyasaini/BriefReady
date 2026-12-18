import { AlertOctagon, RotateCcw } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { Skeleton } from "./card";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  as = "h3",
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  /** use "h1" when the empty state is the whole page */
  as?: "h1" | "h3";
}) {
  const Heading = as;
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-lg border border-dashed border-line-2 bg-paper/60 px-6 py-12 text-center", className)}>
      <div className="mb-4 grid size-11 place-items-center rounded-lg border border-line bg-white shadow-card">
        <Icon className="size-5 text-ink-2" />
      </div>
      <Heading className="text-[15px] font-semibold">{title}</Heading>
      <p className="mt-1.5 max-w-sm text-[13.5px] leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ title, message, onRetry, children }: { title: string; message: string; onRetry?: () => void; children?: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-lg border border-missing/30 bg-missing-bg/60 p-5">
      <div className="flex gap-3">
        <AlertOctagon aria-hidden className="mt-0.5 size-5 shrink-0 text-missing-ink" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
          <p className="mt-1 text-[13.5px] leading-relaxed text-ink-2">{message}</p>
          {children}
          {onRetry ? (
            <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
              <RotateCcw /> Try again
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-4 p-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-4 pt-4 md:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
