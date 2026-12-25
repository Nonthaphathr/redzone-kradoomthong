'use strict';
/* =====================================================================
   admin.js = โหมดแอดมิน: ภาพรวม · ขั้นวิเคราะห์ · ขั้นติดตาม · ขั้นประเมินตัดสิน · ตั้งค่า
   ===================================================================== */
S.subs = { s1: 'links', s2: 'track', s3: 'links', set: 'brand' };
S.sel = null;

async function load() {
  try { await loadSettings(); } catch (e) { }
  applyBrand();
  if (A.isAdmin) { try { await loadAll(); } catch (e) { toast('โหลดข้อมูลไม่สำเร็จ: ' + (e.code || e.message)); } }
}
async function boot() {
  await authInit();
  if (TOKEN) await bootTeacher(); else await load();
  window._rendered = true; applyHash();
  if (DEMO && qs.get('seed') && !S.students.length) await seedDemo(+qs.get('seed'));
  render();
  if (T.jump) { const id = 'c-' + T.jump; T.jump = null; setTimeout(() => { const e = document.getElementById(id); e && e.scrollIntoView({ block: 'start' }); }, 80); }
}
function applyHash() { const [t, s] = location.hash.slice(1).split('/'); if (t && ['home', 's1', 's2', 's3', 'tools', 'set'].includes(t)) { S.tab = t; if (s) S.subs[t] = s; } if (qs.has('phone')) document.body.classList.add('phone'); if (qs.get('user')) S.asUser = true; }

function render_() {
  const root = $('#app'); if (!root) return;
  if (TOKEN || T.preview) { root.innerHTML = teacherHTML(); return; }
  if (!A.ready) { root.innerHTML = '<main><div class="card rz-inline-ld"><div class="rz-spin"><i></i><i></i><i></i></div>กำลังเชื่อมต่อ…</div></main>'; return; }
  const c = S.cfg, ph = document.body.classList.contains('phone');
  const head = `<header class="top"><img src="${esc(logoSrc())}" alt=""><div class="tt"><h1>${esc(c.appTitle)}</h1><small>${esc(c.schoolName)} · ปีงบประมาณ ${S.fy}</small></div>
   ${A.isAdmin ? `<select title="ปีงบประมาณ" onchange="setFY(this.value)">${c.years.map(y => `<option ${y == S.fy ? 'selected' : ''}>${y}</option>`).join('')}</select>
   <button class="${S.asUser ? '' : 'act'}" onclick="setMode(false)">แอดมิน</button><button class="${S.asUser ? 'act' : ''}" onclick="setMode(true)">ผู้ใช้งาน</button>` : ''}
   <button class="${DEMO ? 'act' : ''}" title="โหมดข้อมูลตัวอย่าง (แยกจากข้อมูลจริง)" onclick="toggleSample()">🧪 ตัวอย่าง</button><button class="${ph ? 'act' : ''}" title="ดูแบบมือถือ" onclick="togglePhone()">📱</button>${A.isAdmin ? '<button onclick="adminLogout()">ออก</button>' : ''}</header>`;
  const demo = DEMO ? '<div class="demobar">🧪 โหมดข้อมูลตัวอย่าง: ข้อมูลเก็บในเบราว์เซอร์เครื่องนี้เท่านั้น ไม่เกี่ยวกับข้อมูลจริง · <a href="#" onclick="toggleSample();return false">กลับไปใช้ข้อมูลจริง</a></div>' : '';
  if (!A.isAdmin) { root.innerHTML = head + demo + loginHTML(); return; }
  let body;
  if (S.asUser) body = userPreviewHTML();
  else {
    const tabs = [['home', 'ภาพรวม'], ['s1', 'วิเคราะห์เรดโซน', 1], ['s2', 'ติดตามเรดโซน', 2], ['s3', 'ประเมินตัดสินเรดโซน', 3], ['tools', '📄 เครื่องมือ'], ['set', '⚙ ตั้งค่า']];
    body = `<nav class="tabs">${tabs.map(([k, l, n]) => `<button class="${S.tab === k ? 'act' : ''}" onclick="setTab('${k}')">${n ? `<span class="no">${n}</span>` : ''}${l}</button>`).join('')}</nav><main>${({ home: homeHTML, s1: s1HTML, s2: s2HTML, s3: s3HTML, tools: instrumentsHTML, set: setHTML })[S.tab]()}</main>`;
  }
  root.innerHTML = head + demo + body;
}
function render() { render_(); document.querySelectorAll('input[data-ind]').forEach(e => e.indeterminate = true); }
const setTab = t => { S.tab = t; render(); scrollTo(0, 0); };
const setSub = (t, s) => { S.subs[t] = s; render(); };
const setMode = u => { S.asUser = u; render(); };
const togglePhone = () => { document.body.classList.toggle('phone'); render(); };
async function setFY(y) { S.fy = +y; LS.set('rz_fy', y); S.sel = null; await load(); render(); }
async function reload() { await loadAll(); S.sel = null; render(); toast('โหลดข้อมูลล่าสุดแล้ว'); }
function ask(html, onYes, yes) { const danger = /ลบ|ล้าง|รีเซ็ต|เอาออก/.test(yes || '') || /^ลบ|ล้าง/.test(String(html).replace(/<[^>]+>/g, '')); swal({ icon: danger ? 'warning' : 'question', title: danger ? 'ยืนยันการดำเนินการ' : 'ยืนยัน', html, confirm: yes || 'ยืนยัน', cancel: 'ยกเลิก', danger }).then(v => { if (v && onYes) onYes(); }); }
function modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = `<div class="box">${html}<div class="row" style="margin-top:14px;justify-content:flex-end"><button class="pri" onclick="closeModal()">ปิด</button></div></div>`; document.body.appendChild(m); }
const closeModal = () => { const m = $('#modal'); m && m.remove(); };

/* ---------- ตัวช่วยแสดงผล ---------- */
const chipZ = z => z ? `<span class="chip ${z}">${ZN[z]}</span>` : '<span class="chip n">-</span>';
const zbar = (g, y, r) => { const t = g + y + r || 1; const seg = (n, c) => n ? `<i class="${c}" style="width:${100 * n / t}%">${n}</i>` : ''; return `<div class="zb">${seg(g, 'zg')}${seg(y, 'zy')}${seg(r, 'zr')}</div>`; };
const className = id => (S.classes.find(c => c.id === id) || {}).name || id;
const linkURL = l => location.origin + location.pathname.replace(/index\.html$/, '') + '?t=' + l.id + '&fy=' + S.fy + (DEMO ? '&demo=1' : '');
const ownerOf = k => S.cfg.owners[k] || '';

function loginHTML() {
  return `<main><div class="card login"><img src="${esc(logoSrc())}" alt=""><h2>${esc(S.cfg.appTitle)}</h2><p class="mute">${esc(S.cfg.schoolName)}</p>
   <p class="small">สำหรับแอดมิน/ผู้ดูแลระบบ ครูที่ปรึกษาไม่ต้องเข้าหน้านี้ เปิดจากลิงก์ที่ได้รับโดยตรง</p>
   <button class="pri" onclick="adminLogin()">${DEMO ? 'เข้าโหมดสาธิต (ไม่ต้องล็อกอิน)' : 'เข้าสู่ระบบแอดมินด้วย Google'}</button>
   ${A.err ? `<div class="hint bad" style="margin-top:12px">${esc(A.err)}</div>` : ''}
   ${A.user && !A.user.isAnonymous && !A.isAdmin ? '<div class="hint warn" style="margin-top:12px">บัญชี Google นี้ยังไม่ได้รับสิทธิ์แอดมิน<br><button class="sm" onclick="adminLogout()">ออกจากระบบ</button></div>' : ''}</div></main>`;
}

/* ---------- ภาพรวม ---------- */
function homeHTML() {
  const pre = analyzeRound('pre'), done = pre.filter(r => r.sc).length, coh = Object.values(S.cohort).length;
  const post = S.students.filter(s => S.ratings['post_' + s.id]).length, logs = Object.keys(S.logs).length;
  const setup = [[S.students.length > 0, 'นำเข้ารายชื่อนักเรียน', 'set', 'roster'], [S.links.some(l => l.type === 'pre'), 'ออกลิงก์ให้ครูประเมินก่อน', 's1', 'links'], [done > 0, 'ครูประเมินแล้วอย่างน้อย 1 คน', 's1', 'dash'], [coh > 0, 'ยืนยันกลุ่ม Red Zone', 's1', 'cohort'], [logs > 0, 'เริ่มบันทึกติดตามรายเดือน', 's2', 'track'], [post > 0, 'ประเมินหลังกิจกรรม', 's3', 'result']];
  const tile = (v, t, col) => `<div class="stat" style="--sc:${col}"><div class="st-t">${t}</div><div class="st-v">${v}</div></div>`;
  return `<div class="stats">${tile(S.students.length + '<small>คน · ' + S.classes.length + ' ห้อง</small>', 'นักเรียนในทะเบียน', '#0f766e')}${tile(done + '<small>คน · ' + pct(done, S.students.length) + '%</small>', 'ประเมินก่อนแล้ว', '#14b8a6')}${tile(coh + '<small>คน</small>', 'กลุ่ม Red Zone ที่ยืนยัน', '#dc2626')}${tile(post + '<small>คน</small>', 'ประเมินหลังแล้ว', '#db2777')}</div>
  <div class="grid g3">
   <div class="card issue" style="--ic:#0f766e"><h3>ขั้น 1 วิเคราะห์เรดโซน</h3><p class="small">ครูที่ปรึกษาประเมินนักเรียนทุกคนด้วยแบบสั้น 9 ข้อ ระบบแบ่งเขียว/เหลือง/แดงรายประเด็น และจัดนักเรียนเข้าประเด็นเดียว</p><button class="pri" onclick="setTab('s1')">ไปขั้น 1</button></div>
   <div class="card issue" style="--ic:#2563eb"><h3>ขั้น 2 ติดตามเรดโซน</h3><p class="small">ครูผู้รับผิดชอบ KPI จัดกิจกรรม ให้คะแนนตามเครื่องมือ และส่งหลักฐานให้ครูที่ปรึกษา ครูที่ปรึกษาสังเกตและกรอก KPI บนเว็บรายเดือน พร้อมตรวจกลางทาง</p><button class="pri" onclick="setTab('s2')">ไปขั้น 2</button></div>
   <div class="card issue" style="--ic:#db2777"><h3>ขั้น 3 ประเมินตัดสินเรดโซน</h3><p class="small">ประเมินซ้ำด้วยข้อคำถามชุดเดิมรวมกับหลักฐาน KPI แล้วนับว่ากลุ่มแดงขยับกี่คน คิดเป็นร้อยละเท่าไร</p><button class="pri" onclick="setTab('s3')">ไปขั้น 3</button></div></div>
  <div class="card"><h3>รายการเตรียมความพร้อม</h3>${setup.map(([ok, t, a, b]) => `<div class="row" style="padding:4px 0"><span class="chip ${ok ? 'g' : 'n'}">${ok ? '✓' : '○'}</span><span class="grow">${t}</span>${ok ? '' : `<button class="sm" onclick="S.subs['${a}']='${b}';setTab('${a}')">ไปทำ</button>`}</div>`).join('')}</div>
  <div class="row noprint"><button class="ghost" onclick="reload()">🔄 โหลดข้อมูลล่าสุด</button>${DEMO ? '<button class="ghost" onclick="seedDemo(1).then(()=>render())">สร้างข้อมูลตัวอย่าง (ก่อนกิจกรรม)</button><button class="ghost" onclick="seedDemo(2).then(()=>render())">ตัวอย่างครบทุกขั้น</button>' : ''}</div>`;
}

/* ---------- ลิงก์ ---------- */
/* ครู: ตัวช่วย */
const TCH = () => S.cfg.teachers || [];
const tLabel = n => n;
const tShort = n => n;
const homeroom = c => Array.isArray(c.homeroom) ? c.homeroom : [];
const hrText = c => homeroom(c).length ? homeroom(c).map(tShort).join(', ') : (c.teachers || '');
function splitBy(list, n) { const out = [], size = Math.ceil(list.length / n); for (let i = 0; i < n; i++) { const p = list.slice(i * size, (i + 1) * size); if (p.length) out.push(p); } return out; }

function linkForm(type) {
  const mon = type === 'mon';
  if (mon) { const gs = cohortGrades();
    return `<div class="card"><h3>ออกลิงก์ติดตามรายระดับชั้นให้ครูที่ปรึกษา</h3>
    <p class="small">ระบบสร้าง <b>1 ลิงก์ต่อ 1 ระดับชั้น</b> รวมนักเรียน Red Zone ทุกประเด็นในชั้นนั้น ส่งให้ครูที่ปรึกษาของระดับชั้นนั้นใช้ร่วมกัน ในลิงก์มี 3 ส่วน: <b>บันทึก KPI รายเดือน</b> (กรอกตัวเลขจากเอกสาร ระบบแปลงระดับให้) · <b>บันทึกสังเกตกิจกรรม</b> (ถือไปสังเกตขณะครูผู้รับผิดชอบจัดกิจกรรม) · <b>โหมดกระดาษ A4</b> (พิมพ์เครื่องมือแล้วกรอกผล)</p>
    <div class="row">${gs.map(g => `<span class="chip ${S.links.some(l => l.type === 'mon' && l.grade === g) ? 'g' : 'n'}">${esc(g)} · ${Object.values(S.cohort).filter(c => gradeOf(c.classId) === g).length} คน</span>`).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="pri" onclick="bulkGradeLinks()">⚡ ออกลิงก์ติดตามทุกระดับชั้น</button><span class="small mute">ระดับชั้นที่มีลิงก์อยู่แล้วจะข้าม ถ้าเปลี่ยนกลุ่ม Red Zone ให้ลบลิงก์ชั้นนั้นแล้วกดใหม่</span></div></div>`; }
  const noHR = S.classes.filter(c => !homeroom(c).length).length;
  return `<div class="card"><h3>ออกลิงก์ให้ครูที่ปรึกษาทุกห้อง (แนะนำ)</h3>
    <p class="small">ระบบสร้างลิงก์ <b>1 ลิงก์ต่อครู 1 คน</b> แล้วแบ่งนักเรียนในห้องตามเลขที่ให้เท่า ๆ กัน เช่น ห้องมีครู 2 คน นักเรียน 22 คน ได้ลิงก์ละ 11 คน${type === 'mid' ? ' (รอบกลางทางใช้เฉพาะนักเรียนกลุ่ม Red Zone)' : ''}</p>
    ${noHR ? `<div class="hint warn">มี ${noHR} ห้องที่ยังไม่ได้กำหนดครูที่ปรึกษา ห้องนั้นจะได้ลิงก์เดียวทั้งห้อง <button class="sm" onclick="S.subs.set='roster';setTab('set')">ไปกำหนดครู</button></div>` : ''}
    <div class="row"><button class="pri" onclick="bulkLinks('${type}')">⚡ ออกลิงก์ตามครูที่ปรึกษาทุกห้อง</button><span class="small mute">ห้องที่มีลิงก์รอบนี้อยู่แล้วจะข้าม ไม่สร้างซ้ำ</span></div></div>
  <details class="card"><summary><b>ออกลิงก์ทีละห้อง หรือกำหนดเอง</b></summary><div class="grid g4" style="margin-top:10px">
    <div><label>ห้อง</label><select id="lk-cls" onchange="render()">${S.classes.map(c => `<option value="${esc(c.id)}" ${S.lkCls === c.id ? 'selected' : ''}>${esc(c.name)}${hrText(c) ? ' · ' + esc(hrText(c)) : ''}</option>`).join('')}</select></div>
    <div><label>วิธีแบ่ง</label><select id="lk-mode"><option value="hr">แบ่งตามครูที่ปรึกษาของห้อง</option><option value="all">ลิงก์เดียวทั้งห้อง</option><option value="range">กำหนดช่วงเลขที่เอง</option></select></div>
    <div><label>เลขที่เริ่ม–ถึง (เฉพาะกำหนดเอง)</label><div class="row" style="flex-wrap:nowrap"><input id="lk-from" type="number" min="1" placeholder="จาก"><input id="lk-to" type="number" min="1" placeholder="ถึง"></div></div>
    <div><label>ครูผู้ประเมิน (เฉพาะกำหนดเอง)</label><select id="lk-t"><option value="">— ไม่ระบุ —</option>${TCH().map(t => `<option value="${esc(t.name)}">${esc(t.name)}</option>`).join('')}</select></div></div>
    <div class="row" style="margin-top:10px"><button class="pri" onclick="createLink('${type}')">+ สร้างลิงก์</button></div></details>`;
}
function rosterFor(type, classId) { return S.students.filter(s => s.classId === classId && (type !== 'mid' || S.cohort[s.id])).sort((a, b) => a.no - b.no).map(s => ({ sid: s.id, no: s.no, name: s.name, classId: s.classId })); }
function linkDocs(type, c, mode, opt) {
  const all = rosterFor(type, c.id); if (!all.length) return [];
  const base = { type, classId: c.id, className: c.name, issue: '', month: '', at: Date.now() };
  if (mode === 'range') { const r = all.filter(s => (!opt.from || s.no >= opt.from) && (!opt.to || s.no <= opt.to)); return r.length ? [Object.assign({}, base, { from: opt.from || 0, to: opt.to || 0, roster: r, teacher: opt.teacher || '', label: opt.teacher ? tShort(opt.teacher) : '' })] : []; }
  const hr = mode === 'hr' ? homeroom(c) : [];
  if (!hr.length) return [Object.assign({}, base, { from: 0, to: 0, roster: all, teacher: '', label: hrText(c) })];
  return splitBy(all, hr.length).map((part, i) => Object.assign({}, base, { from: part[0].no, to: part[part.length - 1].no, roster: part, teacher: hr[i], label: tShort(hr[i]) }));
}
let _linkBusy = false;
async function withLinkLock(fn) {   // กันกดซ้ำระหว่างบันทึก (สาเหตุลิงก์ซ้ำ) และดึงลิงก์ล่าสุดจากฐานข้อมูลก่อนตรวจว่ามีลิงก์แล้วหรือยัง
  if (_linkBusy) { toast('กำลังสร้างลิงก์ รอสักครู่'); return; }
  _linkBusy = true; document.querySelectorAll('button').forEach(b => { if (/ออกลิงก์|สร้างลิงก์/.test(b.textContent)) b.disabled = true; });
  try { try { S.links = (await D.list(P('links'))).sort((a, b) => (b.at || 0) - (a.at || 0)); } catch (e) { } await fn(); }
  finally { _linkBusy = false; document.querySelectorAll('button').forEach(b => b.disabled = false); }
}
const linkKey = l => [l.type, l.classId || '', l.grade || '', l.issue || '', l.from || 0, l.to || 0, l.teacher || ''].join('|');
function dupGroups() { const g = {}; S.links.forEach(l => (g[linkKey(l)] = g[linkKey(l)] || []).push(l)); return Object.values(g).filter(a => a.length > 1); }
const linkUse = l => l.type === 'mon' ? Object.values(S.logs).filter(x => x.linkId === l.id).length + S.obs.filter(x => x.linkId === l.id).length : Object.values(S.ratings).filter(x => x.linkId === l.id).length;
function dupPlan() {   // เก็บลิงก์ที่มีข้อมูลผูกอยู่ทั้งหมด ถ้าไม่มีเลยเก็บอันที่สร้างก่อนสุด ลบเฉพาะลิงก์ซ้ำที่ยังไม่มีข้อมูล
  const keep = [], del = [];
  dupGroups().forEach(a => { const used = a.filter(l => linkUse(l) > 0); const k = used.length ? used : [a.slice().sort((x, y) => (x.at || 0) - (y.at || 0))[0]]; a.forEach(l => (k.includes(l) ? keep : del).push(l)); });
  return { keep, del };
}
function dupLinksUI() {
  const { keep, del } = dupPlan(); if (!del.length && !keep.length) { toast('ไม่พบลิงก์ซ้ำ'); return; }
  const multi = dupGroups().filter(a => a.filter(l => linkUse(l) > 0).length > 1);
  ask(`<h3>ล้างลิงก์ซ้ำ</h3><p class="small">พบลิงก์ซ้ำ (ครู ห้อง และช่วงเลขที่เดียวกัน) จะ <b>ลบ ${del.length} ลิงก์</b> ที่ยังไม่มีผลประเมินผูกอยู่ และเก็บไว้ ${keep.length} ลิงก์ (ลิงก์ที่มีผลประเมินแล้วจะไม่ถูกลบ ถ้าไม่มีผลเลยจะเก็บลิงก์ที่สร้างก่อน)</p>${multi.length ? `<div class="hint warn">มี ${multi.length} ชุดที่ครูกรอกผลไว้มากกว่า 1 ลิงก์ ระบบเก็บไว้ทุกลิงก์ ผลประเมินของนักเรียนไม่หาย</div>` : ''}<p class="small mute">ครูที่ได้ลิงก์ที่ถูกลบจะเปิดลิงก์นั้นไม่ได้ ให้คัดลอกข้อความส่งครูใหม่หลังล้างแล้ว</p>`, async () => {
    await D.batch(del.map(l => ({ op: 'del', p: P('links') + '/' + l.id }))); const ids = new Set(del.map(l => l.id)); S.links = S.links.filter(l => !ids.has(l.id)); render(); toast('ลบลิงก์ซ้ำแล้ว ' + del.length + ' ลิงก์');
  }, 'ลบลิงก์ซ้ำ ' + del.length + ' ลิงก์');
}
async function saveLinks(docs) { const ops = docs.map(d => { const id = uid(16); d.id = id; const o = Object.assign({}, d); delete o.id; return { op: 'set', p: P('links') + '/' + id, o, replace: true }; }); await D.batch(ops); docs.forEach(d => S.links.unshift(d)); }
async function bulkLinks(type) { return withLinkLock(() => bulkLinks_(type)); }
async function bulkLinks_(type) {
  const docs = [], skip = [], empty = [];
  for (const c of S.classes) { if (S.links.some(l => l.type === type && l.classId === c.id)) { skip.push(c.name); continue; } const ds = linkDocs(type, c, 'hr'); ds.length ? docs.push(...ds) : empty.push(c.name); }
  if (!docs.length) { toast(skip.length ? 'ทุกห้องมีลิงก์รอบนี้แล้ว' : type === 'mid' ? 'ยังไม่มีนักเรียนกลุ่ม Red Zone' : 'ยังไม่มีรายชื่อนักเรียน'); return; }
  await saveLinks(docs); render();
  modal(`<h3>สร้างลิงก์แล้ว ${docs.length} ลิงก์</h3><p class="small">${skip.length ? 'ข้ามห้องที่มีลิงก์อยู่แล้ว: ' + esc(skip.join(', ')) + '<br>' : ''}${empty.length ? 'ห้องที่ไม่มีนักเรียนตามเงื่อนไข: ' + esc(empty.join(', ')) : ''}</p><button class="pri" onclick="copyAllLinks('${type}')">📋 คัดลอกข้อความส่งครูทุกลิงก์</button>`);
}
function cohortGrades() { return [...new Set(Object.values(S.cohort).map(c => gradeOf(c.classId)))].sort((a, b) => a.localeCompare(b, 'th', { numeric: true })); }
function gradeLinkDoc(g) {
  const cs = Object.values(S.cohort).filter(c => gradeOf(c.classId) === g).sort((a, b) => className(a.classId).localeCompare(className(b.classId), 'th', { numeric: true }) || a.no - b.no);
  const roster = cs.map((c, i) => ({ sid: c.sid, no: i + 1, cno: c.no, name: c.name, classId: c.classId, cls: className(c.classId), issue: c.issue }));
  const hr = [...new Set(S.classes.filter(c => gradeOf(c.id) === g).flatMap(homeroom))];
  return { type: 'mon', classId: '', className: '', grade: g, issue: '', from: 0, to: 0, roster, teacher: hr.join(', '), label: 'ครูที่ปรึกษา ' + g, month: '', at: Date.now() };
}
async function bulkGradeLinks() { return withLinkLock(bulkGradeLinks_); }
async function bulkGradeLinks_() {
  const gs = cohortGrades(); if (!gs.length) { toast('ยังไม่มีกลุ่ม Red Zone ที่ยืนยัน'); return; }
  const todo = gs.filter(g => !S.links.some(l => l.type === 'mon' && l.grade === g));
  if (!todo.length) { toast('ทุกระดับชั้นมีลิงก์ติดตามแล้ว'); return; }
  const docs = todo.map(gradeLinkDoc).filter(d => d.roster.length); await saveLinks(docs); render();
  modal(`<h3>สร้างลิงก์ติดตามแล้ว ${docs.length} ระดับชั้น</h3><p class="small">${esc(docs.map(d => d.grade + ' (' + d.roster.length + ' คน)').join(', '))}</p><button class="pri" onclick="copyAllLinks('mon')">📋 คัดลอกข้อความส่งครูทุกลิงก์</button>`);
}
async function createLink(type) { return withLinkLock(() => createLink_(type)); }
async function createLink_(type) {
  const g = id => { const e = $('#' + id); return e ? e.value : ''; };
  if (type === 'mon') {
    const issue = g('lk-iss'), cs = Object.values(S.cohort).filter(c => c.issue === issue).sort((a, b) => a.classId.localeCompare(b.classId) || a.no - b.no);
    const roster = cs.map((c, i) => ({ sid: c.sid, no: i + 1, name: c.name, classId: c.classId, cls: className(c.classId) }));
    if (!roster.length) { toast('ยังไม่มีนักเรียนในกลุ่ม Red Zone ของประเด็นนี้'); return; }
    await saveLinks([{ type, classId: '', className: '', issue, from: 0, to: 0, label: g('lk-label').trim(), teacher: '', roster, month: g('lk-month'), at: Date.now() }]); toast('สร้างลิงก์แล้ว'); render(); return;
  }
  const c = S.classes.find(x => x.id === g('lk-cls')); if (!c) return; S.lkCls = c.id;
  const docs = linkDocs(type, c, g('lk-mode'), { from: +g('lk-from') || 0, to: +g('lk-to') || 0, teacher: g('lk-t') });
  if (!docs.length) { toast(type === 'mid' ? 'ห้องนี้ยังไม่มีนักเรียนในกลุ่ม Red Zone' : 'ไม่มีรายชื่อตามเงื่อนไข'); return; }
  await saveLinks(docs); toast('สร้างแล้ว ' + docs.length + ' ลิงก์'); render();
}
function linkTitle(l) { return (l.grade ? 'ระดับชั้น ' + l.grade : '') + (l.className || (ISS[l.issue] || {}).name || '') + (l.from || l.to ? ' เลขที่ ' + (l.from || 1) + '–' + (l.to || 'สุดท้าย') : ''); }
function copyAllLinks(type) {
  const ls = S.links.filter(l => l.type === type).sort((a, b) => (a.className || '').localeCompare(b.className || '', 'th') || (a.from || 0) - (b.from || 0));
  const txt = `ลิงก์${ROUND_NAME[type]} · ${S.cfg.schoolName}\n\n` + ls.map(l => `${l.teacher ? tShort(l.teacher) : (l.label || 'ครูที่ปรึกษา')} · ${linkTitle(l)} (${(l.roster || []).length} คน)\n${linkURL(l)}`).join('\n\n');
  const dup = dupGroups().filter(a => a[0].type === type).length;
  copyPreview('ตัวอย่างข้อความส่งครู · ' + ls.length + ' ลิงก์', txt, 'คัดลอกข้อความแล้ว วางใน LINE ได้เลย', dup ? `<div class="hint warn">พบลิงก์ซ้ำ ${dup} ชุด ควรล้างก่อนส่ง <button class="sm" onclick="closeModal();dupLinksUI()">ล้างลิงก์ซ้ำ</button></div>` : '');
}
function copyPreview(title, txt, done, extra) {   // แสดงข้อความให้ตรวจก่อน แล้วค่อยกดคัดลอก
  closeModal(); window._copyTxt = txt; window._copyDone = done || 'คัดลอกแล้ว';
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal';
  m.innerHTML = `<div class="box" style="max-width:680px"><h3 style="margin-top:0">${esc(title)}</h3>${extra || ''}<p class="small mute">ตรวจข้อความก่อน แก้ไขในกล่องได้ แล้วกด “คัดลอก”</p><textarea id="copytxt" rows="16" style="font-size:14px;line-height:1.5">${esc(txt)}</textarea><div class="row" style="margin-top:12px;justify-content:flex-end"><button class="ghost" onclick="closeModal()">ยกเลิก</button><button class="pri" onclick="doCopy()">📋 คัดลอก</button></div></div>`;
  document.body.appendChild(m);
}
function doCopy() {
  const ta = $('#copytxt'), txt = ta ? ta.value : window._copyTxt;
  const ok = () => { closeModal(); toast(window._copyDone); };
  (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(ok, () => { if (ta) { ta.focus(); ta.select(); try { if (document.execCommand('copy')) return ok(); } catch (e) { } } toast('คัดลอกอัตโนมัติไม่ได้ กด Ctrl+C ที่ข้อความที่เลือกไว้'); });
}
function linkProgress(l) {
  const n = (l.roster || []).length;
  const d = l.type === 'mon' ? new Set(Object.values(S.logs).filter(x => x.linkId === l.id).map(x => x.sid)).size : Object.values(S.ratings).filter(x => x.linkId === l.id).length;
  return [Math.min(d, n), n];
}
function linksList(types) {
  const ls = S.links.filter(l => types.includes(l.type));
  if (!ls.length) return '<div class="card mute">ยังไม่มีลิงก์</div>';
  const groups = {}; ls.forEach(l => { const k = l.className || (l.grade ? 'ระดับชั้น ' + l.grade : '') || (ISS[l.issue] || {}).name || '-'; (groups[k] = groups[k] || []).push(l); });
  const keys = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'th'));
  const nd = dupGroups().filter(a => types.includes(a[0].type)).reduce((x, a) => x + a.length - 1, 0);
  return (nd ? `<div class="card hint warn">พบลิงก์ซ้ำ ${nd} ลิงก์ (ครู ห้อง และช่วงเลขที่เดียวกัน) <button class="sm" onclick="dupLinksUI()">🧹 ล้างลิงก์ซ้ำ</button></div>` : '') + `<div class="card"><div class="row"><h3 class="grow" style="margin:0">ลิงก์ที่ออกแล้ว (${ls.length})</h3>${types.length === 1 ? `<button class="sm" onclick="copyAllLinks('${types[0]}')">📋 คัดลอกข้อความส่งครูทั้งหมด</button><button class="sm" onclick="qrSheets('${types[0]}')">🖨️ ใบ QR รายห้อง</button>` : ''}</div>
   ${keys.map(k => `<div class="lgrp"><div class="lgh">${esc(k)}</div>${groups[k].sort((a, b) => (a.from || 0) - (b.from || 0)).map(l => { const [d, n] = linkProgress(l); return `<div class="linkrow"><div class="lwho">${l.teacher ? `<b>${esc(tShort(l.teacher))}</b>` : `<b>${esc(l.label || ROUND_NAME[l.type])}</b>`}<div class="small mute">${ROUND_NAME[l.type]}${l.grade ? ' · นักเรียน Red Zone ทั้งระดับชั้น' : l.from || l.to ? ' · เลขที่ ' + (l.from || 1) + '–' + (l.to || 'สุดท้าย') : ' · ทั้งห้อง'}${l.month ? ' · ' + monthLabel(l.month) : ''}</div></div>
    <div class="grow" style="min-width:160px"><div class="pbar"><i style="width:${pct(d, n)}%"></i></div><span class="small mute">${d}/${n} คน</span></div>
    <div class="row"><button class="sm" onclick="copyLink('${l.id}')">คัดลอก</button><button class="sm ghost" onclick="window.open(linkURL(S.links.find(x=>x.id==='${l.id}')),'_blank')">เปิด</button><button class="sm ghost" onclick="qrLink('${l.id}')">QR</button>${l.type === 'mon' ? `<button class="sm ghost" onclick="window.open(linkURL(S.links.find(x=>x.id==='${l.id}'))+'&view=print','_blank')">📝 แบบกระดาษ</button>` : ''}<button class="sm dng" onclick="delLink('${l.id}')">ลบ</button></div></div>`; }).join('')}</div>`).join('')}</div>`;
}
function copyLink(id) { const l = S.links.find(x => x.id === id); copyPreview('ตัวอย่างข้อความ · ' + linkTitle(l), `${l.teacher ? tShort(l.teacher) : (l.label || 'ครูที่ปรึกษา')} · ${linkTitle(l)} (${(l.roster || []).length} คน)\n${linkURL(l)}`, 'คัดลอกลิงก์แล้ว'); }
function qrLink(id) { const u = linkURL(S.links.find(l => l.id === id)); modal('<div id="qrbox" style="display:grid;place-items:center;padding:10px"></div><p class="small mute" style="word-break:break-all">' + esc(u) + '</p>'); if (window.QRCode) new QRCode($('#qrbox'), { text: u, width: 240, height: 240 }); else $('#qrbox').textContent = 'โหลดตัวสร้าง QR ไม่สำเร็จ'; }
/* ---------- ใบ QR รายห้อง: 1 ห้อง 1 แผ่น มี QR แยกตามครู (ตามลิงก์) สแกนแล้วเห็นนักเรียนของครูคนนั้น ---------- */
function qrGroups(type) {
  const skip = new Set(dupPlan().del.map(l => l.id)), G = {};
  S.links.filter(l => l.type === type && !skip.has(l.id)).forEach(l => {
    const key = l.grade || l.classId || l.issue || l.id;
    const title = l.grade ? 'ระดับชั้น ' + l.grade : l.classId ? className(l.classId) : l.label || (ISS[l.issue] || {}).name || '';
    (G[key] = G[key] || { title, links: [] }).links.push(l);
  });
  return Object.values(G).sort((a, b) => a.title.localeCompare(b.title, 'th', { numeric: true })).map(g => (g.links.sort((a, b) => (a.from || 0) - (b.from || 0)), g));
}
function qrSheets(type) {
  if (!window.QRCode) { toast('โหลดตัวสร้าง QR ไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วรีเฟรชหน้า'); return; }
  const groups = qrGroups(type); if (!groups.length) { toast('ยังไม่มีลิงก์ของรอบนี้ ออกลิงก์ก่อน'); return; }
  closeQR();
  const pages = [];
  groups.forEach(g => { for (let i = 0; i < g.links.length; i += 3) pages.push({ title: g.title + (g.links.length > 3 ? ' (แผ่น ' + (i / 3 + 1) + ')' : ''), links: g.links.slice(i, i + 3) }); });
  const urls = [];
  const html = pages.map(g => `<section class="qrpage"><header><h2>${esc(g.title)} · ${esc(ROUND_NAME[type])}</h2><div>${esc(S.cfg.schoolName)} · ปีงบประมาณ ${S.fy}</div><div>ครูสแกน QR ที่มีชื่อของตนเอง จะเห็นรายชื่อนักเรียนที่รับผิดชอบ</div></header>
    ${g.links.map(l => { urls.push(linkURL(l)); const ro = l.roster || [];
      return `<div class="qrblock"><div class="qrleft"><div class="qrimg"></div></div><div class="qrinfo"><h3>${esc(l.teacher || l.label || 'ครูที่ปรึกษา')}</h3><div class="qrsub">${l.from || l.to ? 'เลขที่ ' + (l.from || 1) + '–' + (l.to || 'สุดท้าย') + ' · ' : ''}นักเรียน ${ro.length} คน</div>
        <ol class="qrlist${ro.length > 36 ? ' tiny' : ''}">${ro.map(s => `<li>${s.no}. ${esc(s.name)}${l.grade && s.cls ? ' (' + esc(s.cls) + ')' : ''}</li>`).join('')}</ol></div></div>`; }).join('')}
    <footer>ใบนี้มีลิงก์สำหรับกรอกข้อมูลนักเรียน เก็บไว้กับครูผู้รับผิดชอบเท่านั้น</footer></section>`).join('');
  const box = document.createElement('div'); box.id = 'qrprint';
  box.innerHTML = `<div class="qrbar noprint"><b class="grow">ใบ QR ${esc(ROUND_NAME[type])} · ${pages.length} แผ่น</b><button class="pri" onclick="print()">🖨️ พิมพ์ / บันทึก PDF</button><button onclick="closeQR()">ปิด</button></div>${html}`;
  document.body.appendChild(box); document.body.classList.add('qrmode');
  box.querySelectorAll('.qrimg').forEach((e, i) => new QRCode(e, { text: urls[i], width: 512, height: 512, correctLevel: QRCode.CorrectLevel.M }));
  box.scrollTop = 0;
}
function closeQR() { const b = $('#qrprint'); b && b.remove(); document.body.classList.remove('qrmode'); }
function delLink(id) { ask('ลบลิงก์นี้? ครูจะเปิดลิงก์เดิมไม่ได้อีก (ข้อมูลที่บันทึกไว้แล้วยังอยู่)', async () => { await D.del(P('links') + '/' + id); S.links = S.links.filter(l => l.id !== id); render(); toast('ลบลิงก์แล้ว'); }, 'ลบลิงก์'); }

/* ---------- ขั้น 1 ---------- */
function subNav(tab, items) { return `<div class="sub">${items.map(([k, l]) => `<button class="${S.subs[tab] === k ? 'act' : ''}" onclick="setSub('${tab}','${k}')">${l}</button>`).join('')}</div>`; }
function s1HTML() {
  const sub = S.subs.s1;
  return `<div class="row"><h2 class="grow">ขั้นวิเคราะห์เรดโซน</h2><button class="ghost sm" onclick="reload()">🔄 โหลดใหม่</button></div><p class="mute small">ประเมินก่อนเริ่มกิจกรรม → ดูแดชบอร์ด → ยืนยันกลุ่มเป้าหมาย (1 คน 1 ประเด็น)</p>` +
    subNav('s1', [['links', '① ลิงก์ให้ครูประเมิน'], ['dash', '② แดชบอร์ดสรุป'], ['cohort', '③ เลือกกลุ่ม Red Zone']]) +
    (sub === 'links' ? (S.classes.length ? linkForm('pre') + linksList(['pre']) : needRoster()) : sub === 'dash' ? dashHTML() : cohortHTML());
}
const needRoster = () => '<div class="card hint warn">ยังไม่มีรายชื่อนักเรียน <button class="sm" onclick="S.subs.set=\'roster\';setTab(\'set\')">ไปนำเข้ารายชื่อ</button></div>';
function dashHTML() {
  if (!S.students.length) return needRoster();
  const rows = analyzeRound('pre'), done = rows.filter(r => r.sc), cut = S.cfg.cut, N = S.students.length;
  const cnt = k => ['g', 'y', 'r'].map(z => done.filter(r => r.z[k] === z).length);
  const redAny = done.filter(r => r.reds.length), multi = done.filter(r => r.reds.length > 1);
  const byClass = S.classes.map(c => { const rs = rows.filter(r => r.st.classId === c.id), d = rs.filter(r => r.sc); return { c, n: rs.length, d: d.length, red: Object.fromEntries(IK.map(k => [k, d.filter(r => r.issue === k).length])) }; });
  const tile = (v, unit, t, sub, col) => `<div class="stat" style="--sc:${col}"><div class="st-t">${t}</div><div class="st-v">${v}<small>${unit}</small></div><div class="st-s">${sub}</div></div>`;
  const cell = (v, col) => v ? `<span class="pill" style="--pc:${col}">${v}</span>` : '<span class="mute">–</span>';
  return `<div class="stats">
    ${tile(done.length, '/' + N + ' คน', 'ครูประเมินแล้ว', `<div class="pbar"><i style="width:${pct(done.length, N)}%"></i></div>${pct(done.length, N)}%`, '#0f766e')}
    ${tile(redAny.length, 'คน', 'มีแดงอย่างน้อย 1 ประเด็น', pct(redAny.length, done.length) + '% ของที่ประเมินแล้ว', '#dc2626')}
    ${tile(multi.length, 'คน', 'แดงซ้อนหลายประเด็น', 'ระบบจัดเข้าประเด็นเดียวให้แล้ว', '#f59e0b')}
    ${tile(S.cfg.cap * 3, 'คน', 'กลุ่มเป้าหมายรับได้', S.cfg.cap + ' คน ต่อประเด็น', '#2563eb')}</div>
  <div class="grid g3">${ISSUES.map(I => { const [g, y, r] = cnt(I.k), asg = done.filter(x => x.issue === I.k).length; return `<div class="card icard" style="--ic:${I.color}">
    <div class="ich"><h3>${I.name}</h3><span class="small mute">${esc(ownerOf(I.k))}</span></div>
    <div class="ibig"><b>${r}</b><span>คน อยู่โซนแดง</span></div>
    ${zbar(g, y, r)}
    <div class="z3"><div><span class="dot zg"></span>เขียว<b>${g}</b></div><div><span class="dot zy"></span>เหลือง<b>${y}</b></div><div><span class="dot zr"></span>แดง<b>${r}</b></div></div>
    <div class="ifoot">จัดเข้าประเด็นนี้ (1 คน 1 ประเด็น): <b>${asg}</b> คน</div></div>`; }).join('')}</div>
  <div class="grid g21">
   <div class="card"><h3>รายห้อง</h3><div class="tw"><table><tr><th>ห้อง</th><th>ครูที่ปรึกษา</th><th style="width:28%">ประเมินแล้ว</th>${ISSUES.map(I => `<th class="c">${I.name}</th>`).join('')}</tr>
    ${byClass.map(b => `<tr><td><b>${esc(b.c.name)}</b></td><td class="small">${esc(hrText(b.c)) || '<span class="mute">–</span>'}</td><td><div class="row" style="flex-wrap:nowrap"><div class="pbar grow"><i style="width:${pct(b.d, b.n)}%"></i></div><span class="small" style="min-width:52px;text-align:right">${b.d}/${b.n}</span></div></td>${ISSUES.map(I => `<td class="c">${cell(b.red[I.k], I.color)}</td>`).join('')}</tr>`).join('')}</table></div>
    <p class="small mute" style="margin:6px 0 0">ตัวเลขในช่องประเด็น = จำนวนนักเรียนที่ระบบจัดเข้าประเด็นนั้น (คนละ 1 ประเด็น)</p></div>
   <div class="card next"><h3>ขั้นต่อไป</h3>
    <ol class="steps"><li class="${done.length ? 'ok' : ''}">ครูที่ปรึกษาประเมินให้ครบ <span class="mute">(${done.length}/${N})</span></li><li>ดูว่ากลุ่มแดงแต่ละประเด็นมีขนาดพอดีหรือไม่ ถ้าเยอะเกินให้ปรับเกณฑ์ด้านล่าง</li><li>เลือกและยืนยันกลุ่ม Red Zone</li></ol>
    <button class="pri" style="width:100%" onclick="setSub('s1','cohort')">ไปเลือกกลุ่ม Red Zone →</button>
    <button class="ghost" style="width:100%;margin-top:8px" onclick="exportPreCSV()">⬇ ส่งออกผลคัดกรอง (CSV)</button></div></div>
  <details class="card"><summary><b>ปรับเกณฑ์แบ่งสี</b> <span class="small mute">· ตอนนี้ แดง 0–${cut.red} · เหลือง ${cut.red + 1}–${cut.yellow} · เขียว ${cut.yellow + 1}–9 (คะแนนรวมต่อประเด็น 0–9)</span></summary>
   <div class="row" style="margin-top:10px"><label>แดง ถึง</label><input id="cut-r" type="number" min="0" max="8" value="${cut.red}" style="width:80px"><label>เหลือง ถึง</label><input id="cut-y" type="number" min="1" max="8" value="${cut.yellow}" style="width:80px"><button class="pri sm" onclick="saveCut()">บันทึกเกณฑ์</button></div>
   <p class="small mute">ปรับให้กลุ่มแดงมีขนาดที่ครูดูแลรายคนได้ แล้วค่อยยืนยันกลุ่มในขั้นเลือกกลุ่ม Red Zone</p></details>`;
}
async function saveCut() {
  const r = +$('#cut-r').value, y = +$('#cut-y').value; if (!(r >= 0 && y > r && y <= 8)) { toast('เกณฑ์ไม่ถูกต้อง (แดงต้องน้อยกว่าเหลือง และเหลืองไม่เกิน 8)'); return; }
  S.cfg.cut = { red: r, yellow: y }; await D.set('settings/main', { cut: S.cfg.cut }); S.sel = null; render(); toast('บันทึกเกณฑ์แล้ว');
}
function exportPreCSV() {
  const rows = [['ห้อง', 'เลขที่', 'ชื่อ', ...ISSUES.map(I => 'คะแนน' + I.name), ...ISSUES.map(I => 'สี' + I.name), 'ประเด็นที่ครูห่วง', 'ประเด็นที่จัดเข้า', 'เหตุผล']];
  analyzeRound('pre').forEach(r => rows.push([className(r.st.classId), r.st.no, r.st.name, ...IK.map(k => r.sc ? r.sc[k] : ''), ...IK.map(k => r.z ? ZN[r.z[k]] : ''), r.concern ? (r.concern === 'none' ? 'ไม่มี' : ISS[r.concern].name) : '', r.issue ? ISS[r.issue].name : '', r.why]));
  download('redzone-prescreen-' + S.fy + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
}
function initSel() {
  const rows = analyzeRound('pre').filter(r => r.sc && r.reds.length), cap = S.cfg.cap, sel = {};
  rows.forEach(r => sel[r.st.id] = { issue: r.issue, on: false });
  IK.forEach(k => rows.filter(r => r.issue === k).sort((a, b) => a.sc[k] - b.sc[k]).slice(0, cap).forEach(r => sel[r.st.id].on = true));
  Object.values(S.cohort).forEach(c => { if (sel[c.sid]) { sel[c.sid].on = true; sel[c.sid].issue = c.issue; } });
  S.sel = sel;
}
const gradeOf = classId => (className(classId).split('/')[0] || '').trim();
function redByClassHTML(rows) {   // สรุป: แต่ละประเด็น Red Zone มีนักเรียนห้องไหน กี่คน (ตามคอลัมน์ที่จัด) และเลือกแล้วกี่คน
  const cls = S.classes.slice().sort((a, b) => a.name.localeCompare(b.name, 'th', { numeric: true }));
  const body = ISSUES.map(I => { const rs = rows.filter(r => S.sel[r.st.id].issue === I.k), red = rows.filter(r => r.reds.includes(I.k)).length;
    const chips = cls.map(c => { const a = rs.filter(r => r.st.classId === c.id); if (!a.length) return ''; const on = a.filter(r => S.sel[r.st.id].on).length;
      return `<button class="rzc" style="--pc:${I.color}" title="กรองระดับชั้น ${esc(gradeOf(c.id))}" onclick="S.cg='${esc(gradeOf(c.id))}';render()"><b>${esc(c.name)}</b> ${a.length} คน${on ? `<small>เลือก ${on}</small>` : ''}</button>`; }).join('');
    return `<div class="rzrow"><div class="rzh" style="--pc:${I.color}"><b>${I.name}</b><span>${rs.length} คน · ${new Set(rs.map(r => r.st.classId)).size} ห้อง</span>${red > rs.length ? `<small class="mute">แดงทั้งหมด ${red} คน (บางคนอยู่ประเด็นอื่น)</small>` : ''}</div><div class="rzcs">${chips || '<span class="mute small">ไม่มี</span>'}</div></div>`; }).join('');
  return `<div class="rzsum"><div class="row" style="margin-bottom:6px"><b class="grow">นักเรียน Red Zone แยกประเด็นและห้อง</b><span class="small mute">รวม ${rows.length} คน · กดชื่อห้องเพื่อกรองระดับชั้น</span></div>${body}</div>`;
}
function cohortHTML() {
  const rows = analyzeRound('pre').filter(r => r.sc && r.reds.length);
  if (!analyzeRound('pre').some(r => r.sc)) return '<div class="card hint warn">ยังไม่มีผลการประเมินก่อน รอครูส่งผลประเมินก่อน</div>';
  if (!S.sel) initSel();
  const cur = Object.values(S.cohort), gf = S.cg || 'all', only = !!S.cOnly;
  const grades = [...new Set(S.classes.map(c => gradeOf(c.id)))].sort((a, b) => a.localeCompare(b, 'th', { numeric: true }));
  const vis = rows.filter(r => (gf === 'all' || gradeOf(r.st.classId) === gf) && (!only || S.sel[r.st.id].on));
  const onAll = k => rows.filter(r => S.sel[r.st.id].on && S.sel[r.st.id].issue === k);
  const mat = grades.map(g => [g, IK.map(k => onAll(k).filter(r => gradeOf(r.st.classId) === g).length)]);
  const item = (r, k) => { const s = S.sel[r.st.id], multi = r.reds.length > 1;
    return `<label class="citem ${s.on ? 'on' : ''}${multi ? ' drag' : ''}" ${multi ? `draggable="true" ondragstart="dragStart(event,'${r.st.id}','${r.reds.join(',')}')" ondragend="dragEnd()" title="ลากไปวางในประเด็นอื่นที่นักเรียนคนนี้แดงได้"` : ''}>${multi ? '<span class="grip">⠿</span>' : ''}<input type="checkbox" ${s.on ? 'checked' : ''} onchange="S.sel['${r.st.id}'].on=this.checked;render()">
     <span class="cn"><b>${esc(r.st.name)}</b><span class="small mute">${esc(className(r.st.classId))} เลขที่ ${r.st.no}${multi ? ' · <span class="chip r" title="นักเรียนคนนี้แดง ' + r.reds.length + ' ประเด็น อยู่ในคอลัมน์นี้คอลัมน์เดียว (1 คน 1 ประเด็น) ลากหรือเลือกท้ายชื่อเพื่อย้ายได้">แดงอีก: ' + r.reds.filter(x => x !== k).map(x => ISS[x].name).join(', ') + '</span>' : ''}${r.concern && r.concern !== 'none' ? ' · ครูห่วง: ' + ISS[r.concern].name : ''}</span></span>
     <span class="cs">${r.sc[k]}<small>/9</small></span>
     ${multi ? `<select class="cmv" title="ย้ายประเด็น" onclick="event.stopPropagation()" onchange="S.sel['${r.st.id}'].issue=this.value;render()">${ISSUES.filter(I => r.reds.includes(I.k) || I.k === s.issue).map(I => `<option value="${I.k}" ${s.issue === I.k ? 'selected' : ''}>${I.name}</option>`).join('')}</select>` : ''}</label>`; };
  const col = I => { const list = vis.filter(r => S.sel[r.st.id].issue === I.k).sort((a, b) => gradeOf(a.st.classId).localeCompare(gradeOf(b.st.classId), 'th', { numeric: true }) || a.sc[I.k] - b.sc[I.k] || a.st.no - b.st.no);
    const byG = {}; list.forEach(r => (byG[gradeOf(r.st.classId)] = byG[gradeOf(r.st.classId)] || []).push(r));
    const n = onAll(I.k).length, over = n > S.cfg.cap;
    return `<div class="card ccol" style="--ic:${I.color}" data-k="${I.k}" ondragover="dragOver(event,'${I.k}')" ondragleave="this.classList.remove('dok','dno')" ondrop="dropTo(event,'${I.k}')"><div class="cch"><h3>${I.name}</h3><span class="chip ${over ? 'r' : 'g'}">เลือก ${n}/${S.cfg.cap}</span></div><div class="small mute">ผู้ดูแล: ${esc(ownerOf(I.k))}</div>
     <div class="row" style="margin:8px 0"><button class="sm ghost" onclick="colSel('${I.k}',true)">เลือกทั้งหมดที่เห็น</button><button class="sm ghost" onclick="colSel('${I.k}',false)">ล้าง</button></div>
     ${list.length ? Object.entries(byG).map(([g, rs]) => { const non = rs.filter(r => S.sel[r.st.id].on).length; return `<label class="cgh"><input type="checkbox" class="gchk" ${non === rs.length ? 'checked' : ''} ${non && non < rs.length ? 'data-ind="1"' : ''} onchange="gradeSel('${I.k}','${esc(g)}',this.checked)" title="เลือก/ไม่เลือกทั้งชั้น ${esc(g)}"> <span>${esc(g)} <span class="mute">· เลือก ${non}/${rs.length}</span></span><span class="grow"></span><span class="small mute">ติ๊กเลือกทั้งชั้น</span></label>${rs.map(r => item(r, I.k)).join('')}`; }).join('') : '<div class="mute small" style="padding:10px 0">ไม่มีรายชื่อตามตัวกรอง</div>'}</div>`; };
  return `<div class="card"><div class="row"><h3 class="grow" style="margin:0">กลุ่ม Red Zone ที่ยืนยันแล้ว: ${cur.length} คน</h3>${ISSUES.map(I => `<span class="pill" style="--pc:${I.color}">${I.name} ${cur.filter(c => c.issue === I.k).length}</span>`).join(' ')}</div>
   <div class="hint" style="margin-bottom:0">กติกา 1 คน 1 ประเด็น: ระบบจัดเข้าคอลัมน์ให้แล้ว นักเรียนที่แดงหลายประเด็น (มีไอคอน ⠿) <b>ลากไปวางคอลัมน์อื่นได้</b> เฉพาะประเด็นที่ตัวเองแดง หรือใช้ช่องเลือกท้ายชื่อ · ติ๊กเลือกแล้วกดยืนยันด้านล่าง</div></div>
  <div class="grid g21c">
   <div class="card"><h3>ตัวกรอง</h3>
    <div class="sub" style="margin:0 0 8px"><button class="${gf === 'all' ? 'act' : ''}" onclick="S.cg='all';render()">ทุกระดับชั้น</button>${grades.map(g => `<button class="${gf === g ? 'act' : ''}" onclick="S.cg='${esc(g)}';render()">${esc(g)}</button>`).join('')}</div>
    <div class="row"><label class="row"><input type="checkbox" ${only ? 'checked' : ''} onchange="S.cOnly=this.checked;render()"> แสดงเฉพาะที่เลือกแล้ว</label><span class="grow"></span><label>เพดานต่อประเด็น</label><input id="cap" type="number" min="1" value="${S.cfg.cap}" style="width:70px"><button class="sm" onclick="autoPick()">เลือกอัตโนมัติ (คะแนนต่ำสุดก่อน)</button></div>${redByClassHTML(rows)}</div>
   <div class="card"><h3>ที่เลือก แยกระดับชั้น</h3><div class="tw"><table><tr><th>ชั้น</th>${ISSUES.map(I => `<th class="c">${I.name}</th>`).join('')}<th class="c">รวม</th></tr>${mat.map(([g, v]) => `<tr class="${gf === g ? 'hl' : ''}"><td>${esc(g)}</td>${v.map((x, i) => `<td class="c">${x ? `<span class="pill" style="--pc:${ISSUES[i].color}">${x}</span>` : '<span class="mute">–</span>'}</td>`).join('')}<td class="c"><b>${v.reduce((a, b) => a + b, 0)}</b></td></tr>`).join('')}</table></div></div></div>
  <div class="grid g3 ccols">${ISSUES.map(col).join('')}</div>
  <div class="card stickbar"><div class="row"><span class="grow">เลือกแล้ว <b>${rows.filter(r => S.sel[r.st.id].on).length}</b> คน (${ISSUES.map(I => I.name + ' ' + onAll(I.k).length).join(' · ')})</span><button class="ghost" onclick="exportCohortCSV()">⬇ CSV แยกระดับชั้น</button><button class="pri" onclick="confirmCohort()">ยืนยันกลุ่ม Red Zone</button></div></div>`;
}
let DRAG = null;
function dragStart(e, sid, reds) { DRAG = { sid, reds: reds.split(','), from: S.sel[sid].issue }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', sid);
  document.querySelectorAll('.ccol').forEach(c => { const k = c.dataset.k; c.classList.add(k === DRAG.from ? 'dsrc' : DRAG.reds.includes(k) ? 'dcan' : 'dnot'); }); }
function dragEnd() { DRAG = null; document.querySelectorAll('.ccol').forEach(c => c.classList.remove('dsrc', 'dcan', 'dnot', 'dok', 'dno')); }
function dragOver(e, k) { if (!DRAG) return; const ok = DRAG.reds.includes(k) && k !== DRAG.from; e.currentTarget.classList.toggle('dok', ok); e.currentTarget.classList.toggle('dno', !ok && k !== DRAG.from); if (ok) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } }
function dropTo(e, k) { e.preventDefault(); if (!DRAG) return; const d = DRAG; dragEnd(); if (!d.reds.includes(k)) { toast('ย้ายได้เฉพาะประเด็นที่นักเรียนคนนี้อยู่โซนแดง'); return; } if (k === d.from) return; S.sel[d.sid].issue = k; render(); toast('ย้ายไป ' + ISS[k].name + ' แล้ว'); }
function gradeSel(k, g, on) { let n = 0; analyzeRound('pre').filter(r => r.sc && r.reds.length && S.sel[r.st.id] && S.sel[r.st.id].issue === k && gradeOf(r.st.classId) === g && (!S.cOnly || S.sel[r.st.id].on || on)).forEach(r => { S.sel[r.st.id].on = on; n++; }); render(); toast((on ? 'เลือก' : 'ยกเลิก') + 'ทั้งชั้น ' + g + ' · ' + ISS[k].name + ' ' + n + ' คน'); }
function colSel(k, on) { const gf = S.cg || 'all'; analyzeRound('pre').filter(r => r.sc && r.reds.length && S.sel[r.st.id] && S.sel[r.st.id].issue === k && (gf === 'all' || gradeOf(r.st.classId) === gf)).forEach(r => S.sel[r.st.id].on = on); render(); }
function exportCohortCSV() {
  const rows = analyzeRound('pre').filter(r => r.sc && S.sel[r.st.id] && S.sel[r.st.id].on).sort((a, b) => IK.indexOf(S.sel[a.st.id].issue) - IK.indexOf(S.sel[b.st.id].issue) || gradeOf(a.st.classId).localeCompare(gradeOf(b.st.classId), 'th', { numeric: true }) || className(a.st.classId).localeCompare(className(b.st.classId), 'th') || a.st.no - b.st.no);
  const out = [['ประเด็น', 'ระดับชั้น', 'ห้อง', 'เลขที่', 'ชื่อ', 'คะแนนประเด็น (0-9)', 'ผู้ดูแลประเด็น']];
  rows.forEach(r => { const k = S.sel[r.st.id].issue; out.push([ISS[k].name, gradeOf(r.st.classId), className(r.st.classId), r.st.no, r.st.name, r.sc[k], ownerOf(k)]); });
  download('redzone-cohort-' + S.fy + '.csv', toCSV(out), 'text/csv;charset=utf-8');
}
function autoPick() { S.cfg.cap = +$('#cap').value || 10; D.set('settings/main', { cap: S.cfg.cap }); initSel(); Object.values(S.sel).forEach(s => s.on = false); const rows = analyzeRound('pre').filter(r => r.sc && r.reds.length); IK.forEach(k => rows.filter(r => S.sel[r.st.id].issue === k).sort((a, b) => a.sc[k] - b.sc[k]).slice(0, S.cfg.cap).forEach(r => S.sel[r.st.id].on = true)); render(); }
function confirmCohort() {
  const rows = analyzeRound('pre').filter(r => r.sc && S.sel[r.st.id] && S.sel[r.st.id].on);
  ask(`ยืนยันกลุ่ม Red Zone จำนวน <b>${rows.length}</b> คน? รายชื่อเดิมที่ไม่ได้เลือกจะถูกเอาออกจากกลุ่ม (ข้อมูลการประเมินยังอยู่)`, async () => {
    const ops = [], keep = new Set(rows.map(r => r.st.id));
    Object.keys(S.cohort).forEach(id => { if (!keep.has(id)) ops.push({ op: 'del', p: P('cohort') + '/' + id }); });
    const now = Date.now(), next = {};
    rows.forEach(r => { const k = S.sel[r.st.id].issue, d = { sid: r.st.id, name: r.st.name, classId: r.st.classId, no: r.st.no, issue: k, pre: r.sc, zPre: r.z[k], at: (S.cohort[r.st.id] || {}).at || now }; next[r.st.id] = Object.assign({ id: r.st.id }, d); ops.push({ op: 'set', p: P('cohort') + '/' + r.st.id, o: d, replace: true }); });
    await D.batch(ops); S.cohort = next; render(); toast('ยืนยันกลุ่ม Red Zone แล้ว');
  }, 'ยืนยันกลุ่ม');
}

/* ---------- ขั้น 2 ---------- */
function s2HTML() {
  const sub = S.subs.s2, coh = Object.values(S.cohort);
  const head = `<div class="row"><h2 class="grow">ขั้นติดตามเรดโซน</h2><button class="ghost sm" onclick="reload()">🔄 โหลดใหม่</button></div><p class="mute small">ครูผู้รับผิดชอบ KPI จัดกิจกรรม ให้คะแนนตามเครื่องมือ และส่งหลักฐานให้ครูที่ปรึกษา · ครูที่ปรึกษาสังเกตและกรอก KPI บนเว็บรายเดือน · ตรวจกลางทางต้น ก.พ.</p>` + subNav('s2', [['track', 'ติดตามรายเดือน'], ['mid', 'ตรวจกลางทาง']]);
  if (!coh.length) return head + '<div class="card hint warn">ยังไม่มีกลุ่ม Red Zone ที่ยืนยัน <button class="sm" onclick="S.subs.s1=\'cohort\';setTab(\'s1\')">ไปเลือกกลุ่มในขั้นที่ 1</button></div>';
  if (sub === 'mid') return head + midKpiHTML() + `<details class="card" ${S.links.some(l => l.type === 'mid') ? 'open' : ''}><summary><b>ประเมินซ้ำ 9 ข้อกลางทาง (ไม่บังคับ)</b></summary>${linkForm('mid')}${linksList(['mid'])}${midHTML()}</details>`;
  return head + linkForm('mon') + linksList(['mon']) + kpiGroupHTML() + ISSUES.map(I => {
    const cs = coh.filter(c => c.issue === I.k).sort((a, b) => a.classId.localeCompare(b.classId) || a.no - b.no);
    return `<div class="card issue" style="--ic:${I.color}"><h3>${I.name} · ${cs.length} คน</h3><div class="small mute">ผู้ดูแล: ${esc(ownerOf(I.k))}</div>
     <div class="hint small" style="margin:8px 0">อ่านตาราง: <b>ก่อน</b> = คะแนนประเด็นนี้จากการประเมินก่อน (0–9) · ช่องรายเดือน <b>ผ่าน/จำนวน KPI ที่มีผล</b> ของประเด็นนี้ (${I.name}มี ${I.kpis.length} ตัว: ${I.kpis.map(q => q.code).join(', ')}) ตัดสินจากตัวเลขที่ครูที่ปรึกษากรอกจากเครื่องมือวัด · <span class="chip g">เขียว</span> ผ่านอย่างน้อย ${S.cfg.need == null ? 50 : S.cfg.need}% · <span class="chip r">แดง</span> ยังไม่ถึง · “ว่าง n” = KPI ที่เดือนนั้นยังไม่ได้กรอก · <b>สรุปปลายทาง</b> = ผลรอบสุดท้ายที่ใช้ตัดสิน</div>
     <div class="tw"><table><tr><th>นักเรียน</th><th class="c">ก่อน</th>${MONTHS.map(m => `<th class="c">${monthLabel(m)}</th>`).join('')}<th class="c">ร่วมกิจกรรม</th><th class="hide-s">สิ่งที่ทำล่าสุด</th></tr>
     ${cs.map(c => { const ls = Object.values(S.logs).filter(l => l.sid === c.sid).sort((a, b) => b.at - a.at); return `<tr><td>${esc(c.name)}<div class="small mute">${esc(className(c.classId))}/${c.no}</div></td><td class="c">${c.pre[c.issue]} ${chipZ(c.zPre)}</td>
      ${MONTHS.map(m => { const l = S.logs[m + '_' + c.sid]; if (!l) return '<td class="c mute">-</td>'; const p = l.k.filter(x => x === 1).length, ok = l.k.length && 100 * p / l.k.length >= (S.cfg.need == null ? 50 : S.cfg.need), miss = l.k.filter(x => x == null).length; return `<td class="c"><span class="chip ${ok ? 'g' : 'r'}" title="${esc(l.action || '')}">${p}/${l.k.length}</span>${miss ? `<div class="small mute">ว่าง ${miss}</div>` : ''}</td>`; }).join('')}<td class="c small">${partText(c.sid)}</td><td class="hide-s small">${esc(ls[0] ? ls[0].action : '')}</td></tr>`; }).join('')}</table></div></div>`;
  }).join('') + '<p class="small mute">ตัวเลขในช่องเดือน = จำนวน KPI ที่ผ่าน/ทั้งหมดของประเด็นนั้น ตัดสินจากคะแนนในเครื่องมือเดิมของ DE <span class="chip g">ผ่านตามเกณฑ์</span> <span class="chip r">ยังไม่ผ่าน</span> (เกณฑ์ผ่านรายคน: ผ่านอย่างน้อย ' + (S.cfg.need == null ? 50 : S.cfg.need) + '% ของ KPI ในประเด็น) · “ร่วมกิจกรรม” นับจากแบบสังเกต</p>';
}
function kpiGroupHTML() {
  const G = kpiGroup();
  return `<div class="card"><h3>ผล KPI ของกลุ่ม Red Zone (ร้อยละที่ผ่าน · หลักฐานล่าสุดของแต่ละคน)</h3><div class="tw"><table><tr><th>ประเด็น</th><th>KPI</th><th class="c">มีหลักฐาน</th><th class="c">ผ่าน</th><th class="c">ร้อยละที่ผ่าน</th></tr>
   ${G.map(g => g.rows.map((r, i) => `<tr>${i ? '' : `<td rowspan="${g.rows.length}" style="border-left:4px solid ${g.I.color}"><b>${esc(g.I.name)}</b><div class="small mute">${g.n} คน · ผ่านเกณฑ์รายคน ${g.ok} คน</div></td>`}<td>KPI ${r.q.code} ${esc(r.q.t)}</td><td class="c">${r.m}/${g.n}</td><td class="c">${r.p}</td><td class="c"><b>${r.m ? pct(r.p, g.n) + '%' : '-'}</b></td></tr>`).join('')).join('')}</table></div>
   <p class="small mute">ร้อยละคิดจากจำนวนนักเรียนในกลุ่มทั้งหมดของประเด็นนั้น (คนที่ยังไม่มีหลักฐานนับเป็นยังไม่ผ่าน) ใช้รายงานตามคำบรรยาย KPI ใน DE ได้โดยตรง</p></div>`;
}
function partText(sid) { const os = S.obs.filter(o => (o.marks || {})[sid]); if (!os.length) return '<span class="mute">-</span>'; const inn = os.filter(o => o.marks[sid].a).length, cx = obsCtx(S.obs, sid, 'final'); return `${inn}/${os.length} ครั้ง${cx.volH ? '<br>' + cx.volH + ' ชม.' : ''}`; }
function midKpiHTML() {
  const coh = Object.values(S.cohort).sort((a, b) => IK.indexOf(a.issue) - IK.indexOf(b.issue) || a.classId.localeCompare(b.classId) || a.no - b.no);
  const rows = coh.map(c => { const kp = kpiOf(c.sid), k = ISS[c.issue].kpis.map((q, i) => kp && kp.k[i] != null ? kp.k[i] : null); return { c, k }; });
  const miss = rows.filter(r => r.k.every(x => x == null)).length, low = rows.filter(r => r.k.some(x => x === 0)).length;
  return `<div class="card"><h3>ตรวจกลางทาง (ต้น ก.พ.): KPI ตัวไหนยังไม่ถึง</h3><p class="small">เฉพาะกลุ่มแดง · ยังไม่มีข้อมูล <b>${miss}</b> คน · มี KPI ที่ยังไม่ผ่าน <b>${low}</b> คน ให้ครูผู้รับผิดชอบด้านนั้นปรับวิธีช่วยทันที</p>
   <div class="tw"><table><tr><th>นักเรียน</th><th>ประเด็น</th><th>KPI (จากข้อมูลล่าสุดบนเว็บ)</th></tr>${rows.map(({ c, k }) => `<tr><td>${esc(c.name)}<div class="small mute">${esc(className(c.classId))}/${c.no}</div></td><td>${ISS[c.issue].name}</td><td>${ISS[c.issue].kpis.map((q, i) => `<span class="chip ${k[i] === 1 ? 'g' : k[i] === 0 ? 'r' : 'n'}" title="${esc(q.t)}">${q.code} ${k[i] === 1 ? '✓' : k[i] === 0 ? '✗' : 'ยังไม่มีข้อมูล'}</span>`).join(' ')}</td></tr>`).join('')}</table></div></div>`;
}
function midHTML() {
  const rows = Object.values(S.cohort).map(c => { const m = sums(S.ratings['mid_' + c.sid]); return { c, m }; }).filter(x => x.m);
  if (!rows.length) return '<div class="card mute">ยังไม่มีผลตรวจกลางทาง</div>';
  return `<div class="card"><h3>เปรียบเทียบก่อน → กลางทาง (เฉพาะประเด็นที่นักเรียนอยู่)</h3><div class="tw"><table><tr><th>นักเรียน</th><th>ประเด็น</th><th class="c">ก่อน</th><th class="c">กลางทาง</th><th class="c">เปลี่ยน</th></tr>
   ${rows.map(({ c, m }) => { const a = c.pre[c.issue], b = m[c.issue], d = b - a; return `<tr><td>${esc(c.name)}</td><td>${ISS[c.issue].name}</td><td class="c">${a} ${chipZ(zoneOf(a, S.cfg.cut))}</td><td class="c">${b} ${chipZ(zoneOf(b, S.cfg.cut))}</td><td class="c"><span class="chip ${d > 0 ? 'g' : d < 0 ? 'r' : 'n'}">${d > 0 ? '+' : ''}${d}</span></td></tr>`; }).join('')}</table></div></div>`;
}

/* ---------- ขั้น 3 ---------- */
function s3HTML() {
  const sub = S.subs.s3;
  return `<div class="row"><h2 class="grow">ขั้นประเมินตัดสินเรดโซน</h2><button class="ghost sm" onclick="reload()">🔄 โหลดใหม่</button></div><p class="mute small">ประเมินซ้ำด้วยข้อคำถามชุดเดิม + หลักฐาน KPI สรุปปลายทาง → นับนักเรียนกลุ่มแดงที่ขยับ</p>` +
    subNav('s3', [['links', '① ลิงก์ประเมินหลัง'], ['result', '② ผลการตัดสิน']]) +
    (sub === 'links' ? (S.classes.length ? linkForm('post') + linksList(['post']) + (Object.keys(S.cohort).length ? '<div class="card hint">หลักฐาน KPI ปลายทาง: ให้ครูที่ปรึกษาเปิดลิงก์ติดตามรายระดับชั้นเดิม แล้วเลือกเดือน “สรุปปลายทาง” กรอกตัวเลขจากเอกสารของแต่ละคนก่อนตัดสิน <button class="sm" onclick="S.subs.s2=\'track\';setTab(\'s2\')">ไปที่ลิงก์ติดตาม</button></div>' : '') : needRoster()) : resultHTML());
}
function summarize(J) {
  return ISSUES.map(I => { const rs = J.filter(j => j.k === I.k), m = rs.filter(j => j.po != null);
    const cnt = s => rs.filter(j => j.status === s).length, zc = z => m.filter(j => j.zF === z).length;
    return { I, n: rs.length, m: m.length, ok: cnt('ok'), review: cnt('review'), nokpi: cnt('nokpi'), same: cnt('same'), down: cnt('down'), g: zc('g'), y: zc('y'), r: zc('r'), moved: m.filter(j => j.moved).length }; });
}
function resultHTML() {
  const J = judge(); if (!J.length) return '<div class="card hint warn">ยังไม่มีกลุ่ม Red Zone ที่ยืนยันในขั้นที่ 1</div>';
  const sm = summarize(J), tot = k => sm.reduce((a, s) => a + s[k], 0), cfg = S.cfg;
  const others = S.students.filter(s => !S.cohort[s.id]).map(s => { const a = sums(S.ratings['pre_' + s.id]), b = sums(S.ratings['post_' + s.id]); return a && b ? IK.reduce((x, k) => x + (b[k] - a[k]), 0) / 3 : null; }).filter(x => x != null);
  const mine = J.filter(j => j.gain != null).map(j => j.gain);
  const avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : '-';
  const text = ['สรุปผลนักเรียนกลุ่ม Red Zone ปีงบประมาณ ' + S.fy, ...sm.map(s => `${s.I.name}: กลุ่มเป้าหมาย ${s.n} คน ประเมินหลัง ${s.m} คน หลังกิจกรรมเขียว ${s.g} เหลือง ${s.y} แดง ${s.r} | สำเร็จ (โซนดีขึ้นและผ่าน KPI) ${s.ok} คน (${pct(s.ok, s.n)}%) รอทบทวน ${s.review} ยังไม่ขยับ ${s.same} ลดลง ${s.down}`), `รวม: กลุ่มเป้าหมาย ${tot('n')} คน สำเร็จ ${tot('ok')} คน (${pct(tot('ok'), tot('n'))}%) ขยับขึ้น (ตามคะแนนครู) ${tot('moved')} คน (${pct(tot('moved'), tot('n'))}%)`, 'ผล KPI (ร้อยละนักเรียน Red Zone ที่ผ่าน):', ...kpiGroup().flatMap(g => g.rows.map(r => `KPI ${r.q.code} ${r.q.t}: ผ่าน ${r.p}/${g.n} คน (${pct(r.p, g.n)}%)`))].join('\n');
  window._sumText = text;
  return `<div class="kpis"><div class="kpi"><b>${tot('n')}</b><span>กลุ่ม Red Zone</span></div><div class="kpi"><b>${tot('ok')}</b><span>สำเร็จ (${pct(tot('ok'), tot('n'))}%)</span></div><div class="kpi"><b>${tot('moved')}</b><span>ขยับตามคะแนนครู (${pct(tot('moved'), tot('n'))}%)</span></div><div class="kpi"><b>${tot('review') + tot('nokpi')}</b><span>รอทบทวน/รอหลักฐาน KPI</span></div></div>
  <div class="grid g3">${sm.map(s => `<div class="card issue" style="--ic:${s.I.color}"><h3>${s.I.name}</h3><div class="small">กลุ่มเป้าหมาย ${s.n} คน · ประเมินหลังแล้ว ${s.m}</div><div class="small mute" style="margin:6px 0 2px">โซนหลังกิจกรรม (คะแนนครูที่ปรึกษา)</div>${zbar(s.g, s.y, s.r)}
   <div class="small" style="margin-top:8px"><span class="chip g">สำเร็จ ${s.ok}</span> <span class="chip y">ทบทวน ${s.review}</span> <span class="chip b">รอ KPI ${s.nokpi}</span> <span class="chip r">ไม่ขยับ ${s.same + s.down}</span></div><b class="kt" style="font-size:22px;color:${s.I.color}">${pct(s.ok, s.n)}%</b> <span class="small mute">ของกลุ่มเป้าหมายสำเร็จ</span></div>`).join('')}</div>${kpiGroupHTML()}
  <div class="card"><h3>เปรียบเทียบการเปลี่ยนแปลงเฉลี่ย (คะแนนครู เพิ่ม/ลดต่อประเด็น)</h3><div class="row"><span class="chip r">กลุ่ม Red Zone ${avg(mine)} คะแนน (n=${mine.length})</span><span class="chip n">นักเรียนกลุ่มอื่น ${avg(others)} คะแนน (n=${others.length})</span></div><p class="small mute">กลุ่มที่เริ่มจากคะแนนต่ำมักเพิ่มขึ้นเองบางส่วนตอนวัดซ้ำ (ถดถอยสู่ค่าเฉลี่ย) จึงควรอ่านตัวเลขนี้คู่กับกลุ่มเปรียบเทียบและเรื่องเล่ารายกรณี</p></div>
  <div class="card"><h3>ผลรายคน</h3><div class="tw"><table><tr><th>นักเรียน</th><th>ประเด็น</th><th class="c">ก่อน</th><th class="c">หลัง</th><th class="c">+/-</th><th class="c">KPI ของประเด็น</th><th>สถานะ</th></tr>
  ${J.map(j => `<tr><td>${esc(j.c.name)}<div class="small mute">${esc(className(j.c.classId))}/${j.c.no}</div></td><td>${ISS[j.k].name}</td><td class="c">${j.pre} ${chipZ(j.zPre)}</td><td class="c">${j.po == null ? '-' : j.po + ' ' + (chipZ(j.zPost))}</td><td class="c">${j.gain == null ? '-' : (j.gain > 0 ? '+' : '') + j.gain}</td><td class="c">${kpiCell(j.kp)}</td><td><span class="chip ${STATUS[j.status][1]}">${STATUS[j.status][0]}</span></td></tr>`).join('')}</table></div>
  <p class="small mute">เกณฑ์: ขยับ = โซนดีขึ้นอย่างน้อย 1 ขั้น · ยืนยัน = ผ่าน KPI ของประเด็นตนเองอย่างน้อย ${cfg.need == null ? 50 : cfg.need}% (ตัดสินผ่าน/ไม่ผ่านจากเครื่องมือเดิมใน DE ปรับได้ใน ตั้งค่า)</p></div>
  <div class="card"><h3>ข้อความสรุปสำหรับนำเสนอ (DE ปลายน้ำ)</h3><pre style="white-space:pre-wrap;font-family:inherit;margin:0" class="small">${esc(text)}</pre><div class="row noprint" style="margin-top:8px"><button class="sm" onclick="copyPreview('ตัวอย่างข้อความสรุป',window._sumText)">คัดลอก</button><button class="sm ghost" onclick="exportResultCSV()">⬇ ส่งออกผลรายคน (CSV)</button><button class="sm ghost" onclick="print()">🖨 พิมพ์</button></div></div>`;
}
function exportResultCSV() {
  const rows = [['ห้อง', 'เลขที่', 'ชื่อ', 'ประเด็น', 'คะแนนก่อน', 'สีก่อน', 'คะแนนหลัง', 'สีหลัง', 'เปลี่ยน', 'KPI ที่ผ่าน', 'KPI ทั้งหมด', 'ผ่านเกณฑ์ KPI', 'สถานะ']];
  judge().forEach(j => rows.push([className(j.c.classId), j.c.no, j.c.name, ISS[j.k].name, j.pre, ZN[j.zPre] || '', j.po == null ? '' : j.po, ZN[j.zPost] || '', j.gain == null ? '' : j.gain, j.kp ? j.kp.p : '', j.kp ? j.kp.n : '', j.kp ? (j.kp.ok ? 'ผ่าน' : 'ไม่ผ่าน') : '', STATUS[j.status][0]]));
  download('redzone-result-' + S.fy + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
}

/* ---------- โหมดผู้ใช้งาน (พรีวิวมุมมองครู) ---------- */
function userPreviewHTML() {
  const ls = S.links.slice(0, 8);
  return `<main><div class="card"><h3>มุมมองของครู (ผู้ใช้งาน)</h3><p class="small">ครูไม่ต้องล็อกอิน เปิดลิงก์ที่แอดมินส่งให้ แล้วกรอกชื่อ ประเมินนักเรียนทีละคนบนมือถือ ระบบบันทึกอัตโนมัติ ครูหลายคนเปิดลิงก์เดียวกันแบ่งกันประเมินได้</p>
  ${ls.length ? ls.map(l => `<div class="linkrow"><div class="grow"><b>${ROUND_NAME[l.type]}</b> · ${esc(linkTitle(l))} ${l.label ? '· ' + esc(l.label) : ''}</div><button class="sm" onclick="previewLink('${l.id}')">ดูพรีวิว</button><button class="sm ghost" onclick="copyLink('${l.id}')">คัดลอกลิงก์</button></div>`).join('') : '<div class="hint warn">ยังไม่มีลิงก์ สร้างได้ที่ขั้นที่ 1</div>'}</div></main>`;
}
function previewLink(id) { const l = S.links.find(x => x.id === id); teacherPreview(Object.assign({}, l, { id })); render(); scrollTo(0, 0); }

/* ---------- ตั้งค่า ---------- */
function setHTML() {
  const sub = S.subs.set;
  return `<h2>ตั้งค่า</h2>` + subNav('set', [['brand', 'ชื่อ โลโก้ ไอคอน'], ['params', 'ปีงบประมาณ เกณฑ์ ผู้รับผิดชอบ'], ['teachers', 'ครู'], ['tools', 'เครื่องมือ KPI'], ['roster', 'ทะเบียนนักเรียน'], ['data', 'ข้อมูล ส่งออก ล้างข้อมูล']]) + ({ brand: brandHTML, params: paramsHTML, teachers: teachersHTML, tools: toolsHTML, roster: rosterHTML, data: dataHTML })[sub]();
}
function brandHTML() {
  const c = S.cfg;
  return `<div class="card"><h3>ชื่อระบบ</h3><div class="grid g2"><div><label>ชื่อโรงเรียน</label><input id="b-school" value="${esc(c.schoolName)}"></div><div><label>ชื่อระบบ</label><input id="b-title" value="${esc(c.appTitle)}"></div></div><div style="margin-top:10px"><button class="pri" onclick="saveBrand()">บันทึกชื่อ</button></div></div>
  <div class="grid g2"><div class="card"><h3>โลโก้ระบบ</h3><div class="row"><img src="${esc(logoSrc())}" style="width:84px;height:84px;object-fit:contain;border:1px solid var(--line);border-radius:12px;background:#fff"><div class="grow"><input type="file" id="f-logo" accept="image/*" onchange="uploadBrand('logo')"><div class="small mute">PNG/JPG ย่อให้อัตโนมัติ (สูงสุด 256 px)</div></div></div><div style="margin-top:8px"><button class="sm dng" onclick="resetBrand('logo')">คืนค่าเริ่มต้น</button></div></div>
  <div class="card"><h3>ไอคอนแท็บเบราว์เซอร์ (Favicon)</h3><div class="row"><img src="${esc(c.fav || 'favicon-32.png')}" style="width:48px;height:48px;object-fit:contain;border:1px solid var(--line);border-radius:10px;background:#fff"><div class="grow"><input type="file" id="f-fav" accept="image/*" onchange="uploadBrand('fav')"><div class="small mute">ภาพจัตุรัสชัดเจน (ย่อเป็น 64 px)</div></div></div><div class="row" style="margin-top:8px"><button class="sm" onclick="favFromLogo()">ใช้โลโก้เป็นไอคอน</button><button class="sm dng" onclick="resetBrand('fav')">คืนค่าเริ่มต้น</button></div></div></div>`;
}
async function saveBrand() { S.cfg.schoolName = $('#b-school').value.trim() || DEF.schoolName; S.cfg.appTitle = $('#b-title').value.trim() || DEF.appTitle; await D.set('settings/main', { schoolName: S.cfg.schoolName, appTitle: S.cfg.appTitle }); applyBrand(); render(); toast('บันทึกแล้ว'); }
async function uploadBrand(kind) {
  const f = $('#f-' + kind).files[0]; if (!f) return;
  try {
    if (kind === 'logo') { const d = await imgToDataURL(f, 256); S.cfg.logo = d; S.cfg.touch = await resizeDataURL(d, 180); await D.set('settings/main', { logo: d, touch: S.cfg.touch }); }
    else { const d = await imgToDataURL(f, 64); S.cfg.fav = await resizeDataURL(d, 64); await D.set('settings/main', { fav: S.cfg.fav }); }
    applyBrand(); render(); toast('อัปเดตแล้ว');
  } catch (e) { toast('อัปโหลดไม่สำเร็จ'); }
}
async function favFromLogo() { if (!S.cfg.logo) { const r = await fetch('logo.png'); const b = await r.blob(); S.cfg.fav = await resizeDataURL(await imgToDataURL(b, 256), 64); } else S.cfg.fav = await resizeDataURL(S.cfg.logo, 64); await D.set('settings/main', { fav: S.cfg.fav }); applyBrand(); render(); toast('ตั้งไอคอนจากโลโก้แล้ว'); }
async function resetBrand(kind) { const o = kind === 'logo' ? { logo: '', touch: '' } : { fav: '' }; Object.assign(S.cfg, o); await D.set('settings/main', o); if (!S.cfg.fav) document.querySelectorAll('link[rel=icon]').forEach(l => l.setAttribute('href', l.getAttribute('sizes') === '16x16' ? 'favicon-16.png' : 'favicon-32.png')); applyBrand(); render(); toast('คืนค่าแล้ว'); }

function paramsHTML() {
  const c = S.cfg;
  return `<div class="card"><h3>ปีงบประมาณ</h3><div class="row"><label>ปีที่ใช้งาน</label><select onchange="setFY(this.value)">${c.years.map(y => `<option ${y == S.fy ? 'selected' : ''}>${y}</option>`).join('')}</select><input id="newfy" type="number" placeholder="เพิ่มปี เช่น 2571" style="width:150px"><button class="sm" onclick="addFY()">+ เพิ่มปีงบประมาณ</button></div><p class="small mute">ข้อมูลทะเบียน การประเมิน และลิงก์ แยกตามปีงบประมาณ ปีเก่ายังเปิดดูและส่งออกได้</p></div>
  <div class="card"><h3>เกณฑ์และการตัดสิน</h3><div class="grid g4">
   <div><label>แดง ถึงคะแนน (0-9)</label><input id="p-red" type="number" value="${c.cut.red}"></div><div><label>เหลือง ถึงคะแนน</label><input id="p-yel" type="number" value="${c.cut.yellow}"></div>
   <div><label>เพดานกลุ่มแดงต่อประเด็น</label><input id="p-cap" type="number" value="${c.cap}"></div>
   <div><label>ต้องผ่าน KPI ของประเด็นอย่างน้อย (%)</label><input id="p-need" type="number" min="1" max="100" value="${c.need == null ? 50 : c.need}"></div></div></div>
  <div class="card"><h3>ผู้รับผิดชอบประเด็น</h3><div class="grid g3">${ISSUES.map(I => `<div><label>${I.name}</label><input id="p-own-${I.k}" value="${esc(ownerOf(I.k))}"></div>`).join('')}</div><div style="margin-top:12px"><button class="pri" onclick="saveParams()">บันทึกการตั้งค่า</button></div></div>`;
}
async function addFY() { const y = +$('#newfy').value; if (!(y > 2500 && y < 2700)) { toast('กรอกปี พ.ศ. ให้ถูกต้อง'); return; } if (!S.cfg.years.includes(y)) S.cfg.years = [...S.cfg.years, y].sort(); await D.set('settings/main', { years: S.cfg.years }); await setFY(y); toast('เพิ่มปีงบประมาณ ' + y + ' แล้ว'); }
async function saveParams() {
  const v = id => +$('#' + id).value, red = v('p-red'), yel = v('p-yel');
  if (!(red >= 0 && yel > red && yel <= 8)) { toast('เกณฑ์สีไม่ถูกต้อง'); return; }
  Object.assign(S.cfg, { cut: { red, yellow: yel }, cap: v('p-cap') || 10, need: Math.min(100, Math.max(1, v('p-need') || 50)) });
  IK.forEach(k => S.cfg.owners[k] = $('#p-own-' + k).value.trim());
  await D.set('settings/main', { cut: S.cfg.cut, cap: S.cfg.cap, need: S.cfg.need, owners: S.cfg.owners, fy: S.fy }); S.sel = null; render(); toast('บันทึกการตั้งค่าแล้ว');
}

function rosterHTML() {
  return `<div class="card"><h3>นำเข้ารายชื่อนักเรียนและห้อง ด้วยไฟล์ template</h3>
   <ol class="small"><li>ดาวน์โหลดไฟล์ template แล้วเปิดด้วย Excel / Google Sheets</li><li>กรอกคอลัมน์ <b>ชั้น/ห้อง · เลขที่ · ชื่อ-สกุล · ครูที่ปรึกษา</b> (ชื่อ-สกุลครู คั่นด้วยจุลภาคถ้ามีหลายคน · ไม่บังคับ) ได้หลายห้องในไฟล์เดียว</li><li>บันทึกเป็น .csv หรือ .xlsx แล้วเลือกไฟล์ด้านล่าง</li></ol>
   <div class="row"><button class="pri" onclick="dlTemplate()">⬇ ดาวน์โหลด template (.csv)</button></div>
   <div class="drop" style="margin-top:10px"><input type="file" id="ros-file" accept=".csv,.tsv,.txt,.xlsx,.xls" onchange="readRosterFile(this.files[0])"><div class="small mute" style="margin-top:6px">ชื่อซ้ำกับของเดิม (ห้อง+เลขที่เดียวกัน) จะอัปเดต ไม่ซ้ำซ้อน</div></div>
   <div id="ros-prev"></div>
   <details style="margin-top:10px"><summary class="small">หรือวางข้อความจาก Excel (เลขที่, ชื่อ-สกุล, ห้อง)</summary><textarea id="ros-txt" rows="5" placeholder="1&#9;เด็กชายตัวอย่าง หนึ่ง&#9;ม.1/1"></textarea><div class="row" style="margin-top:8px"><button onclick="importRosterText()">นำเข้าจากข้อความ</button></div></details>
   <div class="small mute" style="margin-top:8px">ตอนนี้มี ${S.students.length} คน ${S.classes.length} ห้อง</div></div>
  ${stuCardHTML()}
  <div class="card"><h3>ห้องเรียนและครูที่ปรึกษา</h3><p class="small mute" style="margin-top:-4px">ลำดับที่กดเลือกคือลำดับการแบ่งเลขที่ เช่น ครูคนแรกได้ครึ่งแรกของห้อง · แก้รายชื่อครูได้ที่ ตั้งค่า &gt; ครู</p>${S.classes.length ? `<div class="tw"><table><tr><th>ห้อง</th><th class="c">นักเรียน</th><th>ครูที่ปรึกษา (กดเลือกได้หลายคน ใช้แบ่งลิงก์ประเมิน)</th><th></th></tr>${S.classes.map(c => `<tr><td><b>${esc(c.name)}</b></td><td class="c">${S.students.filter(s => s.classId === c.id).length}</td><td><div class="chips tpick">${TCH().map(t => `<button class="${homeroom(c).includes(t.name) ? 'on' : ''}" title="${esc(t.name)}" onclick="toggleHR('${esc(c.id)}','${esc(t.name)}')">${esc(t.name)}</button>`).join('')}</div>${!homeroom(c).length && c.teachers ? `<div class="small mute">จากไฟล์: ${esc(c.teachers)}</div>` : ''}</td><td><button class="sm dng" onclick="delClass('${esc(c.id)}')">ลบห้อง</button></td></tr>`).join('')}</table></div>` : '<span class="mute">ยังไม่มีห้อง</span>'}</div>`;
}
/* ---------- แก้ไข / ลบ ข้อมูลนักเรียนรายคน ---------- */
function stuCardHTML() {
  if (!S.students.length) return '';
  const f = S.stu = S.stu || { cls: 'all', q: '' };
  if (f.cls !== 'all' && !S.classes.some(c => c.id === f.cls)) f.cls = 'all';
  const rows = S.students.filter(s => f.cls === 'all' || s.classId === f.cls).sort((a, b) => className(a.classId).localeCompare(className(b.classId), 'th', { numeric: true }) || a.no - b.no);
  return `<div class="card" id="stu-card"><h3>แก้ไข / ลบ ข้อมูลนักเรียน</h3>
    <div class="row"><select style="max-width:160px" onchange="S.stu.cls=this.value;render()"><option value="all">ทุกห้อง</option>${S.classes.map(c => `<option value="${esc(c.id)}" ${f.cls === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <input class="grow" type="search" placeholder="ค้นหาชื่อหรือเลขที่" value="${esc(f.q)}" oninput="stuFilter(this.value)">
      <button class="sm dng" id="stu-bulk" onclick="stuDeleteChecked()" disabled>ลบที่เลือก</button></div>
    <div class="tw stulist"><table><tr><th class="c"><input type="checkbox" id="stu-all" title="เลือกทั้งหมดที่แสดง" onchange="stuCheckAll(this.checked)"></th><th>ห้อง</th><th class="c">เลขที่</th><th>ชื่อ-สกุล</th><th></th></tr>
    ${rows.map(s => `<tr class="stu-row" data-q="${esc((s.no + ' ' + s.name).toLowerCase())}" ${f.q && !(s.no + ' ' + s.name).toLowerCase().includes(f.q.toLowerCase()) ? 'style="display:none"' : ''}><td class="c"><input type="checkbox" class="stu-ck" value="${esc(s.id)}" onchange="stuCount()"></td><td>${esc(className(s.classId))}</td><td class="c">${s.no}</td><td>${esc(s.name)}${S.cohort[s.id] ? ' <span class="chip r">Red Zone</span>' : ''}</td><td class="stu-act"><button class="sm" onclick="stuEdit('${esc(s.id)}')">✏️ แก้ไข</button> <button class="sm dng" onclick="stuDelete(['${esc(s.id)}'])">ลบ</button></td></tr>`).join('')}</table></div></div>`;
}
function stuFilter(q) { S.stu.q = q; document.querySelectorAll('.stu-row').forEach(r => { const on = r.dataset.q.includes(q.trim().toLowerCase()); r.style.display = on ? '' : 'none'; if (!on) r.querySelector('.stu-ck').checked = false; }); stuCount(); }
function stuCheckAll(on) { document.querySelectorAll('.stu-row').forEach(r => { if (r.style.display !== 'none') r.querySelector('.stu-ck').checked = on; }); stuCount(); }
function stuCount() { const n = document.querySelectorAll('.stu-ck:checked').length, b = $('#stu-bulk'); if (b) { b.disabled = !n; b.textContent = n ? 'ลบที่เลือก (' + n + ')' : 'ลบที่เลือก'; } }
function stuDeleteChecked() { stuDelete([...document.querySelectorAll('.stu-ck:checked')].map(e => e.value)); }
function stuEdit(id) {
  const s = S.students.find(x => x.id === id); if (!s) return;
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal';
  m.innerHTML = `<div class="box"><h3>แก้ไขข้อมูลนักเรียน</h3><label>ชื่อ-สกุล</label><input id="se-name" value="${esc(s.name)}"><label>เลขที่</label><input id="se-no" type="number" min="1" value="${s.no}"><label>ห้อง</label><select id="se-cls">${S.classes.map(c => `<option value="${esc(c.id)}" ${c.id === s.classId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <div class="row" style="margin-top:14px;justify-content:flex-end"><button onclick="closeModal()">ยกเลิก</button><button class="pri" onclick="stuSave('${esc(id)}')">บันทึก</button></div></div>`;
  document.body.appendChild(m);
}
// รายชื่อในลิงก์เป็นสำเนา ต้องแก้ตาม ไม่เช่นนั้นครูยังเห็นข้อมูลเดิม
function stuLinkOps(change) {
  const ops = [], upd = [];
  S.links.forEach(l => { const before = l.roster || [], after = change(l, before); if (after && JSON.stringify(after) !== JSON.stringify(before)) { ops.push({ op: 'set', p: P('links') + '/' + l.id, o: { roster: after } }); upd.push([l, after]); } });
  return { ops, apply: () => upd.forEach(([l, r]) => l.roster = r) };
}
async function stuSave(id) {
  const s = S.students.find(x => x.id === id); if (!s) return;
  const name = $('#se-name').value.trim().replace(/\s+/g, ' '), no = parseInt($('#se-no').value, 10), classId = $('#se-cls').value;
  if (!name || !(no > 0)) { toast('กรุณาใส่ชื่อ-สกุล และเลขที่ให้ถูกต้อง'); return; }
  const dup = S.students.find(x => x.id !== id && x.classId === classId && x.no === no);
  if (dup) { toast('เลขที่ ' + no + ' ของห้อง ' + className(classId) + ' ซ้ำกับ ' + dup.name); return; }
  const moved = classId !== s.classId, co = S.cohort[id], cls = className(classId), ops = [{ op: 'set', p: P('students') + '/' + id, o: { name, no, classId } }];
  if (co) ops.push({ op: 'set', p: P('cohort') + '/' + id, o: { name, no, classId } });
  // ย้ายห้อง: เอาออกจากลิงก์ห้องเดิม แล้วใส่ในลิงก์ของห้องใหม่ (ลิงก์ที่ช่วงเลขที่ตรงกัน)
  const target = {};
  if (moved) ['pre', 'mid', 'post'].forEach(t => { const ls = S.links.filter(l => l.type === t && l.classId === classId).sort((a, b) => (a.from || 0) - (b.from || 0)); const l = ls.find(l => (!l.from || no >= l.from) && (!l.to || no <= l.to)) || ls[ls.length - 1]; if (l && (t !== 'mid' || co)) target[l.id] = true; });
  const L = stuLinkOps((l, ro) => {
    const has = ro.some(r => r.sid === id);
    const leaving = has && moved && (l.classId ? l.classId !== classId : l.grade && l.grade !== gradeOf(classId));
    if (leaving) return ro.filter(r => r.sid !== id);
    if (has) return ro.map(r => { if (r.sid !== id) return r; const n = Object.assign({}, r, { name, classId }); if ('cno' in r) n.cno = no; else n.no = no; if ('cls' in r) n.cls = cls; return n; }).sort((a, b) => l.classId ? a.no - b.no : 0);
    if (target[l.id]) return [...ro, { sid: id, no, name, classId }].sort((a, b) => a.no - b.no);
    if (moved && co && l.type === 'mon' && l.grade === gradeOf(classId)) return [...ro, { sid: id, no: Math.max(0, ...ro.map(r => r.no)) + 1, cno: no, name, classId, cls, issue: co.issue }];
    return ro;
  });
  await D.batch(ops.concat(L.ops)); L.apply(); closeModal(); S.sel = null; await loadAll(); render(); toast('บันทึกข้อมูลนักเรียนแล้ว');
}
function stuDelete(ids) {
  const set = new Set(ids), list = S.students.filter(s => set.has(s.id)); if (!list.length) return;
  const rated = Object.values(S.ratings).filter(r => set.has(r.sid)).length, logged = Object.values(S.logs).filter(r => set.has(r.sid)).length;
  const who = list.length === 1 ? '<b>' + esc(list[0].name) + '</b> (' + esc(className(list[0].classId)) + ' เลขที่ ' + list[0].no + ')' : 'นักเรียน <b>' + list.length + '</b> คน';
  ask(`ลบ ${who}?<br><span class="small">จะลบชื่อ ผลประเมิน ${rated} รายการ บันทึกติดตาม ${logged} รายการ และการอยู่ในกลุ่ม Red Zone · <b>กู้คืนไม่ได้</b> (ส่งออกข้อมูลเก็บไว้ก่อนได้ที่ ข้อมูล ส่งออก ล้างข้อมูล)</span>`, async () => {
    const ops = [];
    list.forEach(s => { ops.push({ op: 'del', p: P('students') + '/' + s.id }); if (S.cohort[s.id]) ops.push({ op: 'del', p: P('cohort') + '/' + s.id }); });
    Object.values(S.ratings).filter(r => set.has(r.sid)).forEach(r => ops.push({ op: 'del', p: P('ratings') + '/' + r.id }));
    Object.values(S.logs).filter(r => set.has(r.sid)).forEach(r => ops.push({ op: 'del', p: P('logs') + '/' + r.id }));
    S.obs.forEach(o => { if (!Object.keys(o.marks || {}).some(k => set.has(k))) return; const d = Object.assign({}, o, { marks: Object.fromEntries(Object.entries(o.marks).filter(([k]) => !set.has(k))) }); delete d.id; ops.push({ op: 'set', p: P('obs') + '/' + o.id, o: d, replace: true }); });
    const L = stuLinkOps((l, ro) => ro.filter(r => !set.has(r.sid)));
    await D.batch(ops.concat(L.ops)); S.sel = null; await loadAll(); render(); toast('ลบข้อมูลนักเรียนแล้ว ' + list.length + ' คน');
  }, 'ลบข้อมูล');
}
// ใช้ตอนนำเข้า: ห้อง+เลขที่ตรงกับคนเดิม = อัปเดตคนเดิม (แม้รหัสเดิมจะไม่ตรง เพราะเคยแก้เลขที่หรือย้ายห้อง) ไม่ทับคนอื่น
function stuIdFor(classId, no, used) {
  const old = S.students.find(s => s.classId === classId && s.no === no); let id = old ? old.id : classId + '-' + String(no).padStart(2, '0');
  if (!old) { const taken = x => used.has(x) || S.students.some(s => s.id === x); while (taken(id)) id = classId + '-' + String(no).padStart(2, '0') + '-' + uid(4); }
  used.add(id); return id;
}
function dlTemplate() {
  const rows = [['ชั้น/ห้อง', 'เลขที่', 'ชื่อ-สกุล', 'ครูที่ปรึกษา'], ['ม.1/1', 1, 'เด็กชายตัวอย่าง หนึ่ง', 'นายวิทยา ใหม่คามิ, นางสาววิไลจิตร จันแจ้ง'], ['ม.1/1', 2, 'เด็กหญิงตัวอย่าง สอง', 'นายวิทยา ใหม่คามิ, นางสาววิไลจิตร จันแจ้ง'], ['ม.2/1', 1, 'เด็กชายตัวอย่าง สาม', 'นายเดชา วงศ์เจริญ']];
  const csv = '\ufeff' + rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\r\n');
  const u = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), el = document.createElement('a');
  el.href = u; el.download = 'template-รายชื่อนักเรียน.csv'; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
}
function parseCSV(t) {
  const d = (t.split(/\r?\n/)[0].match(/\t/g) || []).length > (t.split(/\r?\n/)[0].match(/,/g) || []).length ? '\t' : ',', rows = []; let r = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === d) { r.push(f); f = ''; }
    else if (ch === '\n') { r.push(f); rows.push(r); r = []; f = ''; } else if (ch !== '\r') f += ch; }
  if (f || r.length) { r.push(f); rows.push(r); } return rows;
}
let ROS_PENDING = null;
async function readRosterFile(file) {
  if (!file) return; let rows;
  try {
    if (/\.xlsx?$/i.test(file.name)) {
      if (!window.XLSX) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('โหลดตัวอ่าน Excel ไม่ได้ ให้บันทึกเป็น .csv แล้วลองใหม่')); document.head.appendChild(s); });
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    } else rows = parseCSV((await file.text()).replace(/^\ufeff/, ''));
  } catch (e) { toast(e.message); return; }
  rows = rows.map(r => r.map(x => String(x == null ? '' : x).trim())).filter(r => r.some(Boolean));
  const h = rows[0] || [], col = (re, d) => { const i = h.findIndex(x => re.test(x)); return i < 0 ? d : i; };
  const hasHead = h.some(x => /ห้อง|ชั้น|เลขที่|ชื่อ/.test(x)), cC = hasHead ? col(/ชั้น|ห้อง/, 0) : 0, cN = hasHead ? col(/เลขที่/, 1) : 1, cM = hasHead ? col(/ชื่อ/, 2) : 2, cT = hasHead ? col(/ครู/, 3) : 3;
  const out = [], bad = [], seen = new Set();
  rows.slice(hasHead ? 1 : 0).forEach((r, i) => {
    const cn = r[cC], no = parseInt(r[cN], 10), name = r[cM];
    if (!cn || !name || !no) { bad.push(i + (hasHead ? 2 : 1)); return; }
    const key = slug(cn) + '-' + no; if (seen.has(key)) { bad.push(i + (hasHead ? 2 : 1)); return; } seen.add(key);
    out.push({ cn, no, name, teacher: r[cT] || '' });
  });
  ROS_PENDING = out;
  const by = {}; out.forEach(x => by[x.cn] = (by[x.cn] || 0) + 1);
  $('#ros-prev').innerHTML = out.length ? `<div class="card hint ok" style="margin-top:10px">พบนักเรียน <b>${out.length}</b> คน ใน <b>${Object.keys(by).length}</b> ห้อง: ${Object.entries(by).map(([k, v]) => esc(k) + ' (' + v + ')').join(' · ')}${bad.length ? `<br><span class="mute">ข้ามแถวที่ข้อมูลไม่ครบหรือซ้ำ: แถว ${bad.slice(0, 15).join(', ')}${bad.length > 15 ? '…' : ''}</span>` : ''}<div class="tw prev"><table><tr><th>ห้อง</th><th>เลขที่</th><th>ชื่อ-สกุล</th><th>ครู</th></tr>${out.slice(0, 8).map(x => `<tr><td>${esc(x.cn)}</td><td>${x.no}</td><td>${esc(x.name)}</td><td>${esc(x.teacher)}</td></tr>`).join('')}</table></div><div class="row" style="margin-top:8px"><button class="pri" onclick="commitRoster()">ยืนยันนำเข้า ${out.length} คน</button></div></div>` : '<div class="card hint warn" style="margin-top:10px">ไม่พบแถวที่ถูกต้อง ตรวจว่าใช้ไฟล์ตาม template</div>';
}
async function commitRoster() {
  if (!ROS_PENDING || !ROS_PENDING.length) return; const ops = [], cls = {}, used = new Set();
  ROS_PENDING.forEach(x => { const classId = slug(x.cn), id = stuIdFor(classId, x.no, used); cls[classId] = cls[classId] || { name: x.cn }; if (x.teacher) { cls[classId].teachers = x.teacher; const hr = matchTeachers(x.teacher); if (hr.length) cls[classId].homeroom = hr; } ops.push({ op: 'set', p: P('students') + '/' + id, o: { no: x.no, name: x.name, classId } }); });
  Object.entries(cls).forEach(([id, o]) => ops.push({ op: 'set', p: P('classes') + '/' + id, o }));
  const n = ROS_PENDING.length; ROS_PENDING = null; await D.batch(ops); await loadAll(); render(); toast('นำเข้า ' + n + ' คน');
}
async function importRosterText() {
  const lines = $('#ros-txt').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean), ops = [], cls = new Set(), seen = new Set(), used = new Set(); let n = 0;
  for (const l of lines) {
    const p = l.split(/\t|,|;/).map(x => x.trim()); if (p.length < 3 || !/^\d+$/.test(p[0])) continue;
    const no = +p[0], name = p[1], cn = p.slice(2).join(' ').trim(), classId = slug(cn), key = classId + '-' + no;
    if (!name || !cn || seen.has(key)) continue; seen.add(key); cls.add(cn); const id = stuIdFor(classId, no, used);
    ops.push({ op: 'set', p: P('students') + '/' + id, o: { no, name, classId } }); n++;
  }
  cls.forEach(cn => ops.push({ op: 'set', p: P('classes') + '/' + slug(cn), o: { name: cn } }));
  if (!n) { toast('ไม่พบแถวที่ถูกต้อง ตรวจรูปแบบ: เลขที่, ชื่อ, ห้อง'); return; }
  await D.batch(ops); await loadAll(); render(); toast('นำเข้า ' + n + ' คน');
}
function toggleSample() {
  const u = new URL(location.href), base = location.origin + location.pathname;
  if (DEMO && FIREBASE_CONFIG) location.href = base; else if (!DEMO) location.href = base + '?demo=1&admin=1&seed=2'; else toast('ยังไม่ได้เชื่อม Firebase จึงเป็นโหมดตัวอย่างอยู่แล้ว');
}
function matchTeachers(txt) { const nz = s => s.replace(/\s+/g, ' ').trim(), bare = s => nz(s).replace(/^(ครู|นาย|นางสาว|นาง)\s*/, ''); return String(txt).split(/\s*(?:,|\/|;|\||\sและ\s)\s*/).map(nz).filter(Boolean).map(s => { const t = TCH().find(t => nz(t.name) === s || t.nick === s || bare(t.name) === bare(s) || bare(t.name).startsWith(bare(s) + ' ')); return t && t.name; }).filter((v, i, a) => v && a.indexOf(v) === i); }
async function toggleHR(id, name) { const c = S.classes.find(x => x.id === id); if (!c) return; const hr = homeroom(c).slice(), i = hr.indexOf(name); i < 0 ? hr.push(name) : hr.splice(i, 1); c.homeroom = hr; c.teachers = hr.map(tShort).join(', '); await D.set(P('classes') + '/' + id, { homeroom: hr, teachers: c.teachers }); render(); }
/* ---------- ตั้งค่าเครื่องมือ KPI (ตามคอลัมน์ “การวัดประเมินผล/เครื่องมือ” ในไฟล์ DE) ---------- */
function ktInit() { if (!S.kt) S.kt = Object.fromEntries(ISSUES.flatMap(I => I.kpis).map(q => [q.code, JSON.parse(JSON.stringify(toolsOf(q.code)))])); return S.kt; }
function toolsHTML() {
  const kt = ktInit(), tl = TCH();
  const row = (code, t, i) => { const f = (k, ph, w) => `<input style="max-width:${w || 90}px" value="${esc(t[k] == null ? '' : t[k])}" placeholder="${ph}" oninput="S.kt['${code}'][${i}].${k}=this.value">`;
    return `<div class="trow"><div class="grid g21c" style="gap:8px"><div><label>ชื่อเครื่องมือ (ตามไฟล์ DE)</label><input value="${esc(t.name)}" oninput="S.kt['${code}'][${i}].name=this.value"></div>
      <div><label>วิธีกรอก</label><select onchange="S.kt['${code}'][${i}].type=this.value;render()">${Object.entries(TOOL_TYPE).map(([k, l]) => `<option value="${k}" ${t.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="row" style="margin-top:6px">${t.type === 'level' ? `<span class="small">ผลที่เลือกได้ (ชื่อ=ผ่าน หรือ ชื่อ=ไม่ผ่าน คั่นด้วย ,)</span><input style="min-width:320px;flex:1" value="${esc(t.labels || '')}" oninput="S.kt['${code}'][${i}].labels=this.value">` : ''}
      ${t.type === 'score' ? `<span class="small">คะแนนเต็ม</span>${f('max', 'ไม่ระบุ')}<span class="small">% ที่ถือว่าผ่าน</span>${f('pass', '70', 70)}` : ''}${t.type === 'hours' ? `<span class="small">ผ่านเมื่อครบ (ชม.)</span>${f('pass', '10', 70)}` : ''}${t.type === 'ratio' ? `<span class="small">% ที่ถือว่าผ่าน</span>${f('pass', '80', 70)}` : ''}
      <span class="small">ผู้ใช้เครื่องมือ</span><input list="tch-dl" style="max-width:240px" value="${esc(t.owner || '')}" placeholder="ครูผู้รับผิดชอบ" oninput="S.kt['${code}'][${i}].owner=this.value">
      <span class="small">ช่วงเวลา</span>${f('when', 'เช่น ทุกเดือน', 150)}
      <label class="row small"><input type="checkbox" style="width:auto" ${t.main !== false ? 'checked' : ''} onchange="S.kt['${code}'][${i}].main=this.checked"> ตัวหลัก</label>
      <label class="row small"><input type="checkbox" style="width:auto" ${t.once ? 'checked' : ''} onchange="S.kt['${code}'][${i}].once=this.checked;render()"> จัดครั้งเดียว</label>${t.once ? `<select style="width:auto" onchange="S.kt['${code}'][${i}].month=this.value"><option value="">— เดือนที่จัด —</option>${MONTHS.filter(m => m !== 'final').map(m => `<option value="${m}" ${t.month === m ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>` : ''}
      <button class="sm dng" onclick="S.kt['${code}'].splice(${i},1);render()">ลบ</button></div><div class="small mute">เกณฑ์: ${esc(toolRule(t))}</div></div>`; };
  return `<div class="card"><h3>เครื่องมือวัด KPI</h3><p class="small">ใช้เครื่องมือเดิมตามคอลัมน์ “การวัดประเมินผล/เครื่องมือ” ในไฟล์ DE (สไลด์ 41–43) ครูที่ปรึกษากรอกคะแนน/ตัวเลขจากเครื่องมือเหล่านี้ในลิงก์ติดตาม ระบบตัดสินผ่าน/ไม่ผ่านรายคนตามเกณฑ์ของเครื่องมือ · ผลที่กรอกแล้วยกไปเดือนถัดไปอัตโนมัติ (ติ๊ก “จัดครั้งเดียว” และเลือกเดือน เพื่อให้ฟอร์มเตือนครูในเดือนนั้น และแบบกระดาษพิมพ์เครื่องมือนี้เฉพาะเดือนนั้น) · ถ้า KPI มีหลายเครื่องมือ ต้องผ่านทุก “ตัวหลัก” ที่กรอก (ถ้าไม่มีตัวหลักจึงใช้ตัวเสริม) · ผลกลุ่มรายงานเป็นร้อยละที่ผ่าน</p>
    <div class="hint warn small">จากไฟล์ DE: KPI 1.1.4 ยังไม่มีเครื่องมือ (ระบบใส่ “รายงาน 0 ร มส. จากงานทะเบียน/วัดผล” ไว้ให้) · กิจกรรมโฮมรูม สมุดแผน คาบแนะแนว และการสอนเชิงวิพากษ์ใน 8 กลุ่มสาระยังไม่มีผู้รับผิดชอบ กรอกชื่อในช่อง “ผู้ใช้เครื่องมือ”</div>
    <datalist id="tch-dl">${tl.map(t => `<option value="${esc(t.name)}">`).join('')}</datalist></div>
   ${ISSUES.map(I => `<div class="card issue" style="--ic:${I.color}"><h3>${esc(I.name)}</h3>${I.kpis.map(q => `<div class="ktk"><b>KPI ${q.code}</b> ${esc(q.t)}${kt[q.code].map((t, i) => row(q.code, t, i)).join('')}<button class="sm" onclick="S.kt['${q.code}'].push({name:'',type:'score',max:20,pass:70,main:true,owner:'',when:''});render()">+ เพิ่มเครื่องมือ</button></div>`).join('')}</div>`).join('')}
   <div class="card row stickbar"><button class="pri" onclick="saveTools()">บันทึกเครื่องมือ KPI</button><button class="ghost" onclick="S.kt=null;render()">ยกเลิกการแก้ไข</button><button class="ghost" onclick="resetTools()">คืนค่าตามไฟล์ DE</button></div>`;
}
async function saveTools() {
  const out = {}; Object.entries(S.kt).forEach(([code, ts]) => { out['k' + code.replace(/\./g, '')] = ts.filter(t => String(t.name || '').trim()).map(t => ({ name: t.name.trim(), type: t.type, labels: t.labels || '', max: t.max === '' || t.max == null ? '' : +t.max, pass: +t.pass || defPass(t), main: t.main !== false, once: !!t.once, month: t.once ? (t.month || '') : '', owner: (t.owner || '').trim(), when: (t.when || '').trim() })); });
  if (Object.values(out).some(ts => !ts.length)) { toast('ทุก KPI ต้องมีเครื่องมืออย่างน้อย 1 รายการ'); return; }
  await D.put('settings/main', Object.assign({}, await D.get('settings/main') || {}, { kpiTools: out })); S.cfg.kpiTools = out; S.kt = null; render(); toast('บันทึกเครื่องมือ KPI แล้ว');
}
function resetTools() { ask('คืนค่าเครื่องมือ KPI ตามไฟล์ DE? (ชื่อผู้รับผิดชอบที่กรอกไว้จะหายไป)', async () => { const d = await D.get('settings/main') || {}; delete d.kpiTools; await D.put('settings/main', d); S.cfg.kpiTools = null; S.kt = null; render(); toast('คืนค่าแล้ว'); }); }
function teachersHTML() {
  return `<div class="card"><h3>รายชื่อครู (${TCH().length} คน)</h3><p class="small mute">ใช้เลือกครูที่ปรึกษาและออกลิงก์ตามครู · ระบบเก็บเฉพาะชื่อ ชื่อเรียก และตำแหน่ง</p>
   <div class="tw"><table><tr><th style="width:40px">#</th><th>ชื่อ-สกุล</th><th>ชื่อเรียก (ไม่บังคับ ใช้จับคู่ในไฟล์ template)</th><th>ตำแหน่ง</th><th>ห้องที่ประจำชั้น</th><th></th></tr>
   ${TCH().map((t, i) => `<tr><td>${i + 1}</td><td><input class="t-name" value="${esc(t.name)}"></td><td><input class="t-nick" value="${esc(t.nick || '')}"></td><td><input class="t-pos" value="${esc(t.pos || '')}"></td><td class="small">${esc(S.classes.filter(c => homeroom(c).includes(t.name)).map(c => c.name).join(', ')) || '<span class="mute">–</span>'}</td><td><button class="sm dng" onclick="delTeacher(${i})">ลบ</button></td></tr>`).join('')}
   <tr><td>+</td><td><input id="nt-name" placeholder="ชื่อ-สกุล"></td><td><input id="nt-nick" placeholder="เช่น ครูนนท์"></td><td><input id="nt-pos" placeholder="ครู"></td><td></td><td></td></tr></table></div>
   <div class="row" style="margin-top:10px"><button class="pri" onclick="saveTeacherList()">บันทึกรายชื่อครู</button><button class="ghost" onclick="resetTeachers()">คืนค่ารายชื่อเริ่มต้น</button></div></div>`;
}
async function saveTeacherList() {
  const names = [...document.querySelectorAll('.t-name')], nicks = [...document.querySelectorAll('.t-nick')], poss = [...document.querySelectorAll('.t-pos')];
  const list = names.map((e, i) => ({ name: e.value.trim(), nick: nicks[i].value.trim(), pos: poss[i].value.trim() })).filter(t => t.name);
  const nn = $('#nt-name').value.trim(); if (nn) list.push({ name: nn, nick: $('#nt-nick').value.trim(), pos: $('#nt-pos').value.trim() || 'ครู' });
  const old = TCH(), ren = {}; names.forEach((e, i) => { if (old[i] && old[i].name !== e.value.trim() && e.value.trim()) ren[old[i].name] = e.value.trim(); });
  S.cfg.teachers = list; await D.set('settings/main', { teachers: list });
  if (Object.keys(ren).length) { const ops = []; S.classes.forEach(c => { if (homeroom(c).some(n => ren[n])) { c.homeroom = homeroom(c).map(n => ren[n] || n); c.teachers = c.homeroom.map(tShort).join(', '); ops.push({ op: 'set', p: P('classes') + '/' + c.id, o: { homeroom: c.homeroom, teachers: c.teachers } }); } }); if (ops.length) await D.batch(ops); }
  render(); toast('บันทึกรายชื่อครูแล้ว');
}
function delTeacher(i) { const t = TCH()[i]; ask(`ลบ <b>${esc(t.name)}</b> ออกจากรายชื่อครู?`, async () => { S.cfg.teachers = TCH().filter((_, j) => j !== i); await D.set('settings/main', { teachers: S.cfg.teachers }); render(); toast('ลบแล้ว'); }, 'ลบ'); }
function resetTeachers() { ask('คืนค่ารายชื่อครูเป็นค่าเริ่มต้นของโรงเรียน?', async () => { S.cfg.teachers = DEF.teachers.slice(); await D.set('settings/main', { teachers: S.cfg.teachers }); render(); toast('คืนค่าแล้ว'); }); }
async function saveTeachers(id, v) { await D.set(P('classes') + '/' + id, { teachers: v.trim() }); const c = S.classes.find(x => x.id === id); if (c) c.teachers = v.trim(); toast('บันทึกแล้ว'); }
function delClass(id) { ask(`ลบห้อง <b>${esc(className(id))}</b> พร้อมรายชื่อนักเรียนในห้อง? (ผลประเมินที่บันทึกไว้แล้วจะไม่ถูกลบ)`, async () => { const ops = S.students.filter(s => s.classId === id).map(s => ({ op: 'del', p: P('students') + '/' + s.id })); ops.push({ op: 'del', p: P('classes') + '/' + id }); await D.batch(ops); await loadAll(); render(); toast('ลบห้องแล้ว'); }, 'ลบห้อง'); }

/* ---------- ข้อมูล: ส่งออก JSON / นำเข้า / ล้าง ---------- */
const COLS = ['students', 'classes', 'links', 'ratings', 'cohort', 'logs', 'obs'];
const COLN = { students: 'ทะเบียนนักเรียน', classes: 'ห้องเรียน', links: 'ลิงก์ที่ออก', ratings: 'ผลการประเมินของครู', cohort: 'กลุ่ม Red Zone ที่ยืนยัน', logs: 'บันทึกติดตามรายเดือน', obs: 'บันทึกสังเกตกิจกรรม' };
function dataHTML() {
  return `<div class="card"><h3>ส่งออกข้อมูล JSON</h3><p class="small mute">ใช้สำรองข้อมูลหรือย้ายไปปีถัดไป ไฟล์มีชื่อนักเรียน เก็บให้ปลอดภัย</p><div class="row"><button class="pri" onclick="exportAll(false)">⬇ ปีงบประมาณ ${S.fy}</button><button class="ghost" onclick="exportAll(true)">⬇ ทุกปีงบประมาณ</button></div></div>
  <div class="card"><h3>นำเข้าข้อมูลจากไฟล์ JSON</h3><div class="row"><input type="file" id="f-imp" accept=".json,application/json"><button onclick="importAll()">นำเข้า</button></div><p class="small mute">ข้อมูลที่มี id เดียวกันจะถูกอัปเดต ไม่ลบของเดิม</p></div>
  <div class="card" style="border-color:#fecaca"><h3 style="color:var(--red)">ล้างข้อมูล</h3><p class="small">เลือกสิ่งที่ต้องการล้างของปีงบประมาณ ${S.fy} (ย้อนกลับไม่ได้)</p>
   <div class="grid g3">${COLS.map(c => `<label class="row"><input type="checkbox" class="clr" value="${c}"> ${COLN[c]}</label>`).join('')}</div>
   <label class="row" style="margin-top:8px"><input type="checkbox" id="clr-bk" checked> ดาวน์โหลดไฟล์สำรองก่อนล้าง</label>
   <div class="row" style="margin-top:8px"><button class="dng" onclick="clearData()">ล้างข้อมูลที่เลือก</button></div></div>`;
}
async function collectYear(y) { const o = {}; for (const c of COLS) o[c] = await D.list('fy/' + y + '/' + c); return o; }
async function exportAll(all) {
  toast('กำลังรวบรวมข้อมูล…'); const out = { app: 'redzone-kradoomthong', version: 1, exportedAt: new Date().toISOString(), settings: S.cfg, years: {} };
  for (const y of (all ? S.cfg.years : [S.fy])) out.years[y] = await collectYear(y);
  download('redzone-' + (all ? 'all' : S.fy) + '-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(out, null, 1)); toast('ส่งออกแล้ว');
}
async function importAll() {
  const f = $('#f-imp').files[0]; if (!f) { toast('เลือกไฟล์ก่อน'); return; }
  try {
    const j = JSON.parse(await f.text()); if (j.app !== 'redzone-kradoomthong') throw new Error('ไฟล์ไม่ใช่ข้อมูลของระบบนี้');
    const ops = []; if (j.settings) ops.push({ op: 'set', p: 'settings/main', o: j.settings });
    Object.entries(j.years || {}).forEach(([y, o]) => COLS.forEach(c => (o[c] || []).forEach(d => { const { id, ...rest } = d; ops.push({ op: 'set', p: 'fy/' + y + '/' + c + '/' + id, o: rest, replace: true }); })));
    await D.batch(ops); await load(); render(); toast('นำเข้าแล้ว ' + ops.length + ' รายการ');
  } catch (e) { toast('นำเข้าไม่สำเร็จ: ' + e.message); }
}
function clearData() {
  const sel = [...document.querySelectorAll('.clr:checked')].map(x => x.value), bk = $('#clr-bk').checked;
  if (!sel.length) { toast('ยังไม่ได้เลือกสิ่งที่จะล้าง'); return; }
  ask(`<p>จะล้าง: <b>${sel.map(c => COLN[c]).join(', ')}</b> ของปีงบประมาณ ${S.fy}</p><p class="small">พิมพ์คำว่า <b>ล้างข้อมูล</b> เพื่อยืนยัน</p><input id="clr-cf" placeholder="ล้างข้อมูล">`, async () => {
    if (bk) await exportAll(false);
    const ops = []; for (const c of sel) (await D.list(P(c))).forEach(d => ops.push({ op: 'del', p: P(c) + '/' + d.id }));
    await D.batch(ops); await loadAll(); S.sel = null; render(); toast('ล้างข้อมูลแล้ว ' + ops.length + ' รายการ');
  }, 'ล้างข้อมูล');
  const yes = document.querySelector('#modal .pri'); const input = $('#clr-cf'); yes.disabled = true; input.oninput = () => yes.disabled = input.value.trim() !== 'ล้างข้อมูล';
}

/* ---------- ข้อมูลตัวอย่าง (โหมดสาธิต) ---------- */
function demoV(k, mi, rnd) {   // ค่าดิบตัวอย่างจากใบคะแนน แล้วให้ระบบแปลงเป็นระดับ
  const r = n => Math.floor(rnd() * n), v = {}, c3 = x => Math.max(0, Math.min(3, x));
  if (k === 'a') { v.k111 = { t0: { l: c3(r(2) + mi) } }; v.k112 = { t0: { l: Math.min(2, r(2) + mi) } }; v.k113 = { t0: { g: Math.min(20, 6 + r(6) + mi * 4), m: 20 } }; v.k114 = { t0: { n: Math.max(0, 3 - mi - r(2)) } }; }
  if (k === 'b') v.k121 = { t0: { g: Math.min(20, 5 + r(6) + mi * 4), m: 20 }, t1: { g: Math.min(10, 4 + r(4) + mi), m: 10 } };
  if (k === 'c') { v.k131 = { t0: { x: r(3) + mi * 2 } }; v.k132 = { t0: { d: 4, k: Math.min(4, 1 + r(2) + mi) } }; }
  return { k: kpiPasses(k, v, { volH: 0 }), v };
}
async function seedDemo(level) {
  if (!DEMO) return;
  const old = [];   // ล้างข้อมูลตัวอย่างชุดเก่าก่อน ไม่ให้ผลจากรุ่นก่อนค้างปนกับชุดใหม่
  for (const col of COLS) (await D.list(P(col))).forEach(d => old.push({ op: 'del', p: P(col) + '/' + d.id }));
  if (old.length) await D.batch(old);
  S.cohort = {}; S.logs = {}; S.ratings = {}; S.links = []; S.obs = []; S.sel = null;
  let NAMEI = 0;
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const names = ['สมชาย', 'สมหญิง', 'ธนากร', 'พิมพ์ใจ', 'ภูมิพัฒน์', 'ชลธิชา', 'วีรภัทร', 'อรปรียา', 'กิตติพงษ์', 'นิภาพร', 'ปรเมศวร์', 'ศิริพร', 'เอกชัย', 'รัตนาภรณ์', 'ณัฐวุฒิ', 'กมลชนก', 'อนุชา', 'สุพัตรา', 'จักรกฤษณ์', 'มณีรัตน์'];
  const cls = [['ม.1/1', 22], ['ม.2/1', 20], ['ม.3/1', 21], ['ม.4/1', 20], ['ม.5/1', 18], ['ม.6/1', 19]], ops = [];
  const rate = (round, sid, classId, bias, linkId, by, items) => ops.push({ op: 'set', p: P('ratings') + '/' + round + '_' + sid, o: { round, sid, classId, items, concern: '', by, linkId, at: Date.now() }, replace: true });
  const roster = {};
  cls.forEach(([cn, n]) => { const classId = slug(cn); ops.push({ op: 'set', p: P('classes') + '/' + classId, o: { name: cn, homeroom: [DEF.teachers[2 + (cls.findIndex(x => x[0] === cn) * 2) % 13].name, DEF.teachers[3 + (cls.findIndex(x => x[0] === cn) * 2) % 12].name] } }); roster[classId] = [];
    for (let i = 1; i <= n; i++) { const id = classId + '-' + String(i).padStart(2, '0'), gi = NAMEI++, name = (gi % 2 ? 'เด็กหญิง' : 'เด็กชาย') + names[gi % names.length] + ' ' + names[(gi + 1 + Math.floor(gi / names.length)) % names.length] + 'พงศ์'; ops.push({ op: 'set', p: P('students') + '/' + id, o: { no: i, name, classId } }); roster[classId].push({ sid: id, no: i, name, classId }); } });
  const lid = {}; S.students = []; cls.forEach(([cn]) => { const classId = slug(cn), co = ops.find(o => o.p === P('classes') + '/' + classId).o; S.students = roster[classId].map(r => ({ id: r.sid, no: r.no, name: r.name, classId })); linkDocs('pre', { id: classId, name: cn, homeroom: co.homeroom }, 'hr').forEach((d, i) => { const id = 'demo' + classId.replace(/[^a-z0-9]/gi, '') + 'pre' + i; d.roster.forEach(r => lid[r.sid] = id); ops.push({ op: 'set', p: P('links') + '/' + id, o: d, replace: true }); }); });
  const gen = (risk) => { const items = {}; ISSUES.forEach(I => { const weak = rnd() < risk; I.items.forEach(it => { items[it.id] = weak ? Math.floor(rnd() * 2.2) : 1 + Math.floor(rnd() * 3); }); }); return items; };
  const pre = {};
  cls.forEach(([cn]) => { const classId = slug(cn); roster[classId].forEach(s => { const items = gen(0.2); pre[s.sid] = items; const sc = sums({ items }), as = assignIssue(sc, '', S.cfg.cut); rate('pre', s.sid, classId, 0, lid[s.sid], 'ครูตัวอย่าง', items); const ci = ops[ops.length - 1].o; ci.concern = as.reds.length ? as.reds[0] : 'none'; }); });
  await D.batch(ops);
  if (level >= 2) {
    await loadAll(); const rows = analyzeRound('pre').filter(r => r.reds.length), ops2 = [], cap = 6;
    IK.forEach(k => rows.filter(r => r.issue === k).sort((a, b) => a.sc[k] - b.sc[k]).slice(0, cap).forEach(r => {
      ops2.push({ op: 'set', p: P('cohort') + '/' + r.st.id, o: { sid: r.st.id, name: r.st.name, classId: r.st.classId, no: r.st.no, issue: k, pre: r.sc, zPre: r.z[k], at: Date.now() }, replace: true });
      ['2026-12', '2027-01', '2027-02'].forEach((m, mi) => ops2.push({ op: 'set', p: P('logs') + '/' + m + '_' + r.st.id, o: { sid: r.st.id, month: m, issue: k, ...demoV(k, mi, rnd), action: 'พูดคุยรายบุคคล ติดตามงานรายสัปดาห์', note: '', by: 'ครูตัวอย่าง', linkId: 'demo', at: Date.now() + mi }, replace: true }));
      const items = {}; ISS[k].items.forEach(it => items[it.id] = Math.min(3, Math.floor(rnd() * 3) + 1)); const full = Object.assign({}, pre[r.st.id], items);
      ops2.push({ op: 'set', p: P('ratings') + '/post_' + r.st.id, o: { round: 'post', sid: r.st.id, classId: r.st.classId, items: full, concern: '', by: 'ครูตัวอย่าง', linkId: 'demo', at: Date.now() }, replace: true });
      ops2.push({ op: 'set', p: P('logs') + '/final_' + r.st.id, o: { sid: r.st.id, month: 'final', issue: k, ...demoV(k, 3, rnd), action: 'สรุปปลายทาง', note: '', by: 'ครูตัวอย่าง', linkId: 'demo', at: Date.now() }, replace: true });
    }));
    await D.batch(ops2); await loadAll();
    const ops3 = [], days = ['2026-12-28', '2027-01-08', '2027-01-15', '2027-01-22', '2027-02-05'];
    cohortGrades().forEach((g, gi) => { const d = gradeLinkDoc(g), lid = 'demomon' + gi; ops3.push({ op: 'set', p: P('links') + '/' + lid, o: d, replace: true });
      [['act', 'ค่ายวางแผนการเรียน (สมุดแผน)', 3], ['vol', 'จิตอาสาพัฒนาวัดในชุมชน', 3], ['duty', 'เวรเขตพื้นที่หน้าอาคาร', 0], ['act', 'กิจกรรมวิเคราะห์ข่าว/สื่อ', 2], ['vol', 'จิตอาสาเก็บขยะรอบโรงเรียน', 2]].forEach(([kind, title, hours], i) => {
        const marks = {}; d.roster.forEach(r => { if (kind === 'act' && i === 3 && r.issue !== 'b') return; if (kind !== 'act' && r.issue !== 'c' && rnd() < 0.6) return; const a = rnd() < 0.8 ? 1 : 0; marks[r.sid] = { a, b: a ? BEH.filter(() => rnd() < 0.6).map(x => x[0]) : [] }; });
        if (Object.keys(marks).length) ops3.push({ op: 'set', p: P('obs') + '/demo' + gi + 'o' + i, o: { date: days[i], title, kind, hours, grade: g, marks, note: '', by: 'ครูตัวอย่าง', linkId: lid, at: Date.now() }, replace: true }); }); });
    await D.batch(ops3);
  }
  await loadAll(); S.sel = null; toast('สร้างข้อมูลตัวอย่างแล้ว');
}
