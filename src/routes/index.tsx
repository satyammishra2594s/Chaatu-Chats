import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Hash, LogOut, Menu, Moon, Radio, Send, Shield, Sun, X, Flag, Orbit as OrbitIcon, Save } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { Starfield } from "@/components/starfield";
import { internalAuthAlias, isValidPassword, isValidUsername, normalizeUsername } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/lib/theme-context";
import { visiblePublicRooms } from "@/lib/room-access";

export const Route = createFileRoute("/")({ component: OrbitChat });

type Profile = { id: string; username: string; display_name: string };
type Room = { id: string; slug: string; name: string; description: string; is_global: boolean; room_type: string };
type ChatMessage = { id: string; room_id: string; author_label: string; body: string; created_at: string; is_pinned: boolean; deleted_at: string | null };

function OrbitChat() {
  const [session, setSession] = useState<Session | null>(null);
  const [booting, setBooting] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeRoom, setActiveRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [mobileNav, setMobileNav] = useState(false);
  const [sending, setSending] = useState(false);
  const [reported, setReported] = useState<Set<string>>(() => new Set());
  const [profileOpen, setProfileOpen] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        setBooting(false);
      }
    }).catch(() => {
      if (active) {
        setError("Unable to restore your session. Refresh the page and try again.");
        setBooting(false);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setError("");
      setNotice("");
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setProfile(null);
      setRooms([]);
      setActiveRoom(null);
      setMessages([]);
      return;
    }
    let cancelled = false;
    async function loadWorkspace() {
      setBooting(true);
      const [{ data: profileData, error: profileError }, { data: membershipData }, { data: roomData, error: roomError }] = await Promise.all([
        supabase.from("profiles").select("id,username,display_name").eq("id", session!.user.id).maybeSingle(),
        supabase.from("room_members").select("room_id").eq("user_id", session!.user.id),
        supabase.from("chatrooms").select("id,slug,name,description,is_global,room_type").eq("visibility", "public").eq("room_type", "public").order("is_global", { ascending: false }).order("name"),
      ]);
      if (cancelled) return;
      if (profileError || roomError) {
        setError("Orbit could not load your account or rooms. Check the Supabase connection and policies.");
        setBooting(false);
        return;
      }
      setProfile((profileData ?? null) as Profile | null);
      const memberIds = new Set((membershipData ?? []).map((row: { room_id: string }) => row.room_id));
      const availableRooms = visiblePublicRooms((roomData ?? []) as Room[], memberIds);
      setRooms(availableRooms);
      setActiveRoom((current) => availableRooms.find((room) => room.id === current?.id) ?? availableRooms[0] ?? null);
      setBooting(false);
    }
    void loadWorkspace();
    return () => { cancelled = true; };
  }, [session]);

  async function loadMessages(roomId: string) {
    setLoadingMessages(true);
    const { data, error: queryError } = await supabase
      .from("messages")
      .select("id,room_id,author_label,body,created_at,is_pinned,deleted_at")
      .eq("room_id", roomId)
      .is("deleted_at", null)
      .order("created_at", { ascending: true })
      .limit(100);
    if (queryError) setError("Messages are unavailable for this room. You may need to request access.");
    else setMessages((data ?? []) as ChatMessage[]);
    setLoadingMessages(false);
  }

  useEffect(() => {
    if (!activeRoom || !session) {
      setMessages([]);
      return;
    }
    void loadMessages(activeRoom.id);
    const channel = supabase
      .channel(`orbit-room-${activeRoom.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `room_id=eq.${activeRoom.id}` }, () => {
        void loadMessages(activeRoom.id);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [activeRoom?.id, session?.user.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  async function signOut() {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const username = normalizeUsername(String(form.get("username") ?? ""));
    const password = String(form.get("password") ?? "");
    if (!isValidUsername(username)) {
      setError("Use 3–24 lowercase letters, numbers, or underscores for your username.");
      return;
    }
    if (authMode === "signup") {
      const displayName = String(form.get("displayName") ?? "").trim();
      const accepted = form.get("acceptPolicies") === "on";
      if (username === "sattu") {
        setError("That account is reserved for secure owner provisioning.");
        return;
      }
      if (!isValidPassword(password)) {
        setError("Choose a password between 12 and 128 characters.");
        return;
      }
      if (!accepted) {
        setError("Review and accept the Terms and Privacy Notice before creating an account.");
        return;
      }
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, displayName, password, acceptedTerms: true, acceptedPrivacy: true }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to create your account.");
        return;
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: internalAuthAlias(username),
        password,
      });
      if (signInError) {
        setError("Your account was created. Sign in with your username and password.");
        setAuthMode("signin");
        return;
      }
      setNotice("Account created. Welcome to Orbit.");
    } else {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: internalAuthAlias(username),
        password,
      });
      if (signInError) setError("Username or password was not accepted.");
    }
  }

  async function sendMessage(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const body = draft.trim();
    if (!body || !activeRoom || !session || sending) return;
    setSending(true);
    setError("");
    const { error: insertError } = await supabase.from("messages").insert({
      room_id: activeRoom.id,
      body,
    });
    if (insertError) {
      setError("Your message could not be sent. Check that you have access to this room.");
    } else {
      setDraft("");
    }
    setSending(false);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !profile) return;
    const displayName = displayNameDraft.trim();
    if (!displayName || displayName.length > 48) {
      setError("Display name must be 1–48 characters.");
      return;
    }
    const { data, error: updateError } = await supabase
      .from("profiles")
      .update({ display_name: displayName })
      .eq("id", session.user.id)
      .select("id,username,display_name")
      .single();
    if (updateError) {
      setError("Your profile could not be saved.");
      return;
    }
    setProfile(data as Profile);
    setProfileOpen(false);
    setNotice("Profile updated.");
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  async function reportMessage(message: ChatMessage) {
    if (!session || reported.has(message.id)) return;
    const { error: reportError } = await supabase.from("conversation_reports").insert({
      reporter_user_id: session.user.id,
      message_id: message.id,
      room_id: message.room_id,
      category: "other",
      reason: "Reported from the chat interface.",
    });
    if (reportError) {
      setError("We could not send that report. Please try again.");
      return;
    }
    setReported((current) => new Set(current).add(message.id));
    setNotice("Report recorded. Review tools are still being completed.");
  }

  if (booting) {
    return <div className="app-shell flex min-h-screen items-center justify-center"><Starfield /><p className="muted">Opening Orbit…</p></div>;
  }

  if (!session) {
    return (
      <div className="app-shell flex min-h-screen items-center justify-center p-4">
        <Starfield />
        <div className="glass relative z-10 w-full max-w-md rounded-3xl p-7 shadow-2xl sm:p-9">
          <div className="mb-8 flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--surface-hover)] text-[var(--primary)]"><OrbitIcon /></div>
            <div><p className="text-2xl font-semibold tracking-tight">Orbit</p><p className="muted text-sm">Find your people in the cosmos.</p></div>
          </div>
          <div className="mb-6 flex rounded-xl border border-[var(--border)] p-1">
            <button className={`focus-ring flex-1 rounded-lg px-3 py-2 text-sm ${authMode === "signin" ? "bg-[var(--surface-hover)] text-[var(--primary)]" : "muted"}`} onClick={() => { setAuthMode("signin"); setError(""); }}>Sign in</button>
            <button className={`focus-ring flex-1 rounded-lg px-3 py-2 text-sm ${authMode === "signup" ? "bg-[var(--surface-hover)] text-[var(--primary)]" : "muted"}`} onClick={() => { setAuthMode("signup"); setError(""); }}>Create account</button>
          </div>
          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === "signup" && (
              <label className="block space-y-1.5 text-sm">
                <span className="muted">Display name</span>
                <input name="displayName" required maxLength={48} placeholder="How people will see you" className="focus-ring w-full rounded-xl border border-[var(--border)] bg-black/15 px-4 py-3" />
              </label>
            )}
            <label className="block space-y-1.5 text-sm">
              <span className="muted">Username</span>
              <input name="username" required minLength={3} maxLength={24} autoComplete="username" placeholder="your_username" className="focus-ring w-full rounded-xl border border-[var(--border)] bg-black/15 px-4 py-3" />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="muted">Password</span>
              <input name="password" required minLength={authMode === "signup" ? 12 : 1} maxLength={128} type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} placeholder={authMode === "signup" ? "At least 12 characters" : "Your password"} className="focus-ring w-full rounded-xl border border-[var(--border)] bg-black/15 px-4 py-3" />
            </label>
            {authMode === "signup" && (
              <label className="flex items-start gap-3 text-xs leading-relaxed text-[var(--muted)]">
                <input className="mt-0.5 accent-[var(--primary)]" name="acceptPolicies" type="checkbox" required />
                <span>I agree to the <Link className="text-[var(--primary)] underline" to="/terms">Terms</Link> and have read the <Link className="text-[var(--primary)] underline" to="/privacy">Privacy Notice</Link>.</span>
              </label>
            )}
            {error && <p role="alert" className="rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</p>}
            {notice && <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-100">{notice}</p>}
            <button className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary-strong)] px-4 py-3 font-semibold text-white transition hover:brightness-110" type="submit">
              {authMode === "signup" ? "Create your account" : "Enter Orbit"}
            </button>
          </form>
          <p className="muted mt-5 text-center text-xs">Username-only sign-in. Orbit does not ask for an email address.</p>
          <p className="muted mt-3 text-center text-xs">Use public rooms thoughtfully. Report messages that make you uncomfortable.</p>
          <button onClick={toggleTheme} className="focus-ring muted mx-auto mt-5 flex items-center gap-2 rounded-lg px-3 py-2 text-xs hover:text-[var(--foreground)]">
            {theme === "midnight-blue" ? <Moon size={14} /> : <Sun size={14} />} Switch theme
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell flex h-dvh min-h-[520px] overflow-hidden">
      <Starfield />
      {mobileNav && <button aria-label="Close navigation" className="fixed inset-0 z-20 bg-black/60 md:hidden" onClick={() => setMobileNav(false)} />}
      <aside className={`glass fixed inset-y-0 left-0 z-30 flex w-[290px] shrink-0 flex-col transition-transform md:relative md:z-10 md:translate-x-0 ${mobileNav ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--surface-hover)] text-[var(--primary)]"><OrbitIcon size={20} /></div>
            <div><div className="font-semibold tracking-wide">ORBIT</div><div className="muted text-xs">Community lounge</div></div>
          </div>
          <button className="focus-ring rounded-lg p-2 hover:bg-[var(--surface-hover)] md:hidden" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X size={18} /></button>
        </div>
        <div className="px-4 pt-5">
          <div className="muted mb-2 flex items-center gap-2 px-2 text-[11px] font-semibold uppercase tracking-[.18em]"><Radio size={13} /> Spaces</div>
          <button className="focus-ring flex w-full items-center gap-3 rounded-xl bg-[var(--surface-hover)] px-3 py-3 text-left text-sm text-[var(--primary)]">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--primary-strong)] text-white"><OrbitIcon size={16} /></span>
            <span className="flex-1 font-medium">Orbit Community</span><span className="h-2 w-2 rounded-full bg-emerald-400" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pt-6">
          <div className="muted mb-2 flex items-center justify-between px-2 text-[11px] font-semibold uppercase tracking-[.18em]">
            <span>Public rooms</span><Hash size={13} />
          </div>
          <div className="space-y-1">
            {rooms.map((room) => (
              <button key={room.id} onClick={() => { setActiveRoom(room); setMobileNav(false); }} className={`focus-ring flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${activeRoom?.id === room.id ? "bg-[var(--surface-hover)] text-[var(--primary)]" : "muted hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"}`}>
                <Hash size={17} /><span className="flex-1 truncate">{room.name}</span>{room.is_global && <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px]">Live</span>}
              </button>
            ))}
            {!rooms.length && <p className="muted px-3 py-3 text-sm">No rooms are available yet.</p>}
          </div>
          <div className="surface mt-6 rounded-2xl p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium"><Shield size={15} className="text-[var(--primary)]" /> A safer space</div>
            <p className="muted text-xs leading-relaxed">Messages in public rooms can be seen by room members. Keep personal details private and use Report if something feels wrong.</p>
          </div>
        </div>
        <div className="border-t border-[var(--border)] p-4">
          <div className="mb-3 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--surface-hover)] font-semibold text-[var(--primary)]">{(profile?.display_name ?? "O").slice(0,1).toUpperCase()}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{profile?.display_name ?? "Orbit member"}</p><p className="muted truncate text-xs">@{profile?.username ?? "member"}</p></div>
            <button onClick={signOut} className="focus-ring rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]" aria-label="Sign out"><LogOut size={17} /></button>
          </div>
          <div className="flex gap-2">
            <button onClick={toggleTheme} className="focus-ring muted flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-xs hover:text-[var(--foreground)]">{theme === "midnight-blue" ? <Moon size={14} /> : <Sun size={14} />} {theme === "midnight-blue" ? "Midnight Blue" : "Midnight Pink"}</button>
            <button onClick={() => { setDisplayNameDraft(profile?.display_name ?? ""); setProfileOpen(true); }} className="focus-ring muted rounded-xl border border-[var(--border)] px-3 py-2 text-xs hover:text-[var(--foreground)]">Profile</button>
          </div>
        </div>
      </aside>

      <main className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="glass flex h-16 shrink-0 items-center gap-3 border-l-0 border-r-0 px-4 md:px-6">
          <button onClick={() => setMobileNav(true)} className="focus-ring rounded-lg p-2 hover:bg-[var(--surface-hover)] md:hidden" aria-label="Open navigation"><Menu size={19} /></button>
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--surface-hover)] text-[var(--primary)]"><Hash size={18} /></div>
          <div className="min-w-0 flex-1"><h1 className="truncate font-semibold">{activeRoom?.name ?? "Orbit"}</h1><p className="muted truncate text-xs">{activeRoom?.description || "A moderated public conversation."}</p></div>
          <div className="hidden items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-emerald-200 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Connected</div>
        </header>

        <section aria-label="Messages" className="chat-scroll flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <div className="mx-auto flex max-w-4xl flex-col gap-5">
            {activeRoom && <div className="mb-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="mb-2 flex items-center gap-2 text-[var(--primary)]"><Radio size={16} /><span className="text-xs font-semibold uppercase tracking-[.18em]">Welcome to {activeRoom.name}</span></div>
              <p className="text-lg font-semibold">A little space for good conversations.</p>
              <p className="muted mt-1 text-sm">Be kind, protect personal information, and report messages that break the community rules.</p>
            </div>}
            {loadingMessages && <p className="muted py-6 text-center text-sm">Loading messages…</p>}
            {!loadingMessages && activeRoom && messages.length === 0 && <div className="muted py-16 text-center text-sm">No messages yet. Start the conversation.</div>}
            {messages.map((message) => (
              <article key={message.id} className="group flex gap-3 rounded-2xl px-3 py-2 transition hover:bg-[var(--surface-hover)]">
                <div className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface-strong)] text-xs font-semibold text-[var(--primary)]">{(message.author_label || "M").slice(0,1).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="text-sm font-semibold">{message.author_label || "Member"}</span><time className="muted text-[11px]" dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>{message.is_pinned && <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--primary)]">Pinned</span>}</div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{message.body}</p>
                </div>
                <button onClick={() => void reportMessage(message)} disabled={reported.has(message.id)} className="focus-ring muted h-8 shrink-0 rounded-lg p-2 opacity-60 transition hover:bg-rose-400/10 hover:text-rose-200 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100 disabled:opacity-50" title="Report message" aria-label="Report message"><Flag size={14} /></button>
              </article>
            ))}
            <div ref={endRef} />
          </div>
        </section>

        <div className="glass border-b-0 border-l-0 border-r-0 p-3 md:px-8 md:py-4">
          <div className="mx-auto max-w-4xl">
            {error && <p role="alert" className="mb-2 rounded-lg bg-rose-400/10 px-3 py-2 text-xs text-rose-200">{error}</p>}
            {notice && <p role="status" className="mb-2 rounded-lg bg-emerald-400/10 px-3 py-2 text-xs text-emerald-100">{notice}</p>}
            <form onSubmit={sendMessage} className="flex items-end gap-2 rounded-2xl border border-[var(--border)] bg-black/15 p-2">
              <textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={onComposerKeyDown} maxLength={5000} rows={1} aria-label="Write a message" placeholder={activeRoom ? `Message #${activeRoom.slug}` : "Choose a room"} disabled={!activeRoom || sending} className="focus-ring max-h-36 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm outline-none placeholder:text-[var(--muted)]" />
              <button type="submit" disabled={!draft.trim() || !activeRoom || sending} className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--primary-strong)] text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Send message"><Send size={17} /></button>
            </form>
            <div className="muted mt-2 flex items-center justify-between px-1 text-[10px]"><span>Enter to send · Shift+Enter for a new line</span><span>{draft.length}/5000</span></div>
          </div>
        </div>
      </main>
      {profileOpen && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/65 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="profile-title" className="glass w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div><h2 id="profile-title" className="text-lg font-semibold">Profile settings</h2><p className="muted mt-1 text-xs">Change the name shown in public rooms.</p></div>
              <button type="button" onClick={() => setProfileOpen(false)} className="focus-ring rounded-lg p-2 hover:bg-[var(--surface-hover)]" aria-label="Close profile settings"><X size={17} /></button>
            </div>
            <form onSubmit={saveProfile} className="space-y-4">
              <label className="block space-y-1.5 text-sm"><span className="muted">Display name</span><input value={displayNameDraft} onChange={(event) => setDisplayNameDraft(event.target.value)} required maxLength={48} className="focus-ring w-full rounded-xl border border-[var(--border)] bg-black/15 px-4 py-3" /></label>
              <p className="muted text-xs">Username: @{profile?.username}. Username changes are not available in this build.</p>
              <div className="flex justify-end gap-2"><button type="button" onClick={() => setProfileOpen(false)} className="focus-ring rounded-xl border border-[var(--border)] px-4 py-2 text-sm">Cancel</button><button type="submit" className="focus-ring flex items-center gap-2 rounded-xl bg-[var(--primary-strong)] px-4 py-2 text-sm font-medium text-white"><Save size={15} /> Save</button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
