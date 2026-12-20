import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import type { StoredReport, Store, Reply, ReportStatus } from './types'
import { VERSION } from './version'

export interface HandlerOptions {
  /** CORS origin to allow. Defaults to '*' (any). Restrict for production. */
  cors?: string
  /** Optional shared secret. When set, POST requires it (Bearer or `x-overbug-token`). */
  token?: string
  /** Optional admin secret for triage/reply/admin-console. When unset, admin is open. */
  adminToken?: string
  /** Max POSTs per minute per IP. Defaults to 30; set 0 to disable. */
  rateLimitPerMinute?: number
  /** Optional widget bundle (JS) to serve at GET /widget.js. */
  widgetBundle?: string
  /** Optional webhook URL: on every accepted new report we fire-and-forget a
   *  JSON summary. Unset (default) = zero overhead. */
  webhookUrl?: string
}

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } as const
const VALID_STATUS: ReportStatus[] = ['open', 'reviewed', 'resolved']

async function readBody(req: import('node:http').IncomingMessage, cap = 8 * 1024 * 1024): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > cap) throw new Error('body too large')
    chunks.push(chunk as Buffer)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function clientIp(req: import('node:http').IncomingMessage): string {
  // Trust only the socket peer address for rate limiting. X-Forwarded-For is
  // client-supplied and trivially spoofed, so trusting it would let an
  // attacker rotate the header to bypass per-IP limits.
  return req.socket?.remoteAddress ?? 'unknown'
}

/** Extract the form fields from an untrusted payload, defensively. */
function payloadSummary(payload: unknown): { message: string; type: string; severity: string; title: string | null; email: string | null; page: string | null } {
  const p = (payload ?? {}) as Record<string, unknown>
  const str = (v: unknown, max = 5000) => (typeof v === 'string' ? v.slice(0, max) : '')
  return {
    message: str(p.message),
    type: str(p.type, 32) || 'general',
    severity: str(p.severity, 16) || 'medium',
    title: typeof p.title === 'string' ? p.title.slice(0, 160) : null,
    email: typeof p.email === 'string' ? p.email.slice(0, 254) : null,
    page: p.page && typeof p.page === 'object' ? str((p.page as Record<string, unknown>).path, 500) : null,
  }
}

/** Normalize message text: lowercase, strip punctuation/whitespace, cap. */
function normalizeMessage(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 200)
}

/** Stable per-report signature for duplicate/regression grouping. Derived from
 *  the element fingerprint selector (falling back to id / tag) plus the
 *  normalized message, so two reports pointing at the same element with the
 *  same message group together. */
function reportSignature(report: StoredReport): string {
  const p = (report.payload ?? {}) as Record<string, unknown>
  const fp = (typeof p.fingerprint === 'object' && p.fingerprint ? p.fingerprint : {}) as Record<string, unknown>
  const key =
    (typeof fp.selector === 'string' && fp.selector) ||
    (typeof fp.id === 'string' && fp.id) ||
    (typeof fp.tag === 'string' && fp.tag) ||
    ''
  const message = payloadSummary(p).message
  return `${key}|${normalizeMessage(message)}`
}

function adminHtml(): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Overbug</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}body{font-family:system-ui,-apple-system,sans-serif;color:#18181b;background:#fafafa;height:100vh;display:flex;flex-direction:column}
header{display:flex;align-items:center;gap:12px;padding:12px 16px;background:#fff;border-bottom:1px solid #e4e4e7}
header h1{font-size:15px;font-weight:700}
#bulk{display:none;align-items:center;gap:8px;margin-left:auto}
#bulk span{font-size:12px;color:#71717a}
#bulk button{font:inherit;font-size:12px;font-weight:600;padding:6px 12px;border-radius:8px;border:1px solid #d4d4d8;background:#fff;cursor:pointer}
#bulk button.primary{background:#18181b;color:#fff;border-color:#18181b}
#kbd{display:flex;gap:10px;align-items:center;margin-left:8px}
#kbd b{font-size:10px;font-weight:700;color:#52525b;background:#f4f4f5;border-radius:4px;padding:1px 5px}
#kbd span{font-size:11px;color:#71717a}
#drift{display:none;padding:8px 16px;font-size:12px;color:#7c2d12;background:#ffedd5;border-bottom:1px solid #fed7aa}
#board{flex:1;display:flex;gap:12px;padding:16px;overflow:hidden}
.col{flex:1;display:flex;flex-direction:column;background:#fff;border:1px solid #e4e4e7;border-radius:12px;min-width:0}
.col-head{padding:10px 14px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#71717a;border-bottom:1px solid #f0f0f0;display:flex;align-items:center;gap:6px}
.count{background:#f4f4f5;border-radius:999px;padding:1px 8px;font-size:11px}
.col-body{flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px}
.card{position:relative;padding:10px 12px;border:1px solid #e4e4e7;border-radius:10px;cursor:pointer;background:#fff}
.card:hover{border-color:#c7c7cc}
.card.sel-focus{border-color:#18181b;box-shadow:0 0 0 2px rgba(24,24,27,.28)}
.card .sel{position:absolute;top:10px;right:10px}
.card-title{font-size:13px;font-weight:600;padding-right:20px}
.card-meta{display:flex;gap:8px;align-items:center;font-size:11px;color:#71717a;margin-top:4px}
.sev{font-weight:700}.type{color:#52525b}.replies{color:#2563eb}
.card-time{font-size:10px;color:#a1a1aa;margin-top:4px}
.empty{padding:20px;text-align:center;color:#a1a1aa;font-size:12px}
#detail{position:fixed;top:0;right:0;bottom:0;width:min(480px,100vw);background:#fff;border-left:1px solid #e4e4e7;box-shadow:-8px 0 32px rgba(0,0,0,.12);transform:translateX(100%);transition:transform .18s ease;display:flex;flex-direction:column;z-index:10}
#detail.open{transform:translateX(0)}
.dhead{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #e4e4e7}
.dhead h2{font-size:15px}
.dhead .close{font:inherit;font-size:13px;padding:4px 10px;border-radius:8px;border:1px solid #d4d4d8;background:#fff;cursor:pointer}
.dbody{flex:1;overflow-y:auto;padding:16px}
.meta{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;font-size:12px;color:#71717a}
.msg{white-space:pre-wrap;font-size:14px;line-height:1.5;margin-bottom:14px;background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:12px}
img.shot{max-width:100%;max-height:360px;border:1px solid #e4e4e7;border-radius:10px;margin-bottom:14px}
.section{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#71717a;margin:14px 0 6px}
.env{font-size:12px;color:#52525b;line-height:1.6}
.reply{background:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:10px 12px;margin-bottom:8px}
.reply .b{font-size:13px}.reply .m{font-size:11px;color:#a1a1aa;margin-top:2px}
.controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:14px;padding-top:14px;border-top:1px solid #e4e4e7}
select,input[type=text],textarea{font:inherit;font-size:13px;padding:8px 10px;border:1px solid #d4d4d8;border-radius:8px}
button{font:inherit;font-size:13px;font-weight:600;padding:8px 14px;border-radius:8px;border:1px solid #d4d4d8;background:#fff;cursor:pointer}
button.primary{background:#18181b;color:#fff;border-color:#18181b}
textarea{width:100%;min-height:60px;margin-top:8px}
.tpl{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.tpl button{font-size:11px;font-weight:500;padding:4px 10px;color:#52525b}
</style></head><body>
<header><h1>Overbug</h1><div id="kbd"><span><b>j/k</b> select</span><span><b>Enter</b> open</span><span><b>1/2/3</b> status</span></div><div id="bulk"><span id="bulk-n"></span><button onclick="bulk('reviewed')">Mark reviewed</button><button class="primary" onclick="bulk('resolved')">Mark resolved</button></div></header>
<div id="drift">Some reports were captured with a different widget version; they may not render exactly as captured.</div>
<div id="board"></div>
<div id="detail"><div class="dhead"><h2>Report</h2><button class="close" onclick="closeDetail()">Close</button></div><div class="dbody" id="dbody"></div></div>
<script>
const $=s=>document.querySelector(s)
const token=sessionStorage.getItem('overbug-admin-token')||prompt('Admin token')
if(token)sessionStorage.setItem('overbug-admin-token',token)
const api=(u,o={})=>fetch(u,{...o,headers:{...(o.headers||{}),...(token?{'x-overbug-admin-token':token}:{})}})
const SERVER_VERSION='${VERSION}'
let current=null
let selected=new Set()
let focusId=null
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const sevColor=s=>s==='critical'||s==='high'?'#dc2626':s==='medium'?'#d97706':'#16a34a'
function card(r){
  const s=r.payload||{}; const title=s.title||(s.message||'').slice(0,80)||'(no message)'
  return '<div class="card" data-id="'+esc(r.id)+'"><input type="checkbox" class="sel" data-id="'+esc(r.id)+'">'+
    '<div class="card-title">'+esc(title)+'</div>'+
    '<div class="card-meta"><span class="sev" style="color:'+sevColor(s.severity)+'">'+esc(s.severity||'medium')+'</span><span class="type">'+esc(s.type||'general')+'</span>'+(r.replies&&r.replies.length?'<span class="replies">'+r.replies.length+' reply</span>':'')+'</div>'+
    '<div class="card-time">'+esc((r.receivedAt||'').slice(0,16).replace('T',' '))+'</div></div>'
}
function col(status,label,reports){
  const items=reports.filter(r=>r.status===status)
  return '<div class="col" data-status="'+status+'"><div class="col-head">'+label+' <span class="count">'+items.length+'</span></div>'+
    '<div class="col-body">'+(items.length?items.map(card).join(''):'<div class="empty">None</div>')+'</div></div>'
}
function focusCard(id){
  document.querySelectorAll('.card').forEach(c=>c.classList.remove('sel-focus'))
  focusId=id||null
  if(!id)return
  const el=document.querySelector('.card[data-id="'+id+'"]')
  if(el){el.classList.add('sel-focus'); el.scrollIntoView({block:'nearest'})}
}
async function setStatus(id,status){
  await api('/api/reports/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})})
  render()
}
async function render(){
  const res=await api('/api/reports'); if(!res.ok)return; const d=await res.json(); const reports=d.reports||[]
  const drift=reports.some(r=>{const v=r.payload&&r.payload.version; return v!=null&&v!==SERVER_VERSION})
  $('#drift').style.display=drift?'block':'none'
  $('#board').innerHTML=col('open','Open',reports)+col('reviewed','Reviewed',reports)+col('resolved','Resolved',reports)
  document.querySelectorAll('.card').forEach(c=>{
    c.addEventListener('click',e=>{ if(e.target.classList.contains('sel'))return; focusCard(c.dataset.id); load(c.dataset.id) })
    c.querySelector('.sel').addEventListener('change',e=>{
      if(e.target.checked)selected.add(c.dataset.id); else selected.delete(c.dataset.id)
      $('#bulk').style.display=selected.size?'flex':'none'
      $('#bulk-n').textContent=selected.size+' selected'
    })
  })
  if(focusId&&document.querySelector('.card[data-id="'+focusId+'"]'))focusCard(focusId)
  else if(document.querySelector('.card'))focusCard(document.querySelector('.card').dataset.id)
}
document.addEventListener('keydown',e=>{
  if(e.target&&['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return
  if(e.key==='Escape'){closeDetail();return}
  const ids=[...document.querySelectorAll('.card')].map(c=>c.dataset.id)
  if(!ids.length)return
  let idx=focusId?ids.indexOf(focusId):-1
  if(e.key==='j'||e.key==='ArrowDown'){e.preventDefault(); idx=idx<0?0:Math.min(idx+1,ids.length-1); focusCard(ids[idx])}
  else if(e.key==='k'||e.key==='ArrowUp'){e.preventDefault(); idx=idx<0?ids.length-1:Math.max(idx-1,0); focusCard(ids[idx])}
  else if(e.key==='Enter'){if(focusId)load(focusId)}
  else if(e.key==='1'||e.key==='2'||e.key==='3'){if(focusId)setStatus(focusId,e.key==='1'?'open':e.key==='2'?'reviewed':'resolved')}
})
async function load(id){
  const r=await api('/api/reports/'+id); if(!r.ok)return; const d=await r.json(); current=d.report
  const s=current.payload||{}; const page=(s.page&&s.page.path)||''; const el=s.fingerprint
  $('#dbody').innerHTML='<div class="meta"><span>#'+esc(current.id)+'</span><span>'+esc(current.status)+'</span><span>'+esc(s.severity)+'</span><span>'+esc(s.type)+'</span><span>'+new Date(current.receivedAt).toLocaleString()+'</span></div>'+
    '<h2 style="font-size:16px;margin-bottom:8px">'+esc(s.title||s.message||'(no message)')+'</h2>'+
    (s.message?'<div class="msg"></div>':'')+
    (typeof s.screenshot==='string'&&/^data:image\\/(png|jpe?g|webp|gif);base64,/i.test(s.screenshot)?'<img class="shot" src="'+esc(s.screenshot)+'">':'')+
    (el?'<div class="section">Selected element</div><div class="env">'+esc(el.tag)+(el.id?'#'+esc(el.id):'')+' · '+esc(el.selector||'')+'</div>':'')+
    '<div class="section">Environment</div><div class="env">'+(page?'Page: '+esc(page)+'<br>':'')+(s.meta&&s.meta.email?'Reporter: '+esc(s.meta.email)+'<br>':'')+'</div>'+
    '<div class="section">Replies</div><div id="replies"></div>'+
    '<div class="controls"><select id="status"><option value="open">open</option><option value="reviewed">reviewed</option><option value="resolved">resolved</option></select>'+
    '<input type="text" id="comment" placeholder="Admin note (shown to reporter)">'+
    '<button class="primary" onclick="save()">Save</button></div>'+
    '<div class="section">Reply</div><textarea id="reply" placeholder="Reply to reporter..."></textarea>'+
    '<div class="tpl"><button data-tpl="Thanks for the report">Thanks</button><button data-tpl="Need more info">Need more info</button><button data-tpl="Fixed in the latest release">Fixed</button></div>'+
    '<button class="primary" style="margin-top:8px" onclick="reply()">Send reply</button>'
  $('#status').value=current.status; $('#comment').value=current.comment||''
  const msg=$('.msg'); if(msg) msg.textContent=s.message
  const reps=$('#replies'); (current.replies||[]).forEach(r=>{const d=document.createElement('div');d.className='reply';d.innerHTML='<div class="b"></div><div class="m"></div>';d.querySelector('.b').textContent=r.body;d.querySelector('.m').textContent=r.authorName+' · '+new Date(r.createdAt).toLocaleString();reps.appendChild(d)})
  $('#detail').classList.add('open')
  document.querySelectorAll('.tpl button').forEach(b=>b.addEventListener('click',()=>{$('#reply').value=b.dataset.tpl}))
}
function closeDetail(){$('#detail').classList.remove('open')}
function tpl(t){$('#reply').value=t}
async function save(){
  const body=JSON.stringify({status:$('#status').value,comment:$('#comment').value})
  await api('/api/reports/'+current.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body}); closeDetail(); render()
}
async function reply(){
  const body=JSON.stringify({body:$('#reply').value})
  await api('/api/reports/'+current.id+'/replies',{method:'POST',headers:{'Content-Type':'application/json'},body}); closeDetail(); render()
}
async function bulk(status){
  for(const id of selected){await api('/api/reports/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})})}
  selected.clear(); $('#bulk').style.display='none'; render()
}
render()
</script></body></html>`
}

/** Framework-agnostic Node request handler. Routes:
 *  POST /api/reports, GET /api/reports, GET/PATCH /api/reports/:id,
 *  POST /api/reports/:id/replies, GET /api/mine, POST /api/mine/read,
 *  GET /admin (console), GET / (redirect), GET /widget.js (bundle). */
export function createReportHandler(store: Store, opts: HandlerOptions = {}) {
  const cors = opts.cors ?? '*'
  const token = opts.token || null
  const adminToken = opts.adminToken || null
  const limit = opts.rateLimitPerMinute ?? 30
  const widgetBundle = opts.widgetBundle || null
  const webhookUrl = opts.webhookUrl || process.env.OVERBUG_WEBHOOK_URL || null
  const hits = new Map<string, number[]>()

  // Prune expired timestamps so the hits map does not grow without bound for
  // IPs that stopped sending once their window lapses. Unref'd so it never
  // holds the process open (short-lived CLIs, test fixtures).
  if (limit) {
    const sweep = setInterval(() => {
      const cutoff = Date.now() - 60_000
      for (const [ip, arr] of hits) {
        const kept = arr.filter((t) => t >= cutoff)
        if (kept.length === 0) hits.delete(ip)
        else hits.set(ip, kept)
      }
    }, 60_000)
    sweep.unref()
  }

  /** Fire-and-forget a JSON summary of a new report. Never awaited and never
   *  throws into the request path; a short timeout caps the background fetch. */
  const fireWebhook = (report: StoredReport): void => {
    if (!webhookUrl) return
    const s = payloadSummary(report.payload)
    const payload = JSON.stringify({
      id: report.id,
      message: s.message,
      type: s.type,
      severity: s.severity,
      title: s.title,
      email: s.email,
      page: s.page,
      receivedAt: report.receivedAt,
    })
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      signal: controller.signal,
    })
      .catch(() => undefined)
      .finally(() => clearTimeout(timer))
  }

  /** Constant-time comparison of a provided token against the configured
   *  secret. Uses equal-length buffers so `timingSafeEqual` applies, which
   *  otherwise throws on length mismatch. */
  const tokenMatches = (provided: string, secret: string): boolean => {
    const a = Buffer.from(provided)
    const b = Buffer.from(secret)
    return a.length === b.length && timingSafeEqual(a, b)
  }

  const headerStr = (req: import('node:http').IncomingMessage, name: string): string => {
    const v = req.headers[name]
    return typeof v === 'string' ? v : ''
  }

  const bearer = (req: import('node:http').IncomingMessage): string => {
    const auth = headerStr(req, 'authorization')
    return auth.startsWith('Bearer ') ? auth.slice('Bearer '.length) : ''
  }

  // Shared token is anti-abuse only: when unset, POSTs stay open. When set, the
  // comparison is constant-time to avoid a timing side channel on the secret.
  const authorized = (req: import('node:http').IncomingMessage): boolean => {
    if (!token) return true
    return tokenMatches(bearer(req), token) || tokenMatches(headerStr(req, 'x-overbug-token'), token)
  }

  // Admin auth fails CLOSED: admin read/triage/reply routes require
  // OVERBUG_ADMIN_TOKEN. Header-only (Bearer / x-overbug-admin-token), never a
  // query-param token, and compared in constant time.
  const adminAuthorized = (req: import('node:http').IncomingMessage): boolean => {
    if (!adminToken) return false
    return tokenMatches(bearer(req), adminToken) || tokenMatches(headerStr(req, 'x-overbug-admin-token'), adminToken)
  }

  /** Record a hit for `ip` and return the number of seconds the client should
   *  back off (0 = not rate limited). Retry-After is derived from the oldest
   *  in-window timestamp so it reflects when the next slot actually frees up,
   *  clamped to a sane 1..60s range. */
  const overLimit = (ip: string): number => {
    if (!limit) return 0
    const now = Date.now()
    const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000)
    arr.push(now)
    hits.set(ip, arr)
    if (arr.length <= limit) return 0
    // arr is ordered ascending (timestamps always increase), so arr[0] is the
    // oldest entry still inside the trailing window.
    const oldest = arr[0]!
    return Math.min(60, Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000)))
  }

  const json = (res: import('node:http').ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, JSON_HEADERS)
    res.end(JSON.stringify(body))
  }

  return async (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')

    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname
    const method = req.method ?? 'GET'

    // Wildcard CORS only on the public submit/threads/widget endpoints. Admin
    // read/triage endpoints never send Access-Control-Allow-Origin, so a
    // hostile cross-origin page cannot read admin data or drive triage.
    const corsPublic =
      method === 'OPTIONS'
        ? path === '/api/reports' || path === '/api/mine' || path === '/widget.js'
        : (method === 'POST' && path === '/api/reports') ||
          (method === 'GET' && path === '/api/mine') ||
          (method === 'GET' && path === '/widget.js')

    if (corsPublic) {
      res.setHeader('Access-Control-Allow-Origin', cors)
      res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Overbug-Token')
    }

    if (method === 'OPTIONS') { res.writeHead(204); res.end(); return }

    // widget bundle
    if (method === 'GET' && path === '/widget.js') {
      if (!widgetBundle) { json(res, 404, { error: 'no widget bundle configured' }); return }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' })
      res.end(widgetBundle)
      return
    }

    // admin console
    if (method === 'GET' && (path === '/admin' || path === '/')) {
      if (!adminAuthorized(req)) { json(res, 401, { error: 'unauthorized' }); return }
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Frame-Options': 'DENY',
        'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
      })
      res.end(adminHtml())
      return
    }

    // submit report
    if (method === 'POST' && path === '/api/reports') {
      if (!authorized(req)) { json(res, 401, { error: 'unauthorized' }); return }
      const retryAfter = overLimit(clientIp(req))
      if (retryAfter) {
        res.setHeader('Retry-After', String(retryAfter))
        json(res, 429, { error: 'too many requests' })
        return
      }
      let body: string
      try { body = await readBody(req) } catch { json(res, 413, { error: 'payload too large' }); return }
      let parsed: unknown
      try { parsed = JSON.parse(body) } catch { json(res, 400, { error: 'invalid JSON' }); return }
      // idempotent dedup by clientId
      const clientId = (parsed as Record<string, unknown>)?.clientId
      if (typeof clientId === 'string' && clientId) {
        const existing = (await store.list()).find((r) => (r.payload as Record<string, unknown>)?.clientId === clientId)
        if (existing) { json(res, 201, { id: existing.id }); return }
      }
      const id = createHash('sha256').update(body).digest('hex').slice(0, 12)
      const report: StoredReport = {
        id, receivedAt: new Date().toISOString(), payload: parsed,
        status: 'open', comment: null, reviewedBy: null, reviewedAt: null, resolvedAt: null,
        lastUserViewedAt: null, replies: [],
      }
      await store.append(report)
      fireWebhook(report)
      json(res, 201, { id })
      return
    }

    // list reports
    if (method === 'GET' && path === '/api/reports') {
      if (!adminAuthorized(req)) { json(res, 401, { error: 'unauthorized' }); return }
      json(res, 200, { reports: await store.list() })
      return
    }

    // report detail / triage / reply
    const detailMatch = path.match(/^\/api\/reports\/([^/]+)(?:\/replies)?$/)
    if (detailMatch) {
      const id = detailMatch[1]!
      const isReply = path.endsWith('/replies')
      if (method === 'GET' && !isReply) {
        if (!adminAuthorized(req)) { json(res, 401, { error: 'unauthorized' }); return }
        const report = await store.get(id)
        if (!report) { json(res, 404, { error: 'not found' }); return }
        const signature = reportSignature(report)
        const related = (await store.list())
          .filter((r) => r.id !== report.id && reportSignature(r) === signature)
          .map((r) => ({ id: r.id, receivedAt: r.receivedAt, status: r.status }))
          .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
        json(res, 200, { report, related, relatedCount: related.length })
        return
      }
      if (method === 'PATCH' && !isReply) {
        if (!adminAuthorized(req)) { json(res, 401, { error: 'unauthorized' }); return }
        let body: Record<string, unknown> = {}
        try { body = JSON.parse(await readBody(req)) } catch { json(res, 400, { error: 'invalid JSON' }); return }
        const report = await store.get(id)
        if (!report) { json(res, 404, { error: 'not found' }); return }
        const patch: Partial<StoredReport> = {}
        if (typeof body.status === 'string' && VALID_STATUS.includes(body.status as ReportStatus)) {
          patch.status = body.status as ReportStatus
          const now = new Date().toISOString()
          if (patch.status === 'open') { patch.reviewedBy = null; patch.reviewedAt = null; patch.resolvedAt = null }
          else { patch.reviewedBy = 'admin'; patch.reviewedAt = now; patch.resolvedAt = patch.status === 'resolved' ? now : null }
        }
        if (typeof body.comment === 'string') patch.comment = body.comment.slice(0, 4000) || null
        await store.update(id, patch)
        json(res, 200, { report: await store.get(id) })
        return
      }
      if (method === 'POST' && isReply) {
        if (!authorized(req)) { json(res, 401, { error: 'unauthorized' }); return }
        const retryAfter = overLimit(clientIp(req))
        if (retryAfter) {
          res.setHeader('Retry-After', String(retryAfter))
          json(res, 429, { error: 'too many requests' })
          return
        }
        let body: Record<string, unknown> = {}
        try { body = JSON.parse(await readBody(req)) } catch { json(res, 400, { error: 'invalid JSON' }); return }
        const text = typeof body.body === 'string' ? body.body.trim() : ''
        if (!text) { json(res, 400, { error: 'reply text required' }); return }
        const report = await store.get(id)
        if (!report) { json(res, 404, { error: 'not found' }); return }
        let authorName: string
        if (adminAuthorized(req)) {
          // Admin replies are always attributed to Support; requires admin auth.
          authorName = 'Support'
        } else {
          const meta = (report.payload as Record<string, unknown>)?.meta
          const reportUserId = (typeof meta === 'object' && meta ? meta as Record<string, unknown> : {})?.userId
          if (typeof body.userId === 'string' && reportUserId === body.userId) {
            // Reporter identity is derived server-side; a client-supplied
            // authorName is never trusted.
            authorName = 'Reporter'
          } else {
            json(res, 401, { error: 'unauthorized' }); return
          }
        }
        const reply: Reply = { id: randomUUID(), body: text.slice(0, 4000), authorName, createdAt: new Date().toISOString() }
        await store.addReply(id, reply)
        json(res, 201, { reply })
        return
      }
    }

    // my feedback (threads + unread). NOTE: this is best-effort privacy, not
    // auth. userId is self-asserted by the client and the shared OVERBUG_TOKEN
    // (when set) is site-wide anti-abuse only, so any holder of the token can
    // read any userId's threads. Hosts that need per-user privacy must issue
    // per-user tokens/auth themselves; see SECURITY.md.
    if (method === 'GET' && path === '/api/mine') {
      if (!authorized(req)) { json(res, 401, { error: 'unauthorized' }); return }
      const userId = url.searchParams.get('userId')
      if (!userId) { json(res, 400, { error: 'userId required' }); return }
      const reports = (await store.list()).filter((r) => (r.payload as Record<string, unknown>)?.meta && ((r.payload as Record<string, unknown>).meta as Record<string, unknown>)?.userId === userId)
      let unread = 0
      const threads = reports.map((r) => {
        const s = payloadSummary(r.payload)
        const since = r.lastUserViewedAt ? new Date(r.lastUserViewedAt).getTime() : 0
        unread += r.replies.filter((x) => new Date(x.createdAt).getTime() > since).length
        return { id: r.id, message: s.message, type: s.type, status: r.status, comment: r.comment, createdAt: r.receivedAt, replies: r.replies }
      })
      json(res, 200, { threads, unread })
      return
    }

    if (method === 'POST' && path === '/api/mine/read') {
      if (!authorized(req)) { json(res, 401, { error: 'unauthorized' }); return }
      const userId = url.searchParams.get('userId')
      if (!userId) { json(res, 400, { error: 'userId required' }); return }
      const reports = (await store.list()).filter((r) => (r.payload as Record<string, unknown>)?.meta && ((r.payload as Record<string, unknown>).meta as Record<string, unknown>)?.userId === userId)
      const now = new Date().toISOString()
      for (const r of reports) await store.update(r.id, { lastUserViewedAt: now })
      json(res, 200, { success: true })
      return
    }

    json(res, 404, { error: 'not found' })
  }
}