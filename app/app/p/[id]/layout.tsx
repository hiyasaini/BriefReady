import { ProjectGate } from "@/components/app/project-gate";

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  return <ProjectGate>{children}</ProjectGate>;
}
