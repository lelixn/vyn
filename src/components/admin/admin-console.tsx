"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge, Stat } from "@/components/ui/display";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { apiFetch } from "@/lib/client-api";
import { cn, formatDate } from "@/lib/utils";

type Tab = "overview" | "users" | "posts" | "reports" | "categories";
type Stats = { users: number; posts: number; collections: number; likes: number; comments: number; openReports: number; storageBytes: number };

export function AdminConsole() {
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [analytics, setAnalytics] = useState<Array<{ day: string; users: number; posts: number; likes: number; views: number }>>([]);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [posts, setPosts] = useState<Array<Record<string, unknown>>>([]);
  const [reports, setReports] = useState<Array<Record<string, unknown>>>([]);
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
  const [categoryName, setCategoryName] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, a, u, p, r, c] = await Promise.all([
        apiFetch<Stats>("/api/admin/stats"),
        apiFetch<Array<{ day: string; users: number; posts: number; likes: number; views: number }>>("/api/admin/analytics?days=30"),
        apiFetch<Array<Record<string, unknown>>>("/api/admin/users"),
        apiFetch<Array<Record<string, unknown>>>("/api/admin/posts"),
        apiFetch<Array<Record<string, unknown>>>("/api/admin/reports"),
        apiFetch<Array<Record<string, unknown>>>("/api/admin/categories"),
      ]);
      setStats(s); setAnalytics(a); setUsers(u); setPosts(p); setReports(r); setCategories(c);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not load admin data"); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function patch(url: string, body: unknown, message: string) {
    setBusy(true);
    try { await apiFetch(url, { method: "PATCH", body: JSON.stringify(body) }); toast.success(message); await load(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Update failed"); }
    finally { setBusy(false); }
  }

  async function createCategory() {
    if (categoryName.trim().length < 2) return;
    setBusy(true);
    try { await apiFetch("/api/admin/categories", { method: "POST", body: JSON.stringify({ name: categoryName }) }); setCategoryName(""); toast.success("Category added"); await load(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not add category"); }
    finally { setBusy(false); }
  }

  const maxViews = Math.max(1, ...analytics.map((row) => row.views));

  return (
    <div>
      <div className="flex flex-wrap gap-6 border-b border-line">
        {(["overview", "users", "posts", "reports", "categories"] as Tab[]).map((item) => (
          <button key={item} onClick={() => setTab(item)} className={cn("border-b-2 pb-3 text-xs font-medium uppercase tracking-[0.12em] capitalize transition", tab === item ? "border-signal text-ink" : "border-transparent text-muted hover:text-ink")}>{item}</button>
        ))}
      </div>

      {tab === "overview" ? (
        <div className="mt-10 space-y-10">
          <div className="grid grid-cols-2 gap-6 border border-line bg-surface p-8 lg:grid-cols-4">
            <Stat label="Members" value={stats?.users ?? "—"} />
            <Stat label="Published work" value={stats?.posts ?? "—"} />
            <Stat label="Collections" value={stats?.collections ?? "—"} />
            <Stat label="Open reports" value={stats?.openReports ?? "—"} />
          </div>
          <div className="border border-line bg-surface p-8">
            <div className="flex items-center justify-between"><span className="eyebrow">30-day activity</span><Badge tone="sea">Live</Badge></div>
            <div className="mt-8 flex h-48 items-end gap-1">
              {analytics.map((row) => (
                <div key={row.day} className="group relative flex-1 bg-sea/70 transition hover:bg-signal" style={{ height: `${Math.max(3, (row.views / maxViews) * 100)}%` }} title={`${row.day}: ${row.views} views`} />
              ))}
            </div>
            <div className="mt-3 flex justify-between font-mono text-[10px] uppercase tracking-widest text-muted"><span>{analytics[0]?.day ?? "—"}</span><span>{analytics.at(-1)?.day ?? "—"}</span></div>
          </div>
        </div>
      ) : null}

      {tab === "users" ? (
        <div className="mt-10 overflow-x-auto border border-line bg-surface">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead><tr className="border-b border-line"><th className="p-4 eyebrow">Creator</th><th className="p-4 eyebrow">Role</th><th className="p-4 eyebrow">Work</th><th className="p-4 eyebrow">Joined</th><th className="p-4 eyebrow">Actions</th></tr></thead>
            <tbody>
              {users.map((user) => (
                <tr key={String(user.id)} className="border-b border-line last:border-0">
                  <td className="p-4"><div className="font-medium">@{String(user.username)}</div><div className="text-xs text-muted">{String(user.email)}</div></td>
                  <td className="p-4 text-xs">{String(user.role)}</td>
                  <td className="p-4 text-xs text-muted">{String((user._count as { posts?: number })?.posts ?? 0)}</td>
                  <td className="p-4 text-xs text-muted">{formatDate(String(user.createdAt))}</td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      <Select value={String(user.role)} onChange={(event) => patch(`/api/admin/users/${String(user.id)}`, { role: event.target.value }, "Role updated")} className="h-8 w-28 py-0 text-xs">
                        <option value="USER">User</option><option value="MODERATOR">Moderator</option><option value="ADMIN">Admin</option>
                      </Select>
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => patch(`/api/admin/users/${String(user.id)}`, { isSuspended: !user.isSuspended }, user.isSuspended ? "User restored" : "User suspended")}>{user.isSuspended ? "Restore" : "Suspend"}</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "posts" ? (
        <div className="mt-10 space-y-3">
          {posts.map((post) => (
            <div key={String(post.id)} className="flex flex-wrap items-center justify-between gap-4 border border-line bg-surface p-4">
              <div><div className="font-medium">{String(post.title)}</div><div className="text-xs text-muted">@{String((post.creator as { username?: string })?.username)} · {String((post.category as { name?: string })?.name)} · {String(post.status)}</div></div>
              <div className="flex gap-2">
                {String(post.status) === "PENDING_REVIEW" ? <Button variant="signal" size="sm" disabled={busy} onClick={() => patch(`/api/admin/posts/${String(post.id)}`, { status: "PUBLISHED" }, "Post approved")}>Approve</Button> : null}
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => patch(`/api/admin/posts/${String(post.id)}`, { status: "ARCHIVED" }, "Post archived")}>Archive</Button>
                <Button variant="signal" size="sm" disabled={busy} onClick={() => patch(`/api/admin/posts/${String(post.id)}`, { status: "REMOVED" }, "Post removed")}>Remove</Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {tab === "reports" ? (
        <div className="mt-10 space-y-3">
          {reports.map((report) => (
            <div key={String(report.id)} className="flex flex-wrap items-center justify-between gap-4 border border-line bg-surface p-4">
              <div>
                <div className="font-medium">{String(report.reason)} <Badge className="ml-2">{String(report.status)}</Badge></div>
                <div className="text-xs text-muted">Reported by @{String((report.reporter as { username?: string })?.username)} · {report.post ? String((report.post as { title?: string })?.title) : `user @${String((report.targetUser as { username?: string })?.username)}`}</div>
                {report.details ? <p className="mt-2 text-xs text-muted">{String(report.details)}</p> : null}
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => patch(`/api/admin/reports/${String(report.id)}`, { status: "REVIEWING" }, "Marked for review")}>Review</Button>
                <Button variant="signal" size="sm" disabled={busy} onClick={() => patch(`/api/admin/reports/${String(report.id)}`, { status: "RESOLVED" }, "Report resolved")}>Resolve</Button>
                <IconButton label="Dismiss report" disabled={busy} onClick={() => patch(`/api/admin/reports/${String(report.id)}`, { status: "DISMISSED" }, "Report dismissed")}>×</IconButton>
              </div>
            </div>
          ))}
          {!reports.length ? <p className="text-sm text-muted">The queue is clear.</p> : null}
        </div>
      ) : null}

      {tab === "categories" ? (
        <div className="mt-10 space-y-6">
          <div className="flex flex-wrap gap-3 border border-line bg-surface p-5">
            <Field label="New category"><Input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="Video Design" /></Field>
            <div className="self-end"><Button variant="signal" onClick={createCategory} disabled={busy}>Add category</Button></div>
          </div>
          <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <div key={String(category.id)} className="bg-surface p-5">
                <div className="flex items-center justify-between"><span className="font-display text-xl">{String(category.name)}</span><span className="h-2 w-2 rounded-full" style={{ background: String(category.color) }} /></div>
                <p className="eyebrow mt-3">{String((category._count as { posts?: number })?.posts ?? 0)} posts · /{String(category.slug)}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
