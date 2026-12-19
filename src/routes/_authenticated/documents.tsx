import { createFileRoute } from "@tanstack/react-router";
import { Download, File, FileImage, FileText, FileUp, Loader2, Pencil, Search, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmDialog, EmptyState, Field, PageHeader, Pill, SelectField, inputClass } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DOC_CATEGORIES, docs, fileKey, logActivity, uid, useStore, type Doc } from "@/lib/data";
import { deleteFile, downloadBlob, getFile, saveFile } from "@/lib/files";
import { fmtDate, fmtSize, newSearch, pageHead } from "@/lib/format";

const ALLOWED = ["pdf", "jpg", "jpeg", "png", "docx"];
const MAX_SIZE = 20 * 1024 * 1024;

export const Route = createFileRoute("/_authenticated/documents")({
  validateSearch: (search: Record<string, unknown>): { new?: boolean; q?: string; cat?: string } => {
    const q = search["q"];
    const cat = search["cat"];
    return {
      ...newSearch(search),
      ...(typeof q === "string" && q ? { q } : {}),
      ...(typeof cat === "string" && cat ? { cat } : {}),
    };
  },
  head: () => pageHead("My Documents", "Upload, categorize, search and manage your important documents."),
  component: Documents,
});

const extension = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

function DocIcon({ doc }: { doc: Doc }) {
  const Icon = doc.fileType.startsWith("image/") ? FileImage : doc.fileType === "application/pdf" ? FileText : File;
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary">
      <Icon className="size-5" />
    </span>
  );
}

function UploadDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(DOC_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setFile(null);
      setName("");
      setCategory(DOC_CATEGORIES[0]);
      setDescription("");
      setErrors({});
    }
  }, [open]);

  function pick(next: File | null) {
    setFile(next);
    if (next && !name.trim()) setName(next.name.replace(/\.[^.]+$/, ""));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!file) next["file"] = "Choose a file to upload.";
    else if (!ALLOWED.includes(extension(file.name))) next["file"] = "Only PDF, JPG, PNG and DOCX files can be uploaded.";
    else if (file.size > MAX_SIZE) next["file"] = "This file is larger than 20 MB.";
    if (!name.trim()) next["name"] = "Give the document a name.";
    setErrors(next);
    if (!file || Object.keys(next).length > 0) return;

    setBusy(true);
    const id = uid();
    try {
      await saveFile(fileKey("doc", id), file);
    } catch {
      setBusy(false);
      setErrors({ file: "This file couldn't be saved in your browser. Try a smaller file." });
      return;
    }
    const saved = docs.set((list) => [
      {
        id,
        name: name.trim(),
        category,
        description: description.trim(),
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        size: file.size,
        hasFile: true,
        createdAt: new Date().toISOString(),
      },
      ...list,
    ]);
    setBusy(false);
    if (!saved) return;
    logActivity("document", `Added document “${name.trim()}”`);
    toast.success("Document uploaded");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload document</DialogTitle>
          <DialogDescription>PDF, JPG, PNG or DOCX, up to 20 MB.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="File" htmlFor="doc-file" error={errors["file"]}>
            <input
              id="doc-file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.docx"
              onChange={(e) => pick(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium file:text-secondary-foreground"
            />
          </Field>
          <Field label="Document name" htmlFor="doc-name" error={errors["name"]}>
            <Input id="doc-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </Field>
          <SelectField id="doc-category" label="Category" value={category} onChange={setCategory} options={DOC_CATEGORIES} />
          <Field label="Description (optional)" htmlFor="doc-description">
            <Textarea id="doc-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={400} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <FileUp />} Upload
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DetailsDialog({ doc, onClose, onDelete }: { doc: Doc; onClose: () => void; onDelete: () => void }) {
  const [name, setName] = useState(doc.name);
  const [category, setCategory] = useState(doc.category);
  const [description, setDescription] = useState(doc.description);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(doc.hasFile);

  useEffect(() => {
    if (!doc.hasFile) return;
    let url: string | null = null;
    let cancelled = false;
    getFile(fileKey("doc", doc.id))
      .then((blob) => {
        if (cancelled || !blob || !doc.fileType.startsWith("image/")) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.id, doc.hasFile, doc.fileType]);

  function save(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Give the document a name.");
      return;
    }
    docs.set((list) =>
      list.map((d) => (d.id === doc.id ? { ...d, name: name.trim(), category, description: description.trim() } : d)),
    );
    if (name.trim() !== doc.name) logActivity("document", `Renamed document to “${name.trim()}”`);
    toast.success("Document updated");
    onClose();
  }

  async function download() {
    try {
      const blob = await getFile(fileKey("doc", doc.id));
      if (!blob) throw new Error("missing");
      downloadBlob(blob, doc.fileName);
    } catch {
      toast.error("This file is no longer stored in your browser.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Document details</DialogTitle>
          <DialogDescription>
            {doc.fileName} · {fmtSize(doc.size)} · added {fmtDate(doc.createdAt.slice(0, 10))}
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="grid h-24 place-items-center rounded-lg border border-border" role="status">
            <Loader2 className="size-4 animate-spin text-primary" />
          </div>
        ) : preview ? (
          <img src={preview} alt={`Preview of ${doc.name}`} className="max-h-64 w-full rounded-lg border border-border object-contain" />
        ) : (
          <p className="rounded-lg border border-border bg-background/40 px-3 py-2.5 text-sm text-muted-foreground">
            {doc.hasFile
              ? "A picture preview is available for JPG and PNG files. Download this file to open it."
              : "This is a sample entry, so there is no file to preview or download."}
          </p>
        )}
        <form onSubmit={save} noValidate className="space-y-4">
          <Field label="Document name" htmlFor="edit-name" error={error || undefined}>
            <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </Field>
          <SelectField id="edit-category" label="Category" value={category} onChange={setCategory} options={DOC_CATEGORIES} />
          <Field label="Description" htmlFor="edit-description">
            <Textarea id="edit-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={400} />
          </Field>
          <DialogFooter className="gap-2 sm:justify-between">
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onDelete} className="text-destructive">
                <Trash2 /> Delete
              </Button>
              {doc.hasFile ? (
                <Button type="button" variant="outline" onClick={() => void download()}>
                  <Download /> Download
                </Button>
              ) : null}
            </div>
            <Button type="submit">Save changes</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Documents() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const list = useStore(docs);
  const [uploadOpen, setUploadOpen] = useState(search.new === true);
  const [selected, setSelected] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Doc | null>(null);

  const q = search.q ?? "";
  const cat = search.cat ?? "";
  const setFilter = (next: { q: string; cat: string }) =>
    void navigate({
      to: ".",
      search: { ...(next.q ? { q: next.q } : {}), ...(next.cat ? { cat: next.cat } : {}) },
      replace: true,
    });

  const needle = q.trim().toLowerCase();
  const visible = list.filter(
    (d) =>
      (!cat || d.category === cat) &&
      (!needle || `${d.name} ${d.description} ${d.fileName} ${d.category}`.toLowerCase().includes(needle)),
  );
  const selectedDoc = list.find((d) => d.id === selected) ?? null;

  async function remove(doc: Doc) {
    docs.set((all) => all.filter((d) => d.id !== doc.id));
    logActivity("document", `Deleted document “${doc.name}”`);
    if (doc.hasFile) await deleteFile(fileKey("doc", doc.id)).catch(() => undefined);
    toast.success("Document deleted");
  }

  return (
    <>
      <PageHeader title="My Documents" description="Your important files, sorted and searchable.">
        <Button onClick={() => setUploadOpen(true)}>
          <FileUp /> Upload document
        </Button>
      </PageHeader>

      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <label htmlFor="doc-search" className="sr-only">
            Search documents
          </label>
          <input
            id="doc-search"
            type="search"
            value={q}
            onChange={(e) => setFilter({ q: e.target.value, cat })}
            placeholder="Search by name, description or category"
            className={`${inputClass} pl-9`}
          />
        </div>
        <div>
          <label htmlFor="doc-filter" className="sr-only">
            Filter by category
          </label>
          <select id="doc-filter" value={cat} onChange={(e) => setFilter({ q, cat: e.target.value })} className={inputClass}>
            <option value="">All categories</option>
            {DOC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents yet"
          description="Upload your first PDF, photo or Word file to start your vault."
          action={
            <Button onClick={() => setUploadOpen(true)}>
              <FileUp /> Upload document
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No documents match"
          description="Try a different search or category."
          action={
            <Button variant="outline" onClick={() => setFilter({ q: "", cat: "" })}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((doc) => (
            <li key={doc.id} className="glass rise flex flex-col rounded-xl p-4 transition-colors hover:border-primary/40">
              <div className="flex items-start gap-3">
                <DocIcon doc={doc} />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-sans text-sm font-semibold tracking-normal">{doc.name}</h2>
                  <p className="truncate text-xs text-muted-foreground">
                    {doc.fileName} · {fmtSize(doc.size)}
                  </p>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 min-h-10 text-sm text-muted-foreground">
                {doc.description || "No description added."}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Pill tone="muted">{doc.category}</Pill>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setSelected(doc.id)} aria-label={`Open ${doc.name}`}>
                    <Pencil /> Open
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" onClick={() => setDeleting(doc)} aria-label={`Delete ${doc.name}`}>
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} />
      {selectedDoc ? (
        <DetailsDialog
          key={selectedDoc.id}
          doc={selectedDoc}
          onClose={() => setSelected(null)}
          onDelete={() => {
            setSelected(null);
            setDeleting(selectedDoc);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this document?"
        description={`“${deleting?.name ?? ""}” and its file will be removed permanently.`}
        onConfirm={() => {
          if (deleting) void remove(deleting);
          setDeleting(null);
        }}
      />
    </>
  );
}
