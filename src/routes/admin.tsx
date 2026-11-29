import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Shield } from "lucide-react";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/admin")({ component: AdminPage });

type AuditEntry = { id: string; action: string; entity_type: string; entity_id: string | null; detail: unknown; created_at: string };

function AdminPage() {
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        if (!cancelled) {
          setError("Sign in with a Super Admin account to continue.");
          setChecking(false);
        }
        return;
      }
      const { data: isAdmin, error: roleError } = await supabase.rpc("is_super_admin");
      if (cancelled) return;
      if (roleError || isAdmin !== true) {
        setError("This page is restricted to the Super Admin.");
        setChecking(false);
        return;
      }
      setAuthorized(true);
      const { data, error: auditError } = await supabase
        .from("admin_audit_logs")
        .select("id,action,entity_type,entity_id,detail,created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (!cancelled) {
        if (auditError) setError("The audit log could not be loaded.");
        else setEntries((data ?? []) as AuditEntry[]);
        setChecking(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  return (
    <main className="app-shell relative z-10 min-h-screen px-4 py-10">
      <div className="glass mx-auto max-w-4xl rounded-3xl p-7 sm:p-10">
        <Link to="/" className="focus-ring muted mb-8 inline-flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:text-[var(--foreground)]"><ArrowLeft size={16} /> Back to Orbit</Link>
        <div className="mb-6 flex items-center gap-3 text-[var(--primary)]"><Shield size={22} /><span className="text-xs font-semibold uppercase tracking-[.18em]">Owner console</span></div>
        <h1 className="text-3xl font-semibold">Super Admin</h1>
        {checking && <p className="muted mt-6">Checking access…</p>}
        {!checking && !authorized && <p role="alert" className="mt-6 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm text-rose-100">{error || "Access denied."}</p>}
        {authorized && (
          <>
            <p className="muted mt-2 text-sm">Supabase checks the Super Admin role before the audit data is shown.</p>
            <div className="mt-8 rounded-2xl border border-amber-300/20 bg-amber-300/5 p-5">
              <h2 className="font-medium text-amber-100">Moderation controls are not ready</h2>
              <p className="muted mt-2 text-sm leading-relaxed">This repository currently exposes the audit log only. Report review, account actions, room changes, and the one-time owner bootstrap still need server-side handlers and matching RLS policies. No client-side role changes are offered here.</p>
            </div>
            <section className="mt-8">
              <h2 className="text-lg font-semibold">Recent admin audit entries</h2>
              {error && <p role="alert" className="mt-3 text-sm text-rose-200">{error}</p>}
              {!error && entries.length === 0 && <p className="muted mt-3 text-sm">No audit entries yet.</p>}
              <div className="mt-4 space-y-3">
                {entries.map((entry) => (
                  <article key={entry.id} className="surface rounded-xl p-4">
                    <div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{entry.action}</strong><time className="muted text-xs" dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString()}</time></div>
                    <p className="muted mt-1 text-xs">{entry.entity_type}{entry.entity_id ? ` · ${entry.entity_id}` : ""}</p>
                    <pre className="muted mt-2 overflow-x-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(entry.detail, null, 2)}</pre>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
