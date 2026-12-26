"use client";
/**
 * [INPUT]: depends on CustomChapter from @/lib/storage and CloseIcon, TrashIcon from @/components/Icons
 * [OUTPUT]: exports NotesDialog native modal using semantic tokens for custom chapter notes
 * [POS]: modal dialog in src/components opened from DashboardShell or ChaptersPanel
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { useEffect, useRef, useState } from "react";
import type { CustomChapter } from "@/lib/storage";
import { CloseIcon, TrashIcon } from "@/components/Icons";

type NotesDialogProps = {
  open: boolean;
  editing: CustomChapter | null;
  onClose: () => void;
  onSave: (chapter: CustomChapter) => void;
  onDelete?: (id: string) => void;
};

export function NotesDialog({ open, editing, onClose, onSave, onDelete }: NotesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [book, setBook] = useState("");
  const [chapter, setChapter] = useState("");
  const [ideas, setIdeas] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setBook(editing?.book ?? "");
      setChapter(editing?.chapter ?? "");
      setIdeas(editing?.keyIdeas.join(", ") ?? "");
      setReference(editing?.reference ?? "");
      setError("");
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, editing]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanBook = book.trim();
    const cleanChapter = chapter.trim() || "Custom chapter notes";
    const cleanRef = reference.trim();

    if (!cleanBook) {
      setError("Enter a book or topic title.");
      return;
    }
    if (cleanRef.length < 30) {
      setError("Add at least 30 characters of reference notes so Sarvam Prism can score accurately.");
      return;
    }

    const keyIdeas = ideas
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    const wordCount = cleanRef.split(/\s+/).length;
    onSave({
      id: editing?.id ?? `custom-${Date.now()}`,
      book: cleanBook,
      author: "Personal notes",
      chapter: cleanChapter,
      minutes: Math.max(1, Math.min(15, Math.round(wordCount / 80) || 2)),
      reference: cleanRef,
      keyIdeas: keyIdeas.length ? keyIdeas : [cleanBook],
      custom: true,
      createdAt: editing?.createdAt ?? Date.now(),
    });
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="notes-dialog-title"
      className="app-dialog"
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
    >
      <div
        className="flex items-center justify-between px-5 py-4"
        style={{ borderBottom: "1px solid var(--color-border)" }}
      >
        <h2 id="notes-dialog-title" className="text-[16px] font-semibold" style={{ color: "var(--color-text)" }}>
          {editing ? "Edit chapter notes" : "Add chapter notes"}
        </h2>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close dialog"
          className="btn-ghost size-9 p-0"
        >
          <CloseIcon size={17} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="scroll-pane flex flex-col gap-4 p-5">
        <div>
          <label htmlFor="notes-book" className="block text-[13px] font-medium" style={{ color: "var(--color-text-secondary)" }}>
            Book or topic title
          </label>
          <input
            id="notes-book"
            autoFocus
            value={book}
            onChange={(e) => setBook(e.target.value)}
            placeholder="Example: Designing Data-Intensive Applications"
            className="mt-1.5 h-10 w-full rounded-[7px] px-3 text-[14px]"
            style={{
              backgroundColor: "var(--color-surface)",
              border: "1px solid var(--color-border-strong)",
              color: "var(--color-text)",
            }}
          />
        </div>

        <div>
          <label htmlFor="notes-chapter" className="block text-[13px] font-medium" style={{ color: "var(--color-text-secondary)" }}>
            Chapter title
          </label>
          <input
            id="notes-chapter"
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            placeholder="Example: Chapter 5, Replication"
            className="mt-1.5 h-10 w-full rounded-[7px] px-3 text-[14px]"
            style={{
              backgroundColor: "var(--color-surface)",
              border: "1px solid var(--color-border-strong)",
              color: "var(--color-text)",
            }}
          />
        </div>

        <div>
          <label htmlFor="notes-ideas" className="block text-[13px] font-medium" style={{ color: "var(--color-text-secondary)" }}>
            Key terms (comma-separated, sent to Saaras v4)
          </label>
          <input
            id="notes-ideas"
            value={ideas}
            onChange={(e) => setIdeas(e.target.value)}
            placeholder="Example: leader-based replication, failover, eventual consistency"
            className="mt-1.5 h-10 w-full rounded-[7px] px-3 text-[14px]"
            style={{
              backgroundColor: "var(--color-surface)",
              border: "1px solid var(--color-border-strong)",
              color: "var(--color-text)",
            }}
          />
        </div>

        <div>
          <label htmlFor="notes-ref" className="block text-[13px] font-medium" style={{ color: "var(--color-text-secondary)" }}>
            Reference summary or notes
          </label>
          <textarea
            id="notes-ref"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            rows={5}
            placeholder="Paste the chapter summary or highlights here. Scoring compares your explanation against this text."
            className="mt-1.5 w-full rounded-[7px] p-3 text-[14px] leading-relaxed"
            style={{
              backgroundColor: "var(--color-surface)",
              border: "1px solid var(--color-border-strong)",
              color: "var(--color-text)",
            }}
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-[7px] px-3.5 py-2.5 text-[13px]"
            style={{
              backgroundColor: "var(--color-fail-surface)",
              border: "1px solid var(--color-fail-border)",
              color: "var(--color-fail)",
            }}
          >
            {error}
          </p>
        )}

        <div
          className="flex flex-wrap items-center justify-between gap-3 pt-4"
          style={{ borderTop: "1px solid var(--color-border)" }}
        >
          {editing && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete(editing.id);
                onClose();
              }}
              className="btn-ghost min-h-9 px-3 text-[13px]"
              style={{ color: "var(--color-fail)" }}
            >
              <TrashIcon size={14} />
              <span>Delete</span>
            </button>
          ) : (
            <span className="text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>
              Stored locally in this browser.
            </span>
          )}

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => dialogRef.current?.close()} className="btn-secondary min-h-9 px-4 text-[13px]">
              Cancel
            </button>
            <button type="submit" className="btn-primary min-h-9 px-4 text-[13px]">
              {editing ? "Save changes" : "Save chapter"}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
