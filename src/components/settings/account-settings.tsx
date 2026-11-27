"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, LogOut, UploadCloud, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Avatar, ErrorState, Skeleton } from "@/components/ui/display";
import { Field, Input, Switch, Textarea } from "@/components/ui/form";
import { ApiError, apiFetch } from "@/lib/client-api";
import { cn, formatDate } from "@/lib/utils";
import { useUiStore } from "@/store/ui-store";

interface AccountProfile {
  id: string;
  email: string;
  username: string;
  name: string | null;
  image: string | null;
  bio: string | null;
  coverImage: string | null;
  location: string | null;
  website: string | null;
  showLikes: boolean;
  emailVerified: string | null;
  role: string;
  createdAt: string;
  interests: Array<{ categoryId: string; weight: number }>;
}

interface InterestCategory {
  id: string;
  name: string;
}

const MAX_INTERESTS = 15;
const THEMES = [
  { id: "light", label: "Light", description: "Warm editorial canvas" },
  { id: "dark", label: "Dark", description: "Low-light workspace" },
] as const;

function UploadField({
  label,
  value,
  uploading,
  onUpload,
  onRemove,
}: {
  label: string;
  value: string | null;
  uploading: boolean;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div className="space-y-2">
      <span className="eyebrow">{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs font-medium transition hover:border-signal">
          {uploading ? <LoaderCircle size={14} className="animate-spin" /> : <UploadCloud size={14} />}
          {uploading ? "Uploading…" : "Upload image"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload(file);
              event.target.value = "";
            }}
          />
        </label>
        {value ? (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            <X size={14} /> Remove
          </Button>
        ) : null}
        <span className="text-xs text-muted">{value ? "Image saved to your library." : "Images up to 4 MiB."}</span>
      </div>
    </div>
  );
}

export function AccountSettings() {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [categories, setCategories] = useState<InterestCategory[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"image" | "coverImage" | null>(null);
  const { update } = useSession();
  const router = useRouter();
  const { theme, setTheme } = useUiStore();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);
    Promise.all([
      apiFetch<AccountProfile>("/api/me", { signal: controller.signal }),
      apiFetch<InterestCategory[]>("/api/categories", { signal: controller.signal }),
    ])
      .then(([account, list]) => {
        if (controller.signal.aborted) return;
        setProfile(account);
        setInterests(account.interests.map((interest) => interest.categoryId));
        setCategories(list.map(({ id, name }) => ({ id, name })));
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) {
          window.location.assign("/auth/signin?callbackUrl=/settings");
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Could not load your settings");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reloadKey]);

  function patch(next: Partial<AccountProfile>) {
    if (!profile) return;
    setProfile({ ...profile, ...next });
  }

  function toggleInterest(id: string) {
    setInterests((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= MAX_INTERESTS) {
        toast.error(`You can follow up to ${MAX_INTERESTS} interests`);
        return current;
      }
      return [...current, id];
    });
  }

  async function uploadImage(field: "image" | "coverImage", file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file");
      return;
    }
    setUploading(field);
    try {
      const body = new FormData();
      body.append("file", file);
      const asset = await apiFetch<{ url: string }>("/api/uploads", { method: "POST", body });
      patch({ [field]: asset.url });
      toast.success(field === "image" ? "Avatar uploaded" : "Cover uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload image");
    } finally {
      setUploading(null);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      const updated = await apiFetch<AccountProfile>("/api/me", {
        method: "PATCH",
        body: JSON.stringify({
          name: profile.name,
          username: profile.username,
          bio: profile.bio || null,
          location: profile.location || null,
          website: profile.website || null,
          image: profile.image || null,
          coverImage: profile.coverImage || null,
          showLikes: profile.showLikes,
          interests,
        }),
      });
      setProfile(updated);
      setInterests(updated.interests.map((interest) => interest.categoryId));
      try {
        await update({ name: updated.name, username: updated.username, image: updated.image });
      } catch {
        // The saved profile is authoritative; a failed session refresh is reported on next load.
      }
      router.refresh();
      toast.success("Settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (loadError || !profile) {
    return <ErrorState message={loadError ?? "Your account is unavailable."} onRetry={() => setReloadKey((key) => key + 1)} />;
  }

  return (
    <form onSubmit={save} className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-10">
        <section aria-labelledby="profile-heading" className="space-y-6">
          <div className="border-t border-line pt-6">
            <span className="eyebrow">01 / Profile</span>
            <h2 id="profile-heading" className="mt-2 font-display text-3xl">Your public presence</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              This is how you appear on work, collections and creator profiles.
            </p>
          </div>

          <div className="flex items-center gap-4 border border-line bg-surface p-5">
            <Avatar src={profile.image} name={profile.name ?? profile.username} size={72} />
            <div>
              <p className="font-display text-2xl">{profile.name ?? profile.username}</p>
              <p className="eyebrow mt-1">@{profile.username}</p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Display name">
              <Input
                value={profile.name ?? ""}
                maxLength={60}
                autoComplete="name"
                onChange={(event) => patch({ name: event.target.value })}
                required
              />
            </Field>
            <Field label="Username" hint="3–30 characters: letters, numbers, underscores and hyphens.">
              <Input
                value={profile.username}
                maxLength={30}
                autoComplete="username"
                onChange={(event) => patch({ username: event.target.value })}
                required
              />
            </Field>
          </div>

          <Field label="Bio">
            <Textarea
              value={profile.bio ?? ""}
              maxLength={500}
              placeholder="Tell the community what you make and collect."
              onChange={(event) => patch({ bio: event.target.value })}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Location">
              <Input
                value={profile.location ?? ""}
                maxLength={100}
                autoComplete="address-level2"
                placeholder="City, country"
                onChange={(event) => patch({ location: event.target.value })}
              />
            </Field>
            <Field label="Website">
              <Input
                type="url"
                value={profile.website ?? ""}
                maxLength={200}
                placeholder="https://"
                onChange={(event) => patch({ website: event.target.value })}
              />
            </Field>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <UploadField
              label="Avatar"
              value={profile.image}
              uploading={uploading === "image"}
              onUpload={(file) => void uploadImage("image", file)}
              onRemove={() => patch({ image: null })}
            />
            <UploadField
              label="Cover image"
              value={profile.coverImage}
              uploading={uploading === "coverImage"}
              onUpload={(file) => void uploadImage("coverImage", file)}
              onRemove={() => patch({ coverImage: null })}
            />
          </div>
        </section>

        <section aria-labelledby="interests-heading" className="space-y-6">
          <div className="border-t border-line pt-6">
            <span className="eyebrow">02 / Interests</span>
            <h2 id="interests-heading" className="mt-2 font-display text-3xl">Tune your recommendations</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              Pick up to {MAX_INTERESTS} categories. Your choices only influence your personal feed.
            </p>
          </div>

          {categories.length ? (
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="sr-only">Interest categories</legend>
              {categories.map((category) => {
                const selected = interests.includes(category.id);
                return (
                  <label
                    key={category.id}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-3 border px-4 py-3 text-sm transition",
                      selected ? "border-signal bg-signal/5 text-ink" : "border-line bg-surface text-muted hover:border-ink",
                    )}
                  >
                    <span>{category.name}</span>
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={selected}
                      onChange={() => toggleInterest(category.id)}
                    />
                    {selected ? <Check size={16} className="text-signal-text" aria-hidden="true" /> : null}
                  </label>
                );
              })}
            </fieldset>
          ) : (
            <p className="text-sm text-muted">Interest categories have not been configured yet.</p>
          )}
        </section>

        <section aria-labelledby="privacy-heading" className="space-y-6">
          <div className="border-t border-line pt-6">
            <span className="eyebrow">03 / Privacy</span>
            <h2 id="privacy-heading" className="mt-2 font-display text-3xl">What others can see</h2>
          </div>
          <div className="flex items-start justify-between gap-6 border border-line bg-surface p-5">
            <div>
              <p className="text-sm font-medium">Public likes</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Show a Liked tab on your profile. Your likes stay private when this is off.
              </p>
            </div>
            <Switch
              checked={profile.showLikes}
              onChange={(showLikes) => patch({ showLikes })}
              label="Show public likes"
            />
          </div>
        </section>

        <section aria-labelledby="appearance-heading" className="space-y-6">
          <div className="border-t border-line pt-6">
            <span className="eyebrow">04 / Appearance</span>
            <h2 id="appearance-heading" className="mt-2 font-display text-3xl">Workspace theme</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              Your choice is saved on this device and applied before the page loads.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {THEMES.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={theme === option.id}
                onClick={() => setTheme(option.id)}
                className={cn(
                  "border p-5 text-left transition",
                  theme === option.id ? "border-signal bg-signal/5" : "border-line bg-surface hover:border-ink",
                )}
              >
                <span className="font-display text-xl">{option.label}</span>
                <span className="mt-1 block text-xs text-muted">{option.description}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <div className="border border-line bg-surface p-5">
          <span className="eyebrow">Account</span>
          <dl className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between gap-4"><dt className="text-muted">Email</dt><dd className="truncate">{profile.email}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Role</dt><dd>{profile.role}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Verified</dt><dd>{profile.emailVerified ? "Yes" : "No"}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Joined</dt><dd>{formatDate(profile.createdAt)}</dd></div>
          </dl>
        </div>

        <div className="space-y-3 border border-line p-5">
          <Button type="submit" variant="signal" className="w-full" disabled={saving || Boolean(uploading)}>
            {saving ? <><LoaderCircle size={15} className="animate-spin" /> Saving…</> : <><Check size={15} /> Save settings</>}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => void signOut({ callbackUrl: "/" })}>
            <LogOut size={15} /> Sign out
          </Button>
          <p className="text-xs leading-relaxed text-muted">
            Changes are written to your VYN account. Uploads are stored in the configured media library.
          </p>
        </div>
      </aside>
    </form>
  );
}
