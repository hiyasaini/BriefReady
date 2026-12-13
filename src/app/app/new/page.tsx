import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/states";
import { AnalyzerScreen } from "./analyzer";

export const metadata = { title: "New analysis" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AnalyzerScreen />
    </Suspense>
  );
}
