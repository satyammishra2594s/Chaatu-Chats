import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Orbit } from "lucide-react";

export const Route = createFileRoute("/privacy")({ component: PrivacyPage });

function PrivacyPage() {
  return (
    <main className="app-shell relative z-10 min-h-screen px-4 py-10">
      <div className="glass mx-auto max-w-3xl rounded-3xl p-7 sm:p-10">
        <Link to="/" className="focus-ring muted mb-8 inline-flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:text-[var(--foreground)]"><ArrowLeft size={16} /> Back to Orbit</Link>
        <div className="mb-6 flex items-center gap-3 text-[var(--primary)]"><Orbit size={22} /><span className="text-xs font-semibold uppercase tracking-[.18em]">Orbit Community</span></div>
        <h1 className="text-3xl font-semibold">Privacy Notice</h1>
        <p className="muted mt-2 text-sm">Draft, version 1.0</p>
        <div className="mt-8 space-y-6 text-sm leading-7">
          <section><h2 className="text-lg font-medium">Account information</h2><p className="muted mt-2">Orbit stores a username and display name in its database. Password authentication is handled by Supabase Auth using an internal non-deliverable alias. Orbit does not ask for a real email address in this build.</p></section>
          <section><h2 className="text-lg font-medium">Messages and reports</h2><p className="muted mt-2">Messages are stored in the Orbit Supabase database and are readable by members who have access to their public room. Messages are not end-to-end encrypted. Reports are stored with the reported message reference; the moderation review interface is not yet connected.</p></section>
          <section><h2 className="text-lg font-medium">Preferences and technical data</h2><p className="muted mt-2">The selected color theme is stored in this browser. Supabase processes authentication, database, and real-time traffic. This build does not request location or contact access and does not include user media uploads.</p></section>
          <section><h2 className="text-lg font-medium">Features not available yet</h2><p className="muted mt-2">Direct messages, anonymous rooms, media sharing, account recovery, and the moderation console are not available in this repository build. Do not share sensitive personal information in public rooms.</p></section>
          <section><h2 className="text-lg font-medium">Data requests</h2><p className="muted mt-2">Account export and deletion workflows have not been implemented. Contact the platform owner through the channel they provide for help with account data.</p></section>
        </div>
      </div>
    </main>
  );
}
