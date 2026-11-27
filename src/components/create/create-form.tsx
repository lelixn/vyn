"use client";

import { useSession } from "next-auth/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { apiFetch } from "@/lib/client-api";
import { cn } from "@/lib/utils";

interface Category { id: string; name: string }

export function CreateForm() {
  const { status } = useSession();
  const authenticated = status === "authenticated";
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tags, setTags] = useState("");
  const [visibility, setVisibility] = useState("PUBLIC");
  const [sourceUrl, setSourceUrl] = useState("");
  const [attribution, setAttribution] = useState("");
  const [publish, setPublish] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<Category[]>("/api/categories", { signal: controller.signal })
      .then((list) => { if (!controller.signal.aborted) setCategories(list); })
      .catch(() => { if (!controller.signal.aborted) setCategories([]); })
      .finally(() => { if (!controller.signal.aborted) setCategoriesLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const first = categories[0];
    if (!categoryId && first) setCategoryId(first.id);
  }, [categories, categoryId]);

  function addFiles(list: FileList | File[]) {
    const incoming = Array.from(list).filter((file) => file.type.startsWith("image/"));
    const next = [...files, ...incoming].slice(0, 8);
    setPreviews((current) => {
      current.forEach((url) => URL.revokeObjectURL(url));
      return next.map((file) => URL.createObjectURL(file));
    });
    setFiles(next);
  }

  function remove(index: number) {
    const next = files.filter((_, i) => i !== index);
    setPreviews((current) => {
      URL.revokeObjectURL(current[index] ?? "");
      return current.filter((_, i) => i !== index);
    });
    setFiles(next);
  }

  async function submit() {
    if (!files.length) { setError("Add at least one image."); return; }
    if (title.trim().length < 3) { setError("Give your post a title."); return; }
    if (!categoryId) { setError("Choose a category."); return; }
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set("title", title);
    form.set("description", description);
    form.set("categoryId", categoryId);
    form.set("tags", tags);
    form.set("visibility", authenticated ? visibility : visibility === "UNLISTED" ? "UNLISTED" : "PUBLIC");
    form.set("sourceUrl", sourceUrl);
    form.set("attribution", attribution);
    form.set("publish", authenticated ? String(publish) : "true");
    files.forEach((file) => form.append("images", file));
    try {
       const post = await apiFetch<{ id: string; status?: string }>("/api/posts", { method: "POST", body: form });
       if (post.status === "PENDING_REVIEW") {
         toast.success("Submitted for safety review");
         router.push(authenticated ? "/explore" : "/discover");
       } else {
         toast.success(!authenticated ? "Published as a guest" : publish ? "Published to VYN" : "Draft saved");
         router.push(`/post/${post.id}`);
       }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish. Please try again.");
    } finally { setBusy(false); }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <div
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }}
          className={cn(
            "relative flex min-h-72 flex-col items-center justify-center border border-dashed p-8 text-center transition",
            dragging ? "border-signal bg-signal/5" : "border-line bg-surface",
          )}
        >
          <ImagePlus size={28} className="text-muted" />
          <p className="mt-4 font-display text-2xl">Drop images here</p>
          <p className="mt-2 text-xs text-muted">PNG, JPEG, WebP, AVIF or GIF · up to 12 MB each · 8 images maximum</p>
          <Button variant="secondary" size="sm" className="mt-5" onClick={() => inputRef.current?.click()}>Choose images</Button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
            multiple
            className="hidden"
            onChange={(event) => event.target.files && addFiles(event.target.files)}
          />
        </div>

        {previews.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {previews.map((src, index) => (
              <div key={`${src}-${index}`} className="group relative aspect-square overflow-hidden border border-line bg-surface">
                <Image src={src} alt={`Upload preview ${index + 1}`} fill sizes="25vw" className="object-cover" unoptimized />
                <button onClick={() => remove(index)} aria-label="Remove image" className="absolute right-2 top-2 rounded-full bg-black/70 p-1 text-white opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                  <X size={14} />
                </button>
                {index === 0 ? <span className="absolute bottom-2 left-2 bg-black/70 px-2 py-1 font-mono text-[9px] uppercase tracking-widest text-white">Cover</span> : null}
              </div>
            ))}
          </div>
        ) : null}

        {error ? <p className="border border-signal/40 bg-signal/5 p-4 text-sm text-signal-text">{error}</p> : null}
      </div>

      <aside className="space-y-6 border border-line bg-surface p-6">
        <div>
          <span className="eyebrow">Publishing details</span>
          <h2 className="mt-2 font-display text-2xl">Describe the work</h2>
        </div>
        <Field label="Title"><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Quiet Geometry" maxLength={140} /></Field>
        <Field label="Description"><Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What should people notice?" /></Field>
        <Field label="Category">
          <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} disabled={categoriesLoading}>
            <option value="">{categoriesLoading ? "Loading categories…" : "Choose a category"}</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </Select>
        </Field>
        <Field label="Tags" hint="Separate with commas · up to 12"><Input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="editorial, grid, minimal" /></Field>
        <Field label="Visibility">
          <Select value={visibility} onChange={(event) => setVisibility(event.target.value)}>
            <option value="PUBLIC">Public — shown in Explore</option>
            <option value="UNLISTED">Unlisted — accessible by link</option>
            {authenticated ? <option value="PRIVATE">Private — only you</option> : null}
          </Select>
          {!authenticated ? <p className="mt-2 text-xs text-muted">Guest posts are public or unlisted. Sign in for private drafts.</p> : null}
        </Field>
        <Field label="Source URL"><Input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://…" /></Field>
        <Field label="Attribution"><Input value={attribution} onChange={(event) => setAttribution(event.target.value)} placeholder="Photographer or studio" /></Field>
        {authenticated ? (
          <div className="flex items-center justify-between border-t border-line pt-5">
            <div>
              <div className="text-sm font-medium">Publish now</div>
              <div className="text-xs text-muted">Turn off to save as a draft.</div>
            </div>
            <Switch checked={publish} onChange={setPublish} label="Publish now" />
          </div>
        ) : (
          <p className="border-t border-line pt-5 text-xs leading-relaxed text-muted">Anyone can publish here. Guest posts are published immediately and can be reported or removed by moderators.</p>
        )}
        <Button onClick={submit} variant="signal" size="lg" className="w-full" disabled={busy}>
           {busy ? "Publishing…" : authenticated && !publish ? "Save draft" : "Publish to VYN"}
        </Button>
      </aside>
    </div>
  );
}
