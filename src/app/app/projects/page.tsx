import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/states";
import { ProjectsScreen } from "./projects";

export const metadata = { title: "Projects" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProjectsScreen />
    </Suspense>
  );
}
