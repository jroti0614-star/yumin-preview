/* ══════════════════════════════════════════════════════════════
   별별 탐험대 · 부모님 폰 잠금화면 웹 푸시 (send-parent-push)
   ══════════════════════════════════════════════════════════════
   태블릿에서 생활 미션 완료 요청 · 소원/약속 쿠폰 요청을 보낼 때
   부모님 폰(parent.html, 홈 화면에 추가한 앱)의 잠금화면으로 알림을 보낸다.

   · 인증: 부르는 쪽(태블릿)의 로그인 토큰(verify_jwt). 토큰 주인은
     자기 가족 행(family_state)만 RLS로 읽을 수 있으므로, 구독 목록은
     그 토큰으로 읽는다 — service_role 키 없이 동작한다.
   · 구독은 family_state.settings.pushSubs [{endpoint, keys:{p256dh,auth}, at, ua}] 에 있다.
   · 발송은 표준 Web Push(aes128gcm + VAPID). 비밀키는 함수 시크릿
     VAPID_PRIVATE_KEY / VAPID_PUBLIC_KEY / VAPID_SUBJECT 로만 둔다.

   요청 본문: { familyId?, kind: 'habit'|'coupon'|'promise'|'test',
                title?, body?, url?, tag? }
   응답: { ok, sent, failed, removed, reason? }
   ══════════════════════════════════════════════════════════════ */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY") || "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:thskek11@naver.com";

const ALLOWED_ORIGINS = new Set([
  "https://jroti0614-star.github.io",
]);

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "600",
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(body: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json; charset=utf-8" },
  });
}

function trustedPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
    const host = u.hostname.toLowerCase();
    return host === "fcm.googleapis.com" ||
      host === "updates.push.services.mozilla.com" ||
      host === "web.push.apple.com" ||
      host.endsWith(".notify.windows.com");
  } catch {
    return false;
  }
}

/* ── base64url ─────────────────────────────────────────── */
function b64uToBytes(s: string): Uint8Array {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const pad = t + "=".repeat((4 - (t.length % 4)) % 4);
  const raw = atob(pad);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
function bytesToB64u(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function concat(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const utf8 = (s: string) => new TextEncoder().encode(s);

/* ── VAPID 서명 키 ─────────────────────────────────────── */
async function vapidKeys(): Promise<{ privateKey: CryptoKey; publicBytes: Uint8Array }> {
  const pub = b64uToBytes(VAPID_PUBLIC);          /* 65바이트 비압축 점 (0x04 || X || Y) */
  const d = b64uToBytes(VAPID_PRIVATE);
  const jwk: JsonWebKey = {
    kty: "EC", crv: "P-256", ext: true,
    d: bytesToB64u(d),
    x: bytesToB64u(pub.slice(1, 33)),
    y: bytesToB64u(pub.slice(33, 65)),
  };
  const privateKey = await crypto.subtle.importKey(
    "jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"],
  );
  return { privateKey, publicBytes: pub };
}

async function vapidHeader(endpoint: string, keys: { privateKey: CryptoKey; publicBytes: Uint8Array }) {
  const aud = new URL(endpoint).origin;
  const header = bytesToB64u(utf8(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = bytesToB64u(utf8(JSON.stringify({
    aud,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: VAPID_SUBJECT,
  })));
  const signingInput = header + "." + payload;
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" }, keys.privateKey, utf8(signingInput),
  );
  const jwt = signingInput + "." + bytesToB64u(new Uint8Array(sig));
  return "vapid t=" + jwt + ", k=" + bytesToB64u(keys.publicBytes);
}

/* Deno 2 typed-array generics: copy views into owned ArrayBuffers for WebCrypto/fetch. */
function ownedBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/* ── RFC 8291 + RFC 8188 (aes128gcm) 암호화 ─────────────── */
async function encryptPayload(payload: Uint8Array, p256dh: Uint8Array, authSecret: Uint8Array) {
  const asKeys = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"],
  ) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", asKeys.publicKey));
  const uaPublicKey = await crypto.subtle.importKey(
    "raw", ownedBuffer(p256dh), { name: "ECDH", namedCurve: "P-256" }, false, [],
  );
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "ECDH", public: uaPublicKey }, asKeys.privateKey, 256,
  ));

  const authInfo = concat(utf8("WebPush: info"), new Uint8Array([0]), p256dh, asPublic);
  const hkdf = async (ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, bits: number) => {
    const base = await crypto.subtle.importKey("raw", ownedBuffer(ikm), "HKDF", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt: ownedBuffer(salt), info: ownedBuffer(info) }, base, bits,
    ));
  };
  const ikm = await hkdf(ecdh, authSecret, authInfo, 256);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(ikm, salt, concat(utf8("Content-Encoding: aes128gcm"), new Uint8Array([0])), 128);
  const nonce = await hkdf(ikm, salt, concat(utf8("Content-Encoding: nonce"), new Uint8Array([0])), 96);

  /* 한 레코드: 본문 + 구분자 0x02 (추가 패딩 없음) */
  const plain = concat(payload, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey("raw", ownedBuffer(cek), "AES-GCM", false, ["encrypt"]);
  const cipher = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: ownedBuffer(nonce), tagLength: 128 }, aesKey, ownedBuffer(plain),
  ));

  const rs = new Uint8Array(4);
  new globalThis.DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

/* ── 구독 하나로 발송 ──────────────────────────────────── */
type Sub = { endpoint: string; keys: { p256dh: string; auth: string }; at?: number; ua?: string };

/* 한 가족이 짧은 시간에 알림을 너무 많이 부르지 않게 한다.
   (함수 인스턴스 안에서만 세는 간단한 제한 — 여러 인스턴스에 걸치면 각각 따로 센다.) */
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 12;
const rateHits = new Map<string, number[]>();
function rateOk(key: string): boolean {
  const now = Date.now();
  const hits = (rateHits.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX) { rateHits.set(key, hits); return false; }
  hits.push(now);
  rateHits.set(key, hits);
  if (rateHits.size > 500) {
    for (const [k, v] of rateHits) { if (!v.some((t) => now - t < RATE_WINDOW_MS)) rateHits.delete(k); }
  }
  return true;
}

async function sendOne(sub: Sub, text: string, keys: { privateKey: CryptoKey; publicBytes: Uint8Array }) {
  const body = await encryptPayload(
    utf8(text), b64uToBytes(sub.keys.p256dh), b64uToBytes(sub.keys.auth),
  );
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      "Authorization": await vapidHeader(sub.endpoint, keys),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      "TTL": "86400",
      "Urgency": "high",
    },
    body: ownedBuffer(body),
    redirect: "manual",              /* 허용된 호스트가 다른 곳으로 넘기더라도 따라가지 않는다 */
    signal: AbortSignal.timeout(8000), /* 푸시 서비스가 응답하지 않아도 이 함수가 매달리지 않게 */
  });
  return { status: res.status, ok: res.ok, gone: res.status === 404 || res.status === 410 };
}

/* ── 가족 행 읽기·쓰기 (부르는 사람의 토큰 = RLS) ────────── */
function restHeaders(auth: string) {
  return { "apikey": ANON_KEY, "Authorization": auth, "Content-Type": "application/json" };
}

async function readFamilyRole(auth: string, id: string, userId: string) {
  const query = new URLSearchParams({
    user_id: "eq." + userId,
    family_id: "eq." + id,
    select: "role",
    limit: "1",
  });
  const res = await fetch(SUPABASE_URL + "/rest/v1/family_members?" + query.toString(), {
    headers: restHeaders(auth),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows[0] && (rows[0].role === "mom" || rows[0].role === "dad")
    ? rows[0].role as string
    : null;
}

async function readFamily(auth: string, id: string) {
  const url = SUPABASE_URL + "/rest/v1/family_state?id=eq." + encodeURIComponent(id) + "&select=settings";
  const res = await fetch(url, { headers: restHeaders(auth), cache: "no-store" });
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

async function dropSubs(auth: string, id: string, settings: Record<string, unknown>, dead: string[]) {
  if (!dead.length) return;
  const keep = (Array.isArray(settings.pushSubs) ? settings.pushSubs as Sub[] : [])
    .filter((s) => s && dead.indexOf(s.endpoint) < 0);
  const next = { ...settings, pushSubs: keep, syncedAt: Date.now() };
  await fetch(SUPABASE_URL + "/rest/v1/family_state?id=eq." + encodeURIComponent(id), {
    method: "PATCH",
    headers: { ...restHeaders(auth), "Prefer": "return=minimal" },
    body: JSON.stringify({ settings: next }),
  }).catch(() => {});
}

const COPY: Record<string, { title: string; body: string; url: string; tag: string }> = {
  habit: { title: "🪥 생활 미션 확인해 주세요", body: "유민이가 생활 미션을 끝냈다고 해요. 눌러서 확인해 주세요!", url: "./parent.html", tag: "byeol-habit" },
  coupon: { title: "🎟️ 소원 쿠폰을 열었어요", body: "유민이가 소원 쿠폰을 사용했어요. 확인해 주세요!", url: "./parent.html", tag: "byeol-coupon" },
  promise: { title: "🤝 약속 쿠폰 요청이 왔어요", body: "유민이가 약속 쿠폰을 요청했어요. 확인해 주세요!", url: "./parent.html", tag: "byeol-promise" },
  test: { title: "🔔 알림이 잘 도착했어요", body: "이제 유민이 요청이 오면 이렇게 알려 드릴게요.", url: "./parent.html", tag: "byeol-test" },
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (!origin || !ALLOWED_ORIGINS.has(origin)) return new Response("forbidden", { status: 403 });
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ ok: false, reason: "origin" }, 403, origin);
  if (req.method !== "POST") return json({ ok: false, reason: "method" }, 405, origin);

  const auth = req.headers.get("Authorization") || "";
  if (!/^Bearer\\s+[^\\s]+$/i.test(auth)) return json({ ok: false, reason: "no-auth" }, 401, origin);
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return json({ ok: false, reason: "no-vapid" }, 500, origin);

  const declaredLength = Number(req.headers.get("Content-Length") || "0");
  if (declaredLength > 8192) return json({ ok: false, reason: "body-too-large" }, 413, origin);
  const reader = req.body?.getReader();
  if (!reader) return json({ ok: false, reason: "bad-body" }, 400, origin);
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      totalBytes += part.value.byteLength;
      if (totalBytes > 8192) {
        await reader.cancel();
        return json({ ok: false, reason: "body-too-large" }, 413, origin);
      }
      chunks.push(part.value);
    }
  } catch {
    return json({ ok: false, reason: "bad-body" }, 400, origin);
  }
  if (!totalBytes) return json({ ok: false, reason: "bad-body" }, 400, origin);
  const raw = new TextDecoder().decode(concat(...chunks));
  let input: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bad-json");
    input = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, reason: "bad-json" }, 400, origin);
  }
  const kind = String(input.kind || "habit");
  if (!Object.prototype.hasOwnProperty.call(COPY, kind)) return json({ ok: false, reason: "bad-kind" }, 400, origin);
  const base = COPY[kind];
  const familyId = String(input.familyId || "").trim();
  if (familyId.length > 80 || (familyId && !/^[A-Za-z0-9_-]+$/.test(familyId))) {
    return json({ ok: false, reason: "bad-family" }, 400, origin);
  }

  // Resolve the caller through Supabase Auth instead of trusting an unverified JWT payload.
  let callerId = "";
  try {
    const who = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { "apikey": ANON_KEY, "Authorization": auth },
      cache: "no-store",
    });
    if (!who.ok) return json({ ok: false, reason: "invalid-session" }, 401, origin);
    const user = await who.json();
    callerId = typeof user.id === "string" ? user.id : "";
  } catch {
    return json({ ok: false, reason: "auth-unavailable" }, 503, origin);
  }
  if (!callerId) return json({ ok: false, reason: "invalid-session" }, 401, origin);

  // Verify family membership explicitly before reading shared settings.
  // This remains a second authorization boundary even if legacy family_state
  // SELECT policies have accumulated permissive rules.
  const id = familyId || (callerId === "fff6a68c-2ee3-40d1-8ace-1c29d6e200a2" ? "family" : callerId);
  if (!rateOk(id)) return json({ ok: false, reason: "rate-limited" }, 429, origin);
  const ownerAccess = callerId === "fff6a68c-2ee3-40d1-8ace-1c29d6e200a2" && id === "family";
  const role = ownerAccess ? "owner" : await readFamilyRole(auth, id, callerId);
  if (!role) return json({ ok: false, reason: "not-family-member" }, 403, origin);
  const row = await readFamily(auth, id);
  if (!row) return json({ ok: false, reason: "forbidden-or-missing" }, 403, origin);
  const settings = (row.settings && typeof row.settings === "object") ? row.settings : {};
  const subs: Sub[] = Array.isArray(settings.pushSubs) ? settings.pushSubs : [];
  const alive = subs.filter((s) => s && trustedPushEndpoint(s.endpoint) && s.keys && typeof s.keys.p256dh === "string" && typeof s.keys.auth === "string" && s.keys.p256dh.length <= 256 && s.keys.auth.length <= 128).slice(0, 5);
  if (!alive.length) return json({ ok: true, sent: 0, reason: "no-subscriptions" }, 200, origin);

  // Notification text and destination are server-owned; never accept arbitrary URLs or HTML-like text.
  const payload = JSON.stringify({
    title: base.title,
    body: base.body,
    url: "./parent.html",
    tag: base.tag,
    kind,
    at: Date.now(),
  });

  const keys = await vapidKeys();
  let sent = 0;
  const dead: string[] = [];
  const results: Array<Record<string, unknown>> = [];
  for (const sub of alive.slice(0, 5)) {
    try {
      const r = await sendOne(sub, payload, keys);
      if (r.ok) sent++;
      if (r.gone) dead.push(sub.endpoint);
      results.push({ status: r.status, ua: sub.ua || "" });
    } catch (e) {
      results.push({ error: String(e) });
    }
  }
  if (dead.length) await dropSubs(auth, id, settings, dead);
  return json({ ok: true, sent, failed: alive.length - sent, removed: dead.length, results }, 200, origin);
});
