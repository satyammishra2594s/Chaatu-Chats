# Orbit Chat
A moderated community chat built with TanStack Start, React 19, TypeScript, Tailwind CSS, and Supabase.
## Setup
1. Install Node.js 20+.
2. Copy `.env.example` to `.env` and set the Supabase URL and publishable key.
3. Run `npm install` and `npm run dev`.
## Vercel
Add the documented environment variables in Vercel project settings. Never commit `.env`, service-role keys, admin passwords, or bootstrap secrets.
## Safety and status
The target is a named, moderated community. Anonymous chat, unsolicited direct messages, and user media uploads stay disabled until backend policies and moderation workflows are ready. The current Supabase schema is present, but the first Super Admin bootstrap and several moderation workflows remain to be implemented before public production use.
