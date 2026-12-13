"use client";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FieldError, Input, Label } from "@/components/ui/field";
import { renameProject } from "@/lib/store";

export function RenameProjectButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(name);
  const empty = !value.trim();
  return (
    <>
      <Button variant="ghost" onClick={() => { setValue(name); setOpen(true); }}><Pencil /> Rename</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Rename project" className="max-w-md">
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (empty) return;
              renameProject(id, value);
              toast.success("Project renamed");
              setOpen(false);
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="rename-input">Project name</Label>
              <Input id="rename-input" value={value} onChange={(e) => setValue(e.target.value)} maxLength={80} autoFocus aria-invalid={empty} />
              <FieldError>{empty ? "The name can't be empty." : null}</FieldError>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={empty || value.trim() === name}>Save name</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
