import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/states";
import { DecisionRoom } from "./decision-room";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DecisionRoom />
    </Suspense>
  );
}
