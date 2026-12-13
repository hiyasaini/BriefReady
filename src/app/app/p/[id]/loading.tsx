import { PageSkeleton } from "@/components/ui/states";

/** Shown instantly while a workspace page loads. */
export default function Loading() {
  return (
    <div className="container-app py-6 md:py-8">
      <PageSkeleton />
    </div>
  );
}
