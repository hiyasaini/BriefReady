"use client";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading1, Heading2, Heading3, Highlighter, Italic, List, ListChecks, ListOrdered, Quote, Redo2, Strikethrough, Undo2 } from "lucide-react";
import { useEffect } from "react";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

function ToolButton({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
        className={cn("grid size-8 place-items-center rounded-md text-ink-2 transition-colors hover:bg-black/[0.05] hover:text-ink disabled:opacity-35 [&_svg]:size-4", active && "bg-charcoal text-white hover:bg-charcoal hover:text-white")}
      >
        {children}
      </button>
    </Tip>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      highlight: e.isActive("highlight"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      ul: e.isActive("bulletList"),
      ol: e.isActive("orderedList"),
      task: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();
  const sep = <span aria-hidden className="mx-1 h-5 w-px bg-line" />;
  return (
    <div role="toolbar" aria-label="Formatting" className="no-print flex flex-wrap items-center gap-0.5 border-b border-line bg-paper/80 px-3 py-1.5">
      <ToolButton label="Undo" disabled={!s.canUndo} onClick={() => c().undo().run()}><Undo2 /></ToolButton>
      <ToolButton label="Redo" disabled={!s.canRedo} onClick={() => c().redo().run()}><Redo2 /></ToolButton>
      {sep}
      <ToolButton label="Heading 1" active={s.h1} onClick={() => c().toggleHeading({ level: 1 }).run()}><Heading1 /></ToolButton>
      <ToolButton label="Heading 2" active={s.h2} onClick={() => c().toggleHeading({ level: 2 }).run()}><Heading2 /></ToolButton>
      <ToolButton label="Heading 3" active={s.h3} onClick={() => c().toggleHeading({ level: 3 }).run()}><Heading3 /></ToolButton>
      {sep}
      <ToolButton label="Bold" active={s.bold} onClick={() => c().toggleBold().run()}><Bold /></ToolButton>
      <ToolButton label="Italic" active={s.italic} onClick={() => c().toggleItalic().run()}><Italic /></ToolButton>
      <ToolButton label="Strikethrough" active={s.strike} onClick={() => c().toggleStrike().run()}><Strikethrough /></ToolButton>
      <ToolButton label="Highlight" active={s.highlight} onClick={() => c().toggleHighlight().run()}><Highlighter /></ToolButton>
      {sep}
      <ToolButton label="Bullet list" active={s.ul} onClick={() => c().toggleBulletList().run()}><List /></ToolButton>
      <ToolButton label="Numbered list" active={s.ol} onClick={() => c().toggleOrderedList().run()}><ListOrdered /></ToolButton>
      <ToolButton label="Checklist" active={s.task} onClick={() => c().toggleTaskList().run()}><ListChecks /></ToolButton>
      <ToolButton label="Quote" active={s.quote} onClick={() => c().toggleBlockquote().run()}><Quote /></ToolButton>
    </div>
  );
}

export function BriefEditor({ doc, version, onChange, onReady }: { doc: unknown; version: string; onChange: (json: unknown) => void; onReady?: (e: Editor) => void }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Highlight,
      Placeholder.configure({ placeholder: "Start writing the brief…" }),
    ],
    content: doc as object,
    editorProps: { attributes: { class: "brief-prose min-h-[60vh] px-6 py-8 md:px-12 md:py-10", "aria-label": "Project brief editor", role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor: e }) => onChange(e.getJSON()),
  });

  useEffect(() => {
    if (editor) onReady?.(editor);
  }, [editor, onReady]);

  // When the stored brief is regenerated (new version), load it into the editor.
  useEffect(() => {
    if (!editor) return;
    editor.commands.setContent(doc as object, { emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, version]);

  if (!editor) return <div className="min-h-[60vh] animate-pulse-soft bg-paper" aria-busy="true" />;
  return (
    <div>
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
