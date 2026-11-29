import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Orbit } from "lucide-react";

export const Route = createFileRoute("/terms")({ component: TermsPage });

function TermsPage() {
  return (
    <main className="app-shell relative z-10 min-h-screen px-4 py-10">
      <div className="glass mx-auto max-w-3xl rounded-3xl p-7 sm:p-10">
        <Link to="/" className="focus-ring muted mb-8 inline-flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:text-[var(--foreground)]"><ArrowLeft size={16} /> Back to Orbit</Link>
        <div className="mb-6 flex items-center gap-3 text-[var(--primary)]"><Orbit size={22} /><span className="text-xs font-semibold uppercase tracking-[.18em]">Orbit Community</span></div>
        <h1 className="text-3xl font-semibold">Community Terms</h1>
        <p className="muted mt-2 text-sm">Draft, version 1.0</p>
        <div className="mt-8 space-y-6 text-sm leading-7">
          <section><h2 className="text-lg font-medium">Be respectful</h2><p className="muted mt-2">Do not harass, threaten, impersonate, spam, or target other members. Do not post private information about yourself or another person.</p></section>
          <section><h2 className="text-lg font-medium">Use reports responsibly</h2><p className="muted mt-2">Use Report when a message makes you feel unsafe or breaks these community rules. Do not submit knowingly false reports.</p></section>
          <section><h2 className="text-lg font-medium">Public room messages</h2><p className="muted mt-2">Messages in a public room are visible to its members. Orbit does not currently provide direct messages, anonymous rooms, or end-to-end encrypted conversations.</p></section>
          <section><h2 className="text-lg font-medium">Account access</h2><p className="muted mt-2">Keep your password private and sign out on devices you do not control. Orbit accounts use a username and password; email-based password recovery is not available in this build.</p></section>
          <section><h2 className="text-lg font-medium">Current service limits</h2><p className="muted mt-2">This draft describes the features currently connected in the repository. Room moderation, report review, admin actions, and account recovery are still being completed. Do not treat this page as a final legal agreement.</p></section>
        </div>
      </div>
    </main>
  );
}
