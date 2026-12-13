// TEST-ONLY stand-in for Supabase Auth (GoTrue) and PostgREST, so the account and cloud-sync
// code paths can be exercised end to end without a real project. Enforces per-user row access
// the way the RLS policies in supabase/schema.sql do. Never used in production.
import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.MOCK_SUPABASE_PORT ?? 4012);
const users = new Map(); // email -> { id, email, pwHash }
const tokens = new Map(); // access token -> user id
const refresh = new Map(); // refresh token -> user id
const rows = []; // { user_id, id, name, project_type, data, created_at, updated_at }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const hash = (pw) => crypto.createHash("sha256").update(pw).digest("hex");
function session(user) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const access = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", exp })}.${crypto.randomBytes(16).toString("base64url")}`;
  const rt = crypto.randomBytes(16).toString("hex");
  tokens.set(access, user.id);
  refresh.set(rt, user.id);
  return { access_token: access, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: rt, user: publicUser(user) };
}
const publicUser = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: new Date().toISOString(), app_metadata: { provider: "email" }, user_metadata: {}, created_at: new Date().toISOString() });
const userFromReq = (req) => {
  const t = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  const id = tokens.get(t);
  return id ? [...users.values()].find((u) => u.id === id) : null;
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info,prefer,accept-profile,content-profile,x-supabase-api-version,range",
  "Access-Control-Expose-Headers": "content-range,x-supabase-api-version",
};
function send(res, status, body) {
  res.writeHead(status, { ...CORS, "Content-Type": "application/json" });
  res.end(body === undefined ? "" : JSON.stringify(body));
}
const err = (res, status, code, msg) => send(res, status, { code: status, error_code: code, msg, error: code, error_description: msg });

function filters(url) {
  const f = [];
  for (const [k, v] of url.searchParams) {
    if (["select", "on_conflict", "order", "columns"].includes(k)) continue;
    const m = v.match(/^(eq|in)\.(.*)$/);
    if (!m) continue;
    const vals = m[1] === "in" ? m[2].replace(/^\(|\)$/g, "").split(",").map((x) => x.replace(/^"|"$/g, "")) : [m[2]];
    f.push((r) => vals.includes(String(r[k])));
  }
  return f;
}

http
  .createServer(async (req, res) => {
    if (req.method === "OPTIONS") return send(res, 204);
    const url = new URL(req.url, `http://localhost:${PORT}`);
    let body = "";
    for await (const c of req) body += c;
    const json = body ? JSON.parse(body) : {};

    // ---- Auth ----
    if (url.pathname === "/auth/v1/signup" && req.method === "POST") {
      if (!json.email || !json.password) return err(res, 400, "validation_failed", "Email and password are required");
      if ((json.password ?? "").length < 8) return err(res, 422, "weak_password", "Password should be at least 8 characters.");
      if (users.has(json.email)) return err(res, 422, "user_already_exists", "User already registered");
      const u = { id: crypto.randomUUID(), email: json.email, pwHash: hash(json.password) };
      users.set(u.email, u);
      return send(res, 200, session(u));
    }
    if (url.pathname === "/auth/v1/token" && req.method === "POST") {
      const grant = url.searchParams.get("grant_type");
      if (grant === "password") {
        const u = users.get(json.email);
        if (!u || u.pwHash !== hash(json.password ?? "")) return err(res, 400, "invalid_credentials", "Invalid login credentials");
        return send(res, 200, session(u));
      }
      if (grant === "refresh_token") {
        const id = refresh.get(json.refresh_token);
        const u = [...users.values()].find((x) => x.id === id);
        if (!u) return err(res, 400, "refresh_token_not_found", "Invalid Refresh Token");
        return send(res, 200, session(u));
      }
    }
    if (url.pathname === "/auth/v1/user") {
      const u = userFromReq(req);
      if (!u) return err(res, 401, "bad_jwt", "invalid JWT");
      if (req.method === "PUT") {
        if (json.password) u.pwHash = hash(json.password);
        return send(res, 200, publicUser(u));
      }
      return send(res, 200, publicUser(u));
    }
    if (url.pathname === "/auth/v1/logout") {
      const t = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
      tokens.delete(t);
      return send(res, 204);
    }
    if (url.pathname === "/auth/v1/recover") return send(res, 200, {});

    // ---- PostgREST: /rest/v1/projects with RLS (auth.uid() = user_id) ----
    if (url.pathname === "/rest/v1/projects") {
      const u = userFromReq(req);
      if (!u) return send(res, 401, { code: "PGRST301", message: "JWT required" });
      const own = (r) => r.user_id === u.id;
      const fs = filters(url);
      if (req.method === "GET") return send(res, 200, rows.filter((r) => own(r) && fs.every((f) => f(r))));
      if (req.method === "POST") {
        const list = Array.isArray(json) ? json : [json];
        for (const r of list) {
          if (r.user_id !== u.id) return send(res, 403, { code: "42501", message: 'new row violates row-level security policy for table "projects"' });
          if (!r.data || r.data.id !== r.id) return send(res, 400, { code: "23514", message: "violates check constraint data_matches_row" });
          const i = rows.findIndex((x) => x.user_id === r.user_id && x.id === r.id);
          if (i >= 0) rows[i] = { ...rows[i], ...r };
          else rows.push(r);
        }
        return send(res, 201, (req.headers.prefer ?? "").includes("return=representation") ? list : undefined);
      }
      if (req.method === "DELETE") {
        for (let i = rows.length - 1; i >= 0; i--) if (own(rows[i]) && fs.every((f) => f(rows[i]))) rows.splice(i, 1);
        return send(res, 204);
      }
    }
    // test helper: count rows per user (not part of Supabase)
    if (url.pathname === "/__test/rows") return send(res, 200, rows.map((r) => ({ user: [...users.values()].find((u) => u.id === r.user_id)?.email, id: r.id, name: r.name })));
    send(res, 404, { message: "not found" });
  })
  .listen(PORT, () => console.log(`mock supabase on ${PORT}`));
