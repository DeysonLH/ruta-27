import { createClient } from "npm:@supabase/supabase-js@2";

// Crea la única cuenta permitida. La autorización es el código de un solo uso, no un JWT.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const sha256 = async (t: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))))
    .map((b) => b.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "metodo" });
  let body: { invite?: unknown; email?: unknown; password?: unknown };
  try { body = await req.json(); } catch { return reply(400, { error: "datos" }); }
  const { invite, email, password } = body ?? {};
  if (typeof invite !== "string" || invite.length < 20 || invite.length > 100) return reply(403, { error: "codigo" });
  if (typeof email !== "string" || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: "correo" });
  if (typeof password !== "string" || password.length < 8 || password.length > 72) return reply(400, { error: "clave" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const hash = await sha256(invite);
  const { data: ok, error: e1 } = await db.rpc("claim_invite", { p_hash: hash, p_email: email });
  if (e1) { console.error("claim", e1.message); return reply(500, { error: "servidor" }); }
  if (!ok) return reply(403, { error: "codigo" });

  const { error: e2 } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (e2) { console.error("createUser", e2.message); return reply(400, { error: "cuenta" }); }
  const { error: e3 } = await db.rpc("finish_invite", { p_hash: hash });
  if (e3) console.error("finish", e3.message);
  return reply(200, { ok: true });
});
