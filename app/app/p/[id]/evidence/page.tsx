import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/states";
import { EvidenceLens } from "./evidence-lens";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EvidenceLens />
    </Suspense>
  );
}
