"use client";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Copy, Download, FolderOpen, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/dialog";
import { FieldError, Input, Label } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import type { Project } from "@/lib/schemas";
import { deleteProject, duplicateProject, exportProjectJson, renameProject } from "@/lib/store";

const item = "flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] outline-none data-[highlighted]:bg-black/[0.05]";

/** Working project actions: open, rename, duplicate, export, delete (with confirmation). */
export function ProjectMenu({ project, className }: { project: Project; className?: string }) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(project.name);

  function exportJson() {
    const blob = new Blob([exportProjectJson(project)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project"}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("Project exported as JSON");
  }

  return (
    <>
      <Menu.Root>
        <Menu.Trigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${project.name}`} className={cn("relative z-10", className)}>
            <MoreHorizontal />
          </Button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content align="end" sideOffset={4} className="z-50 min-w-44 rounded-lg border border-line bg-white p-1 shadow-pop">
            <Menu.Item className={item} onSelect={() => router.push(`/app/p/${project.id}`)}><FolderOpen className="size-4 text-muted" /> Open</Menu.Item>
            <Menu.Item className={item} onSelect={() => { setName(project.name); setRenaming(true); }}><Pencil className="size-4 text-muted" /> Rename</Menu.Item>
            <Menu.Item className={item} onSelect={() => { const c = duplicateProject(project.id); if (c) toast.success(`Duplicated as “${c.name}”`); }}><Copy className="size-4 text-muted" /> Duplicate</Menu.Item>
            <Menu.Item className={item} onSelect={exportJson}><Download className="size-4 text-muted" /> Export JSON</Menu.Item>
            <Menu.Separator className="my-1 h-px bg-line" />
            <Menu.Item className={cn(item, "text-missing-ink")} onSelect={() => setDeleting(true)}><Trash2 className="size-4" /> Delete</Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>

      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent title="Rename project" className="max-w-md">
          <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; renameProject(project.id, name); toast.success("Project renamed"); setRenaming(false); }}>
            <div className="space-y-1.5">
              <Label htmlFor={`rename-${project.id}`}>Project name</Label>
              <Input id={`rename-${project.id}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
              <FieldError>{name.trim() ? null : "The name can't be empty."}</FieldError>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setRenaming(false)}>Cancel</Button>
              <Button type="submit" disabled={!name.trim() || name.trim() === project.name}>Save name</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete “${project.name}”?`}
        description="The project, its analysis, questions, answers and brief are removed from this browser. This can't be undone. Export it first if you want a copy."
        confirmLabel="Delete project"
        onConfirm={() => { deleteProject(project.id); toast.success("Project deleted"); }}
      />
    </>
  );
}
