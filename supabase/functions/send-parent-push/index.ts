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

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" },
  });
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

/* ── RFC 8291 + RFC 8188 (aes128gcm) 암호화 ─────────────── */
async function encryptPayload(payload: Uint8Array, p256dh: Uint8Array, authSecret: Uint8Array) {
  const asKeys = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"],
  ) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", asKeys.publicKey));
  const uaPublicKey = await crypto.subtle.importKey(
    "raw", p256dh, { name: "ECDH", namedCurve: "P-256" }, false, [],
  );
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "ECDH", public: uaPublicKey }, asKeys.privateKey, 256,
  ));

  const authInfo = concat(utf8("WebPush: info"), new Uint8Array([0]), p256dh, asPublic);
  const hkdf = async (ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, bits: number) => {
    const base = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt, info }, base, bits,
    ));
  };
  const ikm = await hkdf(ecdh, authSecret, authInfo, 256);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(ikm, salt, concat(utf8("Content-Encoding: aes128gcm"), new Uint8Array([0])), 128);
  const nonce = await hkdf(ikm, salt, concat(utf8("Content-Encoding: nonce"), new Uint8Array([0])), 96);

  /* 한 레코드: 본문 + 구분자 0x02 (추가 패딩 없음) */
  const plain = concat(payload, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const cipher = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce, tagLength: 128 }, aesKey, plain,
  ));

  const rs = new Uint8Array(4);
  new globalThis.DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}

/* ── 구독 하나로 발송 ──────────────────────────────────── */
type Sub = { endpoint: string; keys: { p256dh: string; auth: string }; at?: number; ua?: string };

/* 푸시 구독 주소는 family_state.settings 에 들어 있어 로그인한 누구나 값을 바꿀 수 있다.
   검증 없이 fetch 하면 이 함수가 임의의 주소로 요청을 보내 주는 통로가 되므로(SSRF),
   브라우저 푸시 서비스의 알려진 호스트만 허용한다. */
const PUSH_HOST_EXACT = new Set([
  "fcm.googleapis.com",                 /* Chrome · Edge · Samsung · Android */
  "updates.push.services.mozilla.com",  /* Firefox */
  "web.push.apple.com",                 /* Safari · iOS 홈 화면 앱 */
]);
const PUSH_HOST_SUFFIX = [
  ".push.services.mozilla.com",
  ".push.apple.com",
  ".notify.windows.com",                /* Edge(WNS) */
];

function isPushEndpoint(raw: unknown): boolean {
  if (typeof raw !== "string" || raw.length > 600) return false;
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "https:") return false;
  if (u.username || u.password) return false;
  if (u.port && u.port !== "443") return false;
  const host = u.hostname.toLowerCase();
  if (PUSH_HOST_EXACT.has(host)) return true;
  return PUSH_HOST_SUFFIX.some((suf) => host.endsWith(suf) && host.length > suf.length);
}

/* 같은 계정이 한꺼번에 여러 번 부르는 것을 막는다(함수 인스턴스 안에서만 세는 간단한 제한). */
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

/* 알림을 눌렀을 때 열 주소는 이 사이트 안의 상대 경로(./parent.html 등)만 받는다. */
function safeUrl(raw: unknown, fallback: string): string {
  const s = String(raw || "").trim().slice(0, 300);
  return /^\.\/[A-Za-z0-9_\-./?=&#%]*$/.test(s) && s.indexOf("..") < 0 ? s : fallback;
}

async function sendOne(sub: Sub, text: string, keys: { privateKey: CryptoKey; publicBytes: Uint8Array }) {
  if (!isPushEndpoint(sub.endpoint)) throw new Error("endpoint-not-allowed");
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
    body,
    redirect: "manual",                 /* 허용된 호스트가 다른 곳으로 넘기더라도 따라가지 않는다 */
    signal: AbortSignal.timeout(8000),
  });
  return { status: res.status, ok: res.ok, gone: res.status === 404 || res.status === 410 };
}

/* ── 가족 행 읽기·쓰기 (부르는 사람의 토큰 = RLS) ────────── */
function restHeaders(auth: string) {
  return { "apikey": ANON_KEY, "Authorization": auth, "Content-Type": "application/json" };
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
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, reason: "method" }, 405);

  const auth = req.headers.get("Authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return json({ ok: false, reason: "no-auth" }, 401);
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return json({ ok: false, reason: "no-vapid" }, 500);

  let input: Record<string, unknown> = {};
  try { input = await req.json(); } catch { input = {}; }
  const rawKind = String(input.kind || "habit");
  const kind = Object.prototype.hasOwnProperty.call(COPY, rawKind) ? rawKind : "habit";
  const base = COPY[kind];
  const familyId = String(input.familyId || "").trim();

  /* 토큰 주인이 읽을 수 있는 행만 받는다 — familyId가 없으면 JWT sub */
  let id = familyId;
  if (!id) {
    try {
      const p = JSON.parse(atob((auth.split(" ")[1] || "").split(".")[1] || "e30="));
      id = String(p.sub || "");
    } catch { id = ""; }
  }
  if (!id) return json({ ok: false, reason: "no-family" }, 400);
  if (id.length > 80) return json({ ok: false, reason: "bad-family" }, 400);
  if (!rateOk(id)) return json({ ok: false, reason: "rate-limited" }, 429);

  const row = await readFamily(auth, id);
  if (!row) return json({ ok: false, reason: "forbidden-or-missing" }, 403);
  const settings = (row.settings && typeof row.settings === "object") ? row.settings : {};
  const subs: Sub[] = Array.isArray(settings.pushSubs) ? settings.pushSubs : [];
  const shaped = subs.filter((s) => s && typeof s.endpoint === "string" && s.keys && s.keys.p256dh && s.keys.auth);
  /* 알려진 푸시 서비스가 아닌 주소는 보내지 않고 건너뛴다(저장된 값은 건드리지 않는다). */
  const alive = shaped.filter((s) => isPushEndpoint(s.endpoint));
  const rejected = shaped.length - alive.length;
  if (!alive.length) return json({ ok: true, sent: 0, rejected, reason: shaped.length ? "no-valid-subscriptions" : "no-subscriptions" });

  const payload = JSON.stringify({
    title: String(input.title || base.title).slice(0, 80),
    body: String(input.body || base.body).slice(0, 200),
    url: safeUrl(input.url, base.url),
    tag: String(input.tag || base.tag).slice(0, 40),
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
      results.push({ error: "send-failed" });   /* 오류 내용은 돌려주지 않는다 */
    }
  }
  if (dead.length) await dropSubs(auth, id, settings, dead);
  return json({ ok: true, sent, failed: alive.length - sent, rejected, removed: dead.length, results });
});
