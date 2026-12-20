import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigin = "https://dental-marketing-proposal.vercel.app";

function defaultKey(name: string): string | null {
  const raw = Deno.env.get(name);
  if (!raw) return null;
  try {
    const keys = JSON.parse(raw) as Record<string, unknown>;
    return typeof keys.default === "string" ? keys.default : null;
  } catch {
    return null;
  }
}

function reply(status: number, body: Record<string, unknown>, origin: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (origin !== allowedOrigin) {
    return new Response(null, { status: 403 });
  }

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "apikey, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Max-Age": "3600",
        "Vary": "Origin",
      },
    });
  }
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" }, origin);

  const publishableKey = defaultKey("SUPABASE_PUBLISHABLE_KEYS");
  const secretKey = defaultKey("SUPABASE_SECRET_KEYS");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  if (!publishableKey || !secretKey || !supabaseUrl) {
    console.error("consultation-submit: missing project configuration");
    return reply(503, { error: "Service unavailable" }, origin);
  }
  if (req.headers.get("apikey") !== publishableKey) {
    return reply(401, { error: "Unauthorized" }, origin);
  }
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return reply(415, { error: "JSON required" }, origin);
  }

  let payload: Record<string, unknown>;
  try {
    const body = await req.text();
    if (new TextEncoder().encode(body).length > 4096) {
      return reply(413, { error: "Request too large" }, origin);
    }
    const parsed: unknown = JSON.parse(body);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return reply(400, { error: "Invalid request" }, origin);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return reply(400, { error: "Invalid JSON" }, origin);
  }

  // A hidden field absorbs simple form bots without creating a request.
  if (payload.hp) return reply(201, { ok: true }, origin);

  const clinicName = typeof payload.clinic_name === "string" ? payload.clinic_name.trim() : "";
  const directorName = typeof payload.director_name === "string" ? payload.director_name.trim() : "";
  const phone = typeof payload.phone === "string" ? payload.phone.trim() : "";
  const digits = phone.replace(/\D/g, "");
  if (
    !clinicName || clinicName.length > 80 ||
    !directorName || directorName.length > 40 ||
    phone.length < 9 || phone.length > 20 ||
    !/^[\d+()\-.\s]+$/.test(phone) ||
    digits.length < 9 || digits.length > 11 ||
    payload.consent !== true
  ) {
    return reply(400, { error: "Please check the required fields" }, origin);
  }

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const { data: recent, error: lookupError } = await admin
    .from("consultation_requests")
    .select("id")
    .eq("phone", phone)
    .gte("created_at", fiveMinutesAgo)
    .limit(1);
  if (lookupError) {
    console.error("consultation-submit: duplicate lookup failed", lookupError.code);
    return reply(503, { error: "Unable to receive request" }, origin);
  }
  if (recent?.length) return reply(201, { ok: true }, origin);

  const { error } = await admin.from("consultation_requests").insert({
    clinic_name: clinicName,
    director_name: directorName,
    phone,
  });
  if (error) {
    console.error("consultation-submit: database insert failed", error.code);
    return reply(503, { error: "Unable to receive request" }, origin);
  }

  return reply(201, { ok: true }, origin);
});
