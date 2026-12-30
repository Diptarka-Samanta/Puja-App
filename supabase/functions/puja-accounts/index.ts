// Supabase Edge Function. Firebase ID tokens are checked inside this function.
// Deploy with gateway verify_jwt=false, NOT with authentication removed.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { createRemoteJWKSet, jwtVerify, SignJWT, importPKCS8 } from "npm:jose@5.10.0";
const PROJECT = "pujo-parikrama-d047a";
const ADMIN_EMAIL = "itsbaloon404@gmail.com";
// Add selected helper / co-admin emails (lowercase) here — only the admin grants helper access.
const HELPER_EMAILS = new Set<string>([]);
const SUPREME_ADMIN_AVATAR = "png:b:ad3_08";
const HELPER_AVATAR = "png:b:ad3_09";
const isAdminClaims = (c:any) => c?.email_verified === true && typeof c?.email === "string" && c.email.trim().toLowerCase() === ADMIN_EMAIL;
const isHelperClaims = (c:any) => c?.email_verified === true && typeof c?.email === "string" && HELPER_EMAILS.has(c.email.trim().toLowerCase());
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const DEFAULT_AVATAR = "png:a:diya";
const PNG_AVATAR_XP = new Map<string,number>([["png:a:cat",0],["png:b:trishul",250],["png:b:chakra",250],["png:b:gada",250],["png:b:bow",250],["png:b:sword",250],["png:g:vajra",500],["png:g:parashu",500],["png:b:spear",250],["png:a:diya",0],["png:a:lotus",0],["png:a:shankha",0],["png:b:damaru",250],["png:b:veena",250],["png:a:bell",0],["png:b:kalash",250],["png:g:crown",500],["png:b:rudraksha",250],["png:a:tulsi",0],["png:b:temple",250],["png:b:ratha",250],["png:a:dhak",0],["png:a:alpana",0],["png:b:dhunuchi",250],["png:g:shankha_sound",500],["png:r:durga",1000],["png:r:kali",1000],["png:r:ganesha",1000],["png:r:shiva",1000],["png:r:krishna",1000],["png:r:lakshmi",1000],["png:r:saraswati",1000],["png:r:jagannath",1000],["png:g:hanuman",500],["png:r:rama",1000],["png:r:radha",1000],["png:g:kartik",500],["png:g:lion",500],["png:g:tiger",500],["png:b:owl",250],["png:a:peacock",0],["png:a:mouse",0],["png:g:nandi",500],["png:g:swan",500],["png:g:garuda",500],["png:g:makara",500],["png:g:cobra",500],["png:g:elephant",500],["png:g:horse",500],["png:b:dog",250],["png:a:ad3_01",0],["png:a:ad3_02",0],["png:a:ad3_03",0],["png:a:ad3_04",0],["png:a:ad3_05",0],["png:b:ad3_06",250],["png:b:ad3_07",250],["png:b:ad3_08",0],["png:b:ad3_09",250],["png:b:ad3_10",250],["png:b:ad3_11",250],["png:b:ad3_12",250],["png:g:ad3_13",500],["png:g:ad3_14",500],["png:g:ad3_15",500],["png:g:ad3_16",500],["png:g:ad3_17",500],["png:g:ad3_18",500],["png:g:ad3_19",500],["png:g:ad3_20",500],["png:r:ad3_21",1000],["png:r:ad3_22",1000],["png:r:ad3_23",1000],["png:r:ad3_24",1000],["png:r:ad3_25",1000]]);
const FRAME_XP = new Map<string,number>([["bronze",0],["silver",250],["gold",500],["emerald",1000],["amethyst",2500],["diamond",5000]]);
function frameRequiredXP(value: unknown): number | null {
  return value === "" ? 0 : typeof value === "string" ? FRAME_XP.get(value) ?? null : null;
}
function publicFrame(value: unknown): string { return typeof value === "string" && FRAME_XP.has(value) ? value : ""; }
function avatarRequiredXP(value: unknown): number | null {
  if(typeof value!=="string")return null;
  return PNG_AVATAR_XP.has(value) ? PNG_AVATAR_XP.get(value)! : null;
}
function googlePhoto(value: unknown): string | null {
  if(typeof value!=="string"||value.length>1024)return null;
  try{const u=new URL(value);return u.protocol==="https:"&&/^lh[0-9]+\.googleusercontent\.com$/.test(u.hostname)&&!u.username&&!u.password&&!u.port?value:null;}catch{return null;}
}
function privateJpeg(value: unknown): value is string {
  if(typeof value!=="string"||value.length>52000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
  // Check the actual JPEG dimensions, not just its asserted MIME type.
  try {
    const raw=atob(value.slice("data:image/jpeg;base64,".length));
    if(raw.charCodeAt(0)!==255||raw.charCodeAt(1)!==216||raw.charCodeAt(raw.length-2)!==255||raw.charCodeAt(raw.length-1)!==217)return false;
    for(let i=2;i+4<raw.length;){
      if(raw.charCodeAt(i++)!==255)return false;
      while(raw.charCodeAt(i)===255)i++;
      const marker=raw.charCodeAt(i++);if(marker===218||marker===217)return false;
      const len=(raw.charCodeAt(i)<<8)|raw.charCodeAt(i+1);
      if(len<2||i+len>raw.length)return false;
      if([192,193,194].includes(marker)){
        if(len<8)return false;
        const h=(raw.charCodeAt(i+3)<<8)|raw.charCodeAt(i+4);
        const w=(raw.charCodeAt(i+5)<<8)|raw.charCodeAt(i+6);
        return w>0&&h>0&&w<=160&&h<=160;
      }
      i+=len;
    }
  }catch{}
  return false;
}
function publicAvatar(value: unknown): string {
  return typeof value === "string" && PNG_AVATAR_XP.has(value) ? value : DEFAULT_AVATAR;
}
const REWARDS: Record<string,number> = {new:50,photo:15,edit:20,crowd:10,queue:10,review:5,duplicate:20};
const cors = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods":"POST, OPTIONS", "Cache-Control":"no-store" };
const out = (data: unknown, status=200) => new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const text = (v:unknown,n=150) => typeof v==="string" ? v.replace(/[<>"'&`\\\u0000-\u001f\u007f]/g," ").trim().slice(0,n) : "";
const validId = (v: unknown,n=140) => typeof v==="string" && v.length<=n && /^[A-Za-z0-9_-]+$/.test(v);
const validEmail = (v: unknown) => typeof v==="string" && v.trim().length<=160 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const normEmail = (v: string) => v.trim().toLowerCase();
const toHex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toHex(new Uint8Array(buf));
}
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function generateOtpCode(): string {
  const arr = new Uint32Array(1);
  const limit = 4294000000;
  let n = 0;
  do { crypto.getRandomValues(arr); n = arr[0]; } while (n >= limit);
  return String(n % 1000000).padStart(6, "0");
}
function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}
async function sendResetEmail(email: string, resetUrl: string): Promise<{ok:boolean;error?:string;status?:number}> {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  const senderEmail = Deno.env.get("BREVO_SENDER_EMAIL");
  if (!apiKey || !senderEmail) {
    return { ok: false, status: 503, error: "Email service is not configured yet. Add BREVO_API_KEY and BREVO_SENDER_EMAIL to Supabase Edge Function secrets." };
  }
  const senderName = Deno.env.get("BREVO_SENDER_NAME") || "Pandal Hopper";
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email }],
      subject: "Reset your Pandal Hopper password",
      textContent: `Namaskar,\n\nWe received a request to reset your Pandal Hopper password.\n\nOpen this link to choose a new password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
      htmlContent: `<div style="margin:0;padding:28px 16px;background:#070d22;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:500px;margin:0 auto;border-radius:20px;overflow:hidden;border:2px solid #e7b54a;background:#1a0710;box-shadow:0 18px 46px rgba(0,0,0,0.55)">
    <tr>
      <td style="padding:26px 24px 20px;text-align:center;background:linear-gradient(135deg,#991b1b 0%,#5f0a13 100%);border-bottom:2px solid #f2c155">
        <div style="font-size:34px;line-height:1;margin-bottom:8px">🪔</div>
        <div style="font-family:Georgia,serif;font-size:26px;font-weight:700;letter-spacing:0.6px;color:#ffe49c;margin:0">Pandal Hopper</div>
        <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#f7d58b;opacity:0.9;margin-top:6px">Durga Puja Pandal Explorer &amp; Location Mapper</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 26px 24px;color:#fff4dc;background:radial-gradient(ellipse at top,#2b0916 0%,#12050d 100%);text-align:center">
        <p style="margin:0 0 12px;font-size:17px;color:#ffe49c">Namaskar,</p>
        <p style="margin:0 0 22px;font-size:14px;line-height:1.55;color:#f3dfc4">We received a request to reset the password for your Pandal Hopper account (<strong style="color:#ffe49c">${email}</strong>).</p>
        <div style="margin:24px 0">
          <a href="${resetUrl}" style="display:inline-block;padding:14px 30px;border-radius:12px;background:linear-gradient(135deg,#ffe799 0%,#f5b942 60%,#d98d1e 100%);color:#36080d;font-size:15px;font-weight:800;text-decoration:none;letter-spacing:0.3px;box-shadow:0 8px 22px rgba(245,185,66,0.35)">Reset My Password</a>
        </div>
        <p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:#d6bea1">If the button doesn’t open, copy and paste this link:<br><span style="color:#f7cf73;word-break:break-all">${resetUrl}</span></p>
        <p style="margin:16px 0 0;font-size:12px;color:#b89c82">If you didn’t ask to reset your password, you can safely ignore this email.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 20px;text-align:center;background:#0d040a;border-top:1px solid rgba(242,193,85,0.35);font-size:11.5px;letter-spacing:1px;color:#d9b567">
        Explore &nbsp;•&nbsp; Navigate &nbsp;•&nbsp; Mark &nbsp;•&nbsp; Share
      </td>
    </tr>
  </table>
</div>`
    })
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("Brevo reset email failed", res.status, errText.slice(0, 300));
    return { ok: false, status: 502, error: "Could not send password reset email right now." };
  }
  return { ok: true };
}
async function generateFirebaseResetUrl(email: string): Promise<string | null> {
  const accessToken = await getFirebaseAccessToken();
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:sendOobCode`, {
    method: "POST",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({ requestType: "PASSWORD_RESET", email, returnOobLink: true })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = data?.error?.message || "";
    if (code.includes("EMAIL_NOT_FOUND")) return null;
    console.error("Firebase reset link failed", res.status, code);
    throw Object.assign(Error("Could not generate password reset link right now."), { status: 502 });
  }
  if (!data.oobLink) return null;
  try {
    const oobCode = new URL(data.oobLink).searchParams.get("oobCode");
    if (!oobCode) return null;
    return `https://diptarka-samanta.github.io/Puja-App/reset-password.html?mode=resetPassword&oobCode=${encodeURIComponent(oobCode)}`;
  } catch {
    return null;
  }
}
async function sendOtpEmail(email: string, code: string, displayName: string): Promise<{ok:boolean;error?:string;status?:number}> {
  const apiKey = Deno.env.get("BREVO_API_KEY");
  const senderEmail = Deno.env.get("BREVO_SENDER_EMAIL");
  if (!apiKey || !senderEmail) {
    return { ok: false, status: 503, error: "Email OTP service is not configured yet. Add BREVO_API_KEY and BREVO_SENDER_EMAIL to Supabase Edge Function secrets." };
  }
  const senderName = Deno.env.get("BREVO_SENDER_NAME") || "Pandal Hopper";
  const safeName = text(displayName, 48) || "Puja Hopper";
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email, name: safeName }],
      subject: `Your Pandal Hopper verification code: ${code}`,
      textContent: `Namaskar ${safeName},\n\nYour email verification code for Pandal Hopper is:\n\n${code}\n\nEnter this code to continue creating your account and set your password. This code expires in 10 minutes.\n\nIf you did not request this, you can safely ignore this email.`,
      htmlContent: `<div style="margin:0;padding:28px 16px;background:#070d22;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:500px;margin:0 auto;border-radius:20px;overflow:hidden;border:2px solid #e7b54a;background:#1a0710;box-shadow:0 18px 46px rgba(0,0,0,0.55)">
    <tr>
      <td style="padding:26px 24px 20px;text-align:center;background:linear-gradient(135deg,#991b1b 0%,#5f0a13 100%);border-bottom:2px solid #f2c155">
        <div style="font-size:34px;line-height:1;margin-bottom:8px">🪔</div>
        <div style="font-family:Georgia,serif;font-size:26px;font-weight:700;letter-spacing:0.6px;color:#ffe49c;margin:0">Pandal Hopper</div>
        <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#f7d58b;opacity:0.9;margin-top:6px">Durga Puja Pandal Explorer &amp; Location Mapper</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 26px 24px;color:#fff4dc;background:radial-gradient(ellipse at top,#2b0916 0%,#12050d 100%)">
        <p style="margin:0 0 12px;font-size:16px;color:#ffe49c">Namaskar <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.55;color:#f3dfc4">Enter this 6-digit verification code to confirm your email address and unlock the password step for your Pandal Hopper account:</p>
        <div style="margin:22px 0;padding:18px 14px;background:linear-gradient(135deg,#5a0c16 0%,#3a050c 100%);border:2px solid #f2c155;border-radius:14px;text-align:center">
          <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#f7cf73;margin-bottom:8px">Verification Code</div>
          <div style="font-size:34px;font-weight:800;letter-spacing:10px;color:#fff2bd;font-family:'Courier New',monospace;padding-left:10px">${code}</div>
        </div>
        <p style="margin:18px 0 0;font-size:12.5px;line-height:1.5;color:#d6bea1;text-align:center">This code expires in <strong style="color:#ffe49c">10 minutes</strong>.<br>If you didn’t request this, you can safely ignore this email.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 20px;text-align:center;background:#0d040a;border-top:1px solid rgba(242,193,85,0.35);font-size:11.5px;letter-spacing:1px;color:#d9b567">
        Explore &nbsp;•&nbsp; Navigate &nbsp;•&nbsp; Mark &nbsp;•&nbsp; Share
      </td>
    </tr>
  </table>
</div>`
    })
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("Brevo email failed", res.status, errText.slice(0, 300));
    let detail = "";
    try { detail = text(JSON.parse(errText)?.message, 180); } catch {}
    if (res.status === 401) {
      return { ok: false, status: 502, error: "Brevo rejected the API key. Double-check BREVO_API_KEY in Supabase Secrets." };
    }
    return { ok: false, status: 502, error: detail ? `Email delivery failed: ${detail}` : "Could not send verification email. Check BREVO_API_KEY and BREVO_SENDER_EMAIL settings." };
  }
  return { ok: true };
}
async function getFirebaseAccessToken(): Promise<string> {
  const raw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!raw) throw Object.assign(Error("Account creation service is not configured yet. Add FIREBASE_SERVICE_ACCOUNT_JSON to Supabase Edge Function secrets."), { status: 503 });
  let sa: any;
  try { sa = JSON.parse(raw); } catch { throw Object.assign(Error("Invalid FIREBASE_SERVICE_ACCOUNT_JSON secret."), { status: 503 }); }
  if (!sa?.client_email || !sa?.private_key) throw Object.assign(Error("FIREBASE_SERVICE_ACCOUNT_JSON is missing client_email or private_key."), { status: 503 });
  const key = await importPKCS8(sa.private_key, "RS256");
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/identitytoolkit" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    console.error("Google OAuth token exchange failed", res.status);
    throw Object.assign(Error("Could not authenticate with Firebase Admin service."), { status: 502 });
  }
  return data.access_token;
}
async function createFirebaseUser(email: string, password: string, displayName: string): Promise<string> {
  const accessToken = await getFirebaseAccessToken();
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`, {
    method: "POST",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, displayName, emailVerified: true })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = data?.error?.message || "";
    if (code.includes("EMAIL_EXISTS")) throw Object.assign(Error("An account with this email already exists. Switch to Sign in or reset your password."), { status: 409 });
    if (code.includes("CONFIGURATION_NOT_FOUND")) throw Object.assign(Error("Firebase Authentication is not enabled yet. Open Firebase Console → Authentication → Get started, and enable Email/Password."), { status: 503 });
    if (code.includes("WEAK_PASSWORD")) throw Object.assign(Error("Choose a stronger password (at least 8 characters)."), { status: 400 });
    if (code.includes("INVALID_EMAIL")) throw Object.assign(Error("Enter a valid email address."), { status: 400 });
    console.error("Firebase createUser failed", res.status, code);
    throw Object.assign(Error("Could not create account right now. Check Firebase Authentication settings."), { status: 502 });
  }
  if (!data.localId) throw Object.assign(Error("Firebase did not return a user ID."), { status: 502 });
  return data.localId;
}
const profileOut = (p:any, googlePicture:string|null=null) => ({uid:p.uid,displayName:p.display_name,avatar:p.avatar,avatarFrame:publicFrame(p.avatar_frame),googlePicture});
const receiptOut = (r:any) => ({id:r.submission_id,uid:r.uid,type:r.contribution_type,targetId:r.pandal_id,targetName:r.target_name,status:r.status,points:r.points,createdAt:{seconds:Math.floor(Date.parse(r.created_at)/1000)||0}});
const required = (r:any) => { if(r.error) throw Error("Database operation failed"); return r.data; };
Deno.serve(async (req) => {
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST")return out({error:"POST required"},405);
  try {
    if(Number(req.headers.get("content-length")||0)>150000)return out({error:"Request too large"},413);
    const raw=await req.text(); if(raw.length>150000)return out({error:"Request too large"},413);
    let body:any; try{body=JSON.parse(raw);}catch{return out({error:"Invalid JSON"},400);}
    if(!body||typeof body!=="object")return out({error:"Invalid request"},400);
    const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}"))[0] as string;
    const db=createClient(Deno.env.get("SUPABASE_URL")!,secret,{auth:{persistSession:false,autoRefreshToken:false}});
    // Only public nicknames, avatar and approved XP are visible on leaderboard.
    if(body.action==="leaderboard"){
      const rows=required(await db.from("puja_leaderboard").select("display_name,avatar,xp,approved,avatar_frame").order("xp",{ascending:false}).limit(50));
      return out({rows:rows.map((r:any)=>({displayName:r.display_name,avatar:publicAvatar(r.avatar),avatarFrame:publicFrame(r.avatar_frame),xp:Number(r.xp),approved:Number(r.approved)}))});
    }
    // Send branded Puja-themed password reset email via Brevo (no Firebase template needed).
    if(body.action==="send-reset"){
      if(!validEmail(body.email))return out({error:"Enter a valid email address."},400);
      const email=normEmail(body.email);
      const resetUrl=await generateFirebaseResetUrl(email);
      if(!resetUrl)return out({ok:true});
      const sent=await sendResetEmail(email,resetUrl);
      if(!sent.ok)return out({error:sent.error||"Could not send reset email."},sent.status||502);
      return out({ok:true});
    }
    // Step 1: Send 6-digit email verification code (no password yet).
    if(body.action==="send-otp"){
      if(!validEmail(body.email))return out({error:"Enter a valid email address."},400);
      const email=normEmail(body.email);
      const displayName=text(body.displayName,48);
      if(!displayName)return out({error:"Enter your display name first."},400);
      const existing=required(await db.from("email_otps").select("last_sent_at").eq("email",email).maybeSingle());
      if(existing?.last_sent_at){
        const elapsed=Date.now()-Date.parse(existing.last_sent_at);
        if(Number.isFinite(elapsed)&&elapsed<45000){
          const wait=Math.ceil((45000-elapsed)/1000);
          return out({error:`Please wait ${wait}s before requesting another code.`},429);
        }
      }
      const code=generateOtpCode();
      const salt=toHex(crypto.getRandomValues(new Uint8Array(16)));
      const codeHash=await sha256Hex(`${salt}:${email}:${code}`);
      const now=new Date();
      const expiresAt=new Date(now.getTime()+10*60*1000).toISOString();
      const sent=await sendOtpEmail(email,code,displayName);
      if(!sent.ok)return out({error:sent.error||"Could not send verification email."},sent.status||502);
      required(await db.from("email_otps").upsert({
        email,
        display_name:displayName,
        code_hash:codeHash,
        code_salt:salt,
        expires_at:expiresAt,
        attempts:0,
        verified_token_hash:null,
        verified_expires_at:null,
        last_sent_at:now.toISOString()
      },{onConflict:"email"}));
      return out({ok:true,email,expiresInSeconds:600});
    }
    // Step 2: Verify the 6-digit code and return a short-lived token to unlock the password step.
    if(body.action==="verify-otp"){
      if(!validEmail(body.email))return out({error:"Enter a valid email address."},400);
      const email=normEmail(body.email);
      const code=typeof body.code==="string"?body.code.trim():"";
      if(!/^\d{6}$/.test(code))return out({error:"Enter the 6-digit code sent to your email."},400);
      const row=required(await db.from("email_otps").select("*").eq("email",email).maybeSingle());
      if(!row)return out({error:"No active verification code found. Request a new code."},400);
      if(Date.parse(row.expires_at)<=Date.now())return out({error:"This code has expired. Request a new code."},400);
      if(row.attempts>=5)return out({error:"Too many incorrect attempts. Request a new code."},429);
      const expected=await sha256Hex(`${row.code_salt}:${email}:${code}`);
      if(!safeEqual(expected,row.code_hash)){
        await db.from("email_otps").update({attempts:row.attempts+1}).eq("email",email);
        const left=Math.max(0,4-row.attempts);
        return out({error:left>0?`Invalid code. ${left} attempt${left===1?"":"s"} remaining.`:"Too many incorrect attempts. Request a new code."},400);
      }
      const verificationToken=generateToken();
      const tokenHash=await sha256Hex(`${row.code_salt}:${email}:token:${verificationToken}`);
      const verifiedExpiresAt=new Date(Date.now()+15*60*1000).toISOString();
      required(await db.from("email_otps").update({
        verified_token_hash:tokenHash,
        verified_expires_at:verifiedExpiresAt
      }).eq("email",email));
      return out({ok:true,verificationToken,displayName:row.display_name});
    }
    // Step 3: Create the verified Firebase Auth user using the password + proof token.
    if(body.action==="complete-signup"){
      if(!validEmail(body.email))return out({error:"Enter a valid email address."},400);
      const email=normEmail(body.email);
      const verificationToken=typeof body.verificationToken==="string"?body.verificationToken.trim():"";
      const password=typeof body.password==="string"?body.password:"";
      if(!verificationToken||verificationToken.length<32)return out({error:"Verify your email code before setting a password."},400);
      if(password.length<8||password.length>128)return out({error:"Password must be between 8 and 128 characters."},400);
      const row=required(await db.from("email_otps").select("*").eq("email",email).maybeSingle());
      if(!row||!row.verified_token_hash||!row.verified_expires_at)return out({error:"Verify your email code first."},400);
      if(Date.parse(row.verified_expires_at)<=Date.now())return out({error:"Verification expired. Request a new code."},400);
      const expectedTokenHash=await sha256Hex(`${row.code_salt}:${email}:token:${verificationToken}`);
      if(!safeEqual(expectedTokenHash,row.verified_token_hash))return out({error:"Invalid verification session. Start again."},400);
      let uid:string;
      try {
        uid=await createFirebaseUser(email,password,row.display_name||"Puja Hopper");
      } catch(err:any) {
        return out({error:err?.message||"Could not create account."},err?.status||502);
      }
      await db.from("email_otps").delete().eq("email",email);
      await db.from("profiles").upsert({uid,display_name:text(row.display_name,48)||"Puja Hopper",avatar:"png:a:diya"},{onConflict:"uid",ignoreDuplicates:true});
      return out({ok:true,uid,email,displayName:row.display_name});
    }
    const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if(!token)return out({error:"Firebase login required"},401);
    let claims:any;
    try {
      ({payload:claims}=await jwtVerify(token,JWKS,{algorithms:["RS256"],issuer:"https://securetoken.google.com/"+PROJECT,audience:PROJECT,requiredClaims:["sub","iat","exp","auth_time"]}));
      const now=Math.floor(Date.now()/1000);
      if(!validId(claims.sub,128)||claims.email_verified!==true||typeof claims.auth_time!=="number"||claims.auth_time>now+10||typeof claims.iat!=="number"||claims.iat>now+10)throw Error("Invalid token");
    } catch {return out({error:"Verified Firebase account required"},401);}
    const uid=claims.sub;
    const googlePicture=claims.firebase?.sign_in_provider==="google.com"?googlePhoto(claims.picture):null;
    if(body.action==="session"){
      const existing=required(await db.from("profiles").select("*").eq("uid",uid).maybeSingle());
      if(!existing)required(await db.from("profiles").upsert({uid,display_name:text(claims.name,48)||"Puja Hopper",avatar:isAdminClaims(claims)?SUPREME_ADMIN_AVATAR:"png:a:diya"},{onConflict:"uid",ignoreDuplicates:true}));
      else if(isAdminClaims(claims)&&(!existing.avatar||existing.avatar==="png:a:diya"))await db.from("profiles").update({avatar:SUPREME_ADMIN_AVATAR}).eq("uid",uid);
      const [p,plans,stats,receipts]=await Promise.all([
        db.from("profiles").select("*").eq("uid",uid).single(),
        db.from("plans").select("items").eq("uid",uid).maybeSingle(),
        db.from("puja_leaderboard").select("xp,approved").eq("uid",uid).maybeSingle(),
        db.from("receipts").select("*").eq("uid",uid).order("created_at",{ascending:false}).limit(100)
      ]);
      return out({profile:profileOut(required(p),googlePicture),plans:required(plans)?.items||[],stats:required(stats)||{xp:0,approved:0},receipts:required(receipts).map(receiptOut)});
    }
    if(body.action==="profile"){
      const name=text(body.displayName,48);
      if(!name)return out({error:"Invalid display name"},400);
      let avatar=body.avatar;
      if(avatar===SUPREME_ADMIN_AVATAR && !isAdminClaims(claims)){
        return out({error:"Supreme Admin avatar is reserved strictly for the administrator."},403);
      }
      if(avatar===HELPER_AVATAR && !isAdminClaims(claims) && !isHelperClaims(claims)){
        return out({error:"Special Helper avatar is only available to admin-approved helpers."},403);
      }
      const requiredXP=avatarRequiredXP(avatar);
      if(requiredXP!==null && !isAdminClaims(claims)){
        const row=required(await db.from("puja_leaderboard").select("xp").eq("uid",uid).maybeSingle());
        if(Number(row?.xp||0)<requiredXP)return out({error:"Earn more approved contribution XP to unlock this emblem."},403);
      }else if(requiredXP===null && avatar==="google"){
        if(!googlePicture)return out({error:"Sign in with Google to select its photo."},400);
        avatar=googlePicture;
      }else if(requiredXP===null && googlePhoto(avatar)){
        const existing=required(await db.from("profiles").select("avatar").eq("uid",uid).single());
        if(existing.avatar!==avatar)return out({error:"Select the Google photo from your own verified account."},400);
      }else if(requiredXP===null && !privateJpeg(avatar)){
        return out({error:"Invalid profile avatar. Choose one of the custom avatars or upload a photo."},400);
      }
      const update: Record<string,unknown>={display_name:name,avatar};
      if(Object.hasOwn(body,"avatarFrame")){
        const frameXP=frameRequiredXP(body.avatarFrame);
        if(frameXP===null)return out({error:"Invalid avatar frame."},400);
        if(frameXP>0 && !isAdminClaims(claims)){
          const row=required(await db.from("puja_leaderboard").select("xp").eq("uid",uid).maybeSingle());
          if(Number(row?.xp||0)<frameXP)return out({error:"Earn more approved contribution XP to unlock this frame."},403);
        }
        update.avatar_frame=body.avatarFrame;
      }
      const p=required(await db.from("profiles").update(update).eq("uid",uid).select().single());
      return out({profile:profileOut(p,googlePicture)});
    }
    if(body.action==="plans"){
      if(!Array.isArray(body.items)||body.items.length>200)return out({error:"Invalid itinerary"},400);
      const items=body.items.map((p:any)=>({id:p?.id,pandalId:p?.pandalId,time:text(p?.time,80),date:text(p?.date,30),completed:p?.completed===true}));
      if(items.some((p:any)=>!validId(p.id)||!validId(p.pandalId)))return out({error:"Invalid itinerary IDs"},400);
      required(await db.from("plans").upsert({uid,items,updated_at:new Date().toISOString()},{onConflict:"uid"}));return out({ok:true});
    }
    if(body.action==="moderation-profile"){
      if(!isAdminClaims(claims))return out({error:"Administrator required"},403);
      if(!validId(body.uid,128))return out({error:"Invalid contributor"},400);
      const p=required(await db.from("profiles").select("*").eq("uid",body.uid).maybeSingle());
      return out({profile:p?profileOut(p):null});
    }
    if(body.action==="award-live"){
      const targetId=body.targetId,type=body.type;
      if(!validId(targetId,140)||!Object.hasOwn(REWARDS,type)||type==="duplicate")return out({error:"Invalid contribution"},400);
      // Verify the live spot directly in Firestore using the user's verified Firebase token.
      const response=await fetch("https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents/pandals/"+encodeURIComponent(targetId),{headers:{Authorization:"Bearer "+token}});
      if(!response.ok)return out({error:"Could not verify live Firestore location"},409);
      const fields=(await response.json()).fields||{};
      const val=(key:string)=>fields?.[key]?.stringValue||"";
      if(type==="new" && val("contributorUid")!==uid)return out({error:"Only the creator can claim XP for marking this spot"},403);
      const date=new Date().toISOString().slice(0,10);
      // Deterministic receipt ID prevents duplicate XP rewards for the same action.
      const submissionId=type==="new"||type==="review"?`live_${uid}_${type}_${targetId}`:type==="photo"&&validId(body.submissionId,180)?`live_${uid}_photo_${body.submissionId}`:`live_${uid}_${type}_${targetId}_${date}`;
      // Ensure profile exists before inserting receipt (FK constraint).
      await db.from("profiles").upsert({uid,display_name:text(claims.name,48)||"Puja Hopper",avatar:DEFAULT_AVATAR},{onConflict:"uid",ignoreDuplicates:true});
      const row={submission_id:submissionId,uid,contribution_type:type,pandal_id:targetId,target_name:text(val("name"),150)||targetId,status:"approved",points:REWARDS[type]};
      required(await db.from("receipts").upsert(row,{onConflict:"submission_id",ignoreDuplicates:true}));
      const [receiptRes,statsRes]=await Promise.all([
        db.from("receipts").select("*").eq("submission_id",submissionId).single(),
        db.from("puja_leaderboard").select("xp,approved").eq("uid",uid).maybeSingle()
      ]);
      return out({ok:true,receipt:receiptOut(required(receiptRes)),stats:required(statsRes)||{xp:0,approved:0}});
    }
    if(body.action==="receipt"){
      if(!isAdminClaims(claims))return out({error:"Administrator required"},403);
      if(!validId(body.submissionId,400))return out({error:"Invalid submission ID"},400);
      // Never trust a browser's requested points: re-read the moderated submission
      // from Firestore with the administrator's verified Firebase token.
      const response=await fetch("https://firestore.googleapis.com/v1/projects/"+PROJECT+"/databases/(default)/documents/submissions/"+encodeURIComponent(body.submissionId),{headers:{Authorization:"Bearer "+token}});
      if(!response.ok)return out({error:"Could not verify approved Firestore submission"},409);
      const fields=(await response.json()).fields;
      const val=(key:string)=>fields?.[key]?.stringValue;
      const targetUid=val("uid"),type=val("type"),targetId=val("targetId"),status=val("status");
      if(!validId(targetUid,128)||!validId(targetId)||!Object.hasOwn(REWARDS,type)||!["approved","rejected"].includes(status))return out({error:"Submission has not been moderated"},409);
      const row={submission_id:body.submissionId,uid:targetUid,contribution_type:type,pandal_id:targetId,target_name:text(val("targetName")),status,points:status==="approved"?REWARDS[type]:0};
      required(await db.from("receipts").upsert(row,{onConflict:"submission_id",ignoreDuplicates:true}));
      const existing=required(await db.from("receipts").select("*").eq("submission_id",row.submission_id).single());
      if(existing.uid!==row.uid||existing.status!==row.status||existing.points!==row.points)return out({error:"Receipt conflict; contact administrator"},409);
      return out({receipt:receiptOut(existing)});
    }
    return out({error:"Unknown operation"},400);
  } catch(e){ console.error("Puja account operation failed",e instanceof Error?e.message:"error");return out({error:"Account service unavailable. Check database setup."},500); }
});

