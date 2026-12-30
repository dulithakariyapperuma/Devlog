import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SolutionEntry } from "@/data/mockData";
import { useAuth } from "@/features/auth/AuthContext";
import { useWorkspace } from "@/app/WorkspaceContext";
import SeenBefore from "@/features/search/SeenBefore";
import { bugsAsPast, notesAsPast } from "@/features/search/pastWork";

interface Props {
  /** Leave out to write a new note. */
  entry?: SolutionEntry;
  /** The project the note belongs to, so DevLog can point at what it repeats. */
  projectId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (entry: SolutionEntry) => void;
}

export default function EntryFormModal({ entry, projectId, open, onOpenChange, onSubmit }: Props) {
  const { currentUser } = useAuth();
  const { projects, bugs } = useWorkspace();
  // Suggest the areas the team already uses, so names stay the same.
  const areas = [...new Set(projects.flatMap((p) => p.entries.map((e) => e.module)))].sort();
  // What this project already wrote down, to catch a fix being written twice.
  const past = useMemo(() => {
    if (!projectId) return [];
    const mine = projects.find((p) => p.id === projectId);
    return [...bugsAsPast(bugs, projectId), ...notesAsPast(mine?.entries ?? [], projectId)];
  }, [projectId, projects, bugs]);

  const [status, setStatus] = useState<"resolved" | "in-progress">("resolved");
  const [title, setTitle] = useState("");
  const [module, setModule] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [explanation, setExplanation] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");

  // Populate fields when editing
  useEffect(() => {
    if (open && entry) {
      setStatus(entry.status);
      setTitle(entry.title);
      setModule(entry.module);
      setErrorMessage(entry.errorMessage ?? "");
      setExplanation(entry.explanation);
      setCodeSnippet(entry.codeSnippet ?? "");
    } else if (open && !entry) {
      setStatus("resolved");
      setTitle("");
      setModule("");
      setErrorMessage("");
      setExplanation("");
      setCodeSnippet("");
    }
    // Fill the form each time it opens, not when live updates arrive behind it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !module.trim() || !explanation.trim()) return;

    const result: SolutionEntry = {
      id: entry?.id ?? crypto.randomUUID(),
      author: entry?.author ?? currentUser!,
      status,
      title: title.trim(),
      module: module.trim(),
      errorMessage: errorMessage.trim() || undefined,
      explanation: explanation.trim(),
      codeSnippet: codeSnippet.trim() || undefined,
      timestamp: entry?.timestamp ?? new Date(),
    };

    onSubmit(result);
    onOpenChange(false);
  };

  const isEdit = !!entry;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            {isEdit ? "Edit note" : "New note"}
          </DialogTitle>
          <DialogDescription>Write down a fix or a how-to, so nobody has to work it out again.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as "resolved" | "in-progress")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="resolved">Solved</SelectItem>
                  <SelectItem value="in-progress">Still working on it</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="note-area">Area</Label>
              <Input id="note-area" value={module} onChange={(e) => setModule(e.target.value)} list="known-areas" maxLength={80} placeholder="e.g. Hosting, Backend" />
              <datalist id="known-areas">{areas.map((a) => <option key={a} value={a} />)}</datalist>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="note-title">Title</Label>
            <Input id="note-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Fixed auth token loop" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="note-error">Error message <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Input id="note-error" value={errorMessage} onChange={(e) => setErrorMessage(e.target.value)} placeholder="Paste the error message" />
          </div>

          <SeenBefore draft={{ title, area: module, text: `${errorMessage} ${explanation}` }} past={past} excludeId={entry?.id} />

          <div className="space-y-2">
            <Label htmlFor="note-text">Explanation</Label>
            <Textarea id="note-text" value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="What happened and how you fixed it" rows={3} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="note-code">Code or command <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <Textarea id="note-code" value={codeSnippet} onChange={(e) => setCodeSnippet(e.target.value)} placeholder="Paste your code here" rows={4} className="font-mono text-xs" />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!title.trim() || !module.trim() || !explanation.trim()}>
              {isEdit ? "Save" : "Add note"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
