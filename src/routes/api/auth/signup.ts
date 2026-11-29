import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import {
  internalAuthAlias,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
  RESERVED_OWNER_USERNAME,
} from "@/lib/auth";

type SignupInput = {
  username?: unknown;
  displayName?: unknown;
  password?: unknown;
  acceptedTerms?: unknown;
  acceptedPrivacy?: unknown;
};

function json(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export const Route = createFileRoute("/api/auth/signup")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (origin && origin !== new URL(request.url).origin) {
          return json({ error: "Request origin was rejected." }, 403);
        }

        const length = Number(request.headers.get("content-length") ?? "0");
        if (length > 8_000) return json({ error: "Request is too large." }, 413);

        let input: SignupInput;
        try {
          input = (await request.json()) as SignupInput;
        } catch {
          return json({ error: "Invalid request." }, 400);
        }

        const username = normalizeUsername(typeof input.username === "string" ? input.username : "");
        const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
        const password = typeof input.password === "string" ? input.password : "";

        if (!isValidUsername(username)) {
          return json({ error: "Use 3–24 lowercase letters, numbers, or underscores." }, 400);
        }
        if (username === RESERVED_OWNER_USERNAME) {
          return json({ error: "That username is reserved for owner provisioning." }, 400);
        }
        if (displayName.length < 1 || displayName.length > 48) {
          return json({ error: "Display name must be 1–48 characters." }, 400);
        }
        if (!isValidPassword(password)) {
          return json({ error: "Use a password between 12 and 128 characters." }, 400);
        }
        if (input.acceptedTerms !== true || input.acceptedPrivacy !== true) {
          return json({ error: "Accept the Terms and Privacy Notice to continue." }, 400);
        }

        const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!supabaseUrl || !serviceRoleKey) {
          return json({ error: "Account provisioning is not configured on the server." }, 503);
        }

        const admin = createClient(supabaseUrl, serviceRoleKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        });
        const { error } = await admin.auth.admin.createUser({
          email: internalAuthAlias(username),
          password,
          email_confirm: true,
          user_metadata: {
            username,
            display_name: displayName,
            accepted_terms: true,
            accepted_privacy: true,
            terms_version: "1.0",
            privacy_version: "1.0",
          },
        });

        if (error) {
          // Keep responses generic so account enumeration is harder.
          return json({ error: "Unable to create that account. Check the username or try again later." }, 400);
        }
        return json({ ok: true }, 201);
      },
    },
  },
});
