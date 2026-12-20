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
}
function applyHash() { const [t, s] = location.hash.slice(1).split('/'); if (t && ['home', 's1', 's2', 's3', 'set'].includes(t)) { S.tab = t; if (s) S.subs[t] = s; } if (qs.has('phone')) document.body.classList.add('phone'); if (qs.get('user')) S.asUser = true; }

function render() {
  const root = $('#app'); if (!root) return;
  if (TOKEN || T.preview) { root.innerHTML = teacherHTML(); return; }
  if (!A.ready) { root.innerHTML = '<main><div class="card">กำลังเชื่อมต่อ…</div></main>'; return; }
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
    const tabs = [['home', 'ภาพรวม'], ['s1', 'วิเคราะห์เรดโซน', 1], ['s2', 'ติดตามเรดโซน', 2], ['s3', 'ประเมินตัดสินเรดโซน', 3], ['set', '⚙ ตั้งค่า']];
    body = `<nav class="tabs">${tabs.map(([k, l, n]) => `<button class="${S.tab === k ? 'act' : ''}" onclick="setTab('${k}')">${n ? `<span class="no">${n}</span>` : ''}${l}</button>`).join('')}</nav><main>${({ home: homeHTML, s1: s1HTML, s2: s2HTML, s3: s3HTML, set: setHTML })[S.tab]()}</main>`;
  }
  root.innerHTML = head + demo + body;
}
const setTab = t => { S.tab = t; render(); scrollTo(0, 0); };
const setSub = (t, s) => { S.subs[t] = s; render(); };
const setMode = u => { S.asUser = u; render(); };
const togglePhone = () => { document.body.classList.toggle('phone'); render(); };
async function setFY(y) { S.fy = +y; LS.set('rz_fy', y); S.sel = null; await load(); render(); }
async function reload() { await loadAll(); S.sel = null; render(); toast('โหลดข้อมูลล่าสุดแล้ว'); }
function ask(html, onYes, yes) { window._ask = onYes; const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = `<div class="box">${html}<div class="row" style="margin-top:14px;justify-content:flex-end"><button class="ghost" onclick="closeModal()">ยกเลิก</button><button class="pri" onclick="const f=window._ask;closeModal();f&&f()">${yes || 'ยืนยัน'}</button></div></div>`; document.body.appendChild(m); }
function modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = `<div class="box">${html}<div class="row" style="margin-top:14px;justify-content:flex-end"><button class="pri" onclick="closeModal()">ปิด</button></div></div>`; document.body.appendChild(m); }
const closeModal = () => { const m = $('#modal'); m && m.remove(); };

/* ---------- ตัวช่วยแสดงผล ---------- */
const chipZ = z => z ? `<span class="chip ${z}">${ZN[z]}</span>` : '<span class="chip n">-</span>';
const zbar = (g, y, r) => { const t = g + y + r || 1; const seg = (n, c) => n ? `<i class="${c}" style="width:${100 * n / t}%">${n}</i>` : ''; return `<div class="zb">${seg(g, 'zg')}${seg(y, 'zy')}${seg(r, 'zr')}</div>`; };
const className = id => (S.classes.find(c => c.id === id) || {}).name || id;
const linkURL = l => location.origin + location.pathname.replace(/index\.html$/, '') + '?t=' + l.id + '&fy=' + S.fy + (DEMO ? '&demo=1' : '');
const kpiZ = avg => avg == null ? '' : avg < 1 ? 'r' : avg < 2 ? 'y' : 'g';
const ownerOf = k => S.cfg.owners[k] || '';

function loginHTML() {
  return `<main><div class="card login"><img src="${esc(logoSrc())}" alt=""><h2>${esc(S.cfg.appTitle)}</h2><p class="mute">${esc(S.cfg.schoolName)}</p>
   <p class="small">สำหรับแอดมิน/ผู้ดูแลระบบ ครูประจำชั้นไม่ต้องเข้าหน้านี้ เปิดจากลิงก์ที่ได้รับโดยตรง</p>
   <button class="pri" onclick="adminLogin()">${DEMO ? 'เข้าโหมดสาธิต (ไม่ต้องล็อกอิน)' : 'เข้าสู่ระบบแอดมินด้วย Google'}</button>
   ${A.err ? `<div class="hint bad" style="margin-top:12px">${esc(A.err)}</div>` : ''}
   ${A.user && !A.user.isAnonymous && !A.isAdmin ? '<div class="hint warn" style="margin-top:12px">บัญชี Google นี้ยังไม่ได้รับสิทธิ์แอดมิน<br><button class="sm" onclick="adminLogout()">ออกจากระบบ</button></div>' : ''}</div></main>`;
}

/* ---------- ภาพรวม ---------- */
function homeHTML() {
  const pre = analyzeRound('pre'), done = pre.filter(r => r.sc).length, coh = Object.values(S.cohort).length;
  const post = S.students.filter(s => S.ratings['post_' + s.id]).length, logs = Object.keys(S.logs).length;
  const setup = [[S.students.length > 0, 'นำเข้ารายชื่อนักเรียน', 'set', 'roster'], [S.links.some(l => l.type === 'pre'), 'ออกลิงก์ให้ครูประเมินก่อน', 's1', 'links'], [done > 0, 'ครูประเมินแล้วอย่างน้อย 1 คน', 's1', 'dash'], [coh > 0, 'ยืนยันกลุ่ม Red Zone', 's1', 'cohort'], [logs > 0, 'เริ่มบันทึกติดตามรายเดือน', 's2', 'track'], [post > 0, 'ประเมินหลังกิจกรรม', 's3', 'result']];
  return `<div class="kpis"><div class="kpi"><b>${S.students.length}</b><span>นักเรียนในทะเบียน (${S.classes.length} ห้อง)</span></div><div class="kpi"><b>${done}</b><span>ประเมินก่อนแล้ว (${pct(done, S.students.length)}%)</span></div><div class="kpi"><b>${coh}</b><span>กลุ่ม Red Zone ที่ยืนยัน</span></div><div class="kpi"><b>${post}</b><span>ประเมินหลังแล้ว</span></div></div>
  <div class="grid g3">
   <div class="card issue" style="--ic:#0f766e"><h3>ขั้น 1 วิเคราะห์เรดโซน</h3><p class="small">ครูประจำชั้นประเมินนักเรียนทุกคนด้วยแบบสั้น 9 ข้อ ระบบแบ่งเขียว/เหลือง/แดงรายประเด็น และจัดนักเรียนเข้าประเด็นเดียว</p><button class="pri" onclick="setTab('s1')">ไปขั้น 1</button></div>
   <div class="card issue" style="--ic:#2563eb"><h3>ขั้น 2 ติดตามเรดโซน</h3><p class="small">ผู้รับผิดชอบประเด็นบันทึกหลักฐาน KPI และสิ่งที่ทำกับนักเรียนกลุ่มแดงรายเดือน พร้อมตรวจกลางทาง</p><button class="pri" onclick="setTab('s2')">ไปขั้น 2</button></div>
   <div class="card issue" style="--ic:#db2777"><h3>ขั้น 3 ประเมินตัดสินเรดโซน</h3><p class="small">ประเมินซ้ำด้วยข้อคำถามชุดเดิมรวมกับหลักฐาน KPI แล้วนับว่ากลุ่มแดงขยับกี่คน คิดเป็นร้อยละเท่าไร</p><button class="pri" onclick="setTab('s3')">ไปขั้น 3</button></div></div>
  <div class="card"><h3>รายการเตรียมความพร้อม</h3>${setup.map(([ok, t, a, b]) => `<div class="row" style="padding:4px 0"><span class="chip ${ok ? 'g' : 'n'}">${ok ? '✓' : '○'}</span><span class="grow">${t}</span>${ok ? '' : `<button class="sm" onclick="S.subs['${a}']='${b}';setTab('${a}')">ไปทำ</button>`}</div>`).join('')}</div>
  <div class="row noprint"><button class="ghost" onclick="reload()">🔄 โหลดข้อมูลล่าสุด</button>${DEMO ? '<button class="ghost" onclick="seedDemo(1).then(()=>render())">สร้างข้อมูลตัวอย่าง (ก่อนกิจกรรม)</button><button class="ghost" onclick="seedDemo(2).then(()=>render())">ตัวอย่างครบทุกขั้น</button>' : ''}</div>`;
}

/* ---------- ลิงก์ ---------- */
function linkForm(type) {
  const mon = type === 'mon';
  return `<div class="card"><h3>ออกลิงก์ใหม่: ${ROUND_NAME[type]}</h3><div class="grid g4">
   ${mon ? `<div><label>ประเด็น (ผู้รับผิดชอบ)</label><select id="lk-iss">${ISSUES.map(I => `<option value="${I.k}">${I.name} · ${esc(ownerOf(I.k))}</option>`).join('')}</select></div>
          <div><label>เดือนเริ่มต้น</label><select id="lk-month">${MONTHS.map(m => `<option value="${m}" ${type === 'mon' && S.tab === 's3' && m === 'final' ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select></div>`
      : `<div><label>ห้อง</label><select id="lk-cls">${S.classes.map(c => `<option value="${esc(c.id)}">${esc(c.name)}${c.teachers ? ' · ' + esc(c.teachers) : ''}</option>`).join('')}</select></div>
          <div><label>เลขที่เริ่ม (ว่าง = ทั้งห้อง)</label><input id="lk-from" type="number" min="1"></div><div><label>ถึงเลขที่</label><input id="lk-to" type="number" min="1"></div>`}
   <div><label>ป้ายกำกับลิงก์ (ไม่บังคับ)</label><input id="lk-label" placeholder="${mon ? 'เช่น ติดตามประเด็นจัดการตนเอง' : 'เช่น ครูที่ปรึกษาคู่ 1'}"></div></div>
   <div class="row" style="margin-top:10px"><button class="pri" onclick="createLink('${type}')">+ สร้างลิงก์</button><span class="small mute">${mon ? '' : 'อยากให้ครูหลายคนแบ่งกันประเมินห้องเดียวกัน: สร้างหลายลิงก์คนละช่วงเลขที่ หรือส่งลิงก์เดียวให้ทุกคนแล้วให้เลือกช่วงเลขที่เอง'}</span></div></div>`;
}
async function createLink(type) {
  const g = id => { const e = $('#' + id); return e ? e.value : ''; };
  const cls = g('lk-cls'), issue = g('lk-iss'), from = +g('lk-from') || 0, to = +g('lk-to') || 0, label = g('lk-label').trim();
  let roster = [];
  if (type === 'mon') {
    const cs = Object.values(S.cohort).filter(c => c.issue === issue).sort((a, b) => a.classId.localeCompare(b.classId) || a.no - b.no);
    roster = cs.map((c, i) => ({ sid: c.sid, no: i + 1, name: c.name, classId: c.classId, cls: className(c.classId) }));
  } else {
    roster = S.students.filter(s => s.classId === cls && (!from || s.no >= from) && (!to || s.no <= to) && (type !== 'mid' || S.cohort[s.id])).map(s => ({ sid: s.id, no: s.no, name: s.name, classId: s.classId }));
  }
  if (!roster.length) { toast(type === 'mid' ? 'ห้องนี้ยังไม่มีนักเรียนในกลุ่ม Red Zone' : type === 'mon' ? 'ยังไม่มีนักเรียนในกลุ่ม Red Zone ของประเด็นนี้' : 'ไม่มีรายชื่อตามเงื่อนไข'); return; }
  const id = uid(16), doc = { type, classId: cls || '', className: cls ? className(cls) : '', issue: issue || '', from, to, label, roster, month: type === 'mon' ? g('lk-month') : '', at: Date.now() };
  await D.put(P('links') + '/' + id, doc); S.links.unshift(Object.assign({ id }, doc)); toast('สร้างลิงก์แล้ว'); render();
}
function linkProgress(l) {
  const n = (l.roster || []).length;
  const d = l.type === 'mon' ? new Set(Object.values(S.logs).filter(x => x.linkId === l.id).map(x => x.sid)).size : Object.values(S.ratings).filter(x => x.linkId === l.id).length;
  return [Math.min(d, n), n];
}
function linksList(types) {
  const ls = S.links.filter(l => types.includes(l.type));
  if (!ls.length) return '<div class="card mute">ยังไม่มีลิงก์</div>';
  return `<div class="card"><h3>ลิงก์ที่ออกแล้ว (${ls.length})</h3>${ls.map(l => { const [d, n] = linkProgress(l); return `<div class="linkrow"><div class="grow"><b>${ROUND_NAME[l.type]}</b> · ${esc(l.className || ISS[l.issue].name)}${l.from || l.to ? ' เลขที่ ' + (l.from || 1) + '–' + (l.to || 'สุดท้าย') : ''}${l.label ? ' · ' + esc(l.label) : ''}
    <div class="pbar" style="margin:4px 0"><i style="width:${pct(d, n)}%"></i></div><span class="small mute">${d}/${n} คน · ${new Date(l.at).toLocaleDateString('th-TH')}</span></div>
    <div class="row"><button class="sm" onclick="copyLink('${l.id}')">คัดลอกลิงก์</button><button class="sm ghost" onclick="window.open(linkURL(S.links.find(x=>x.id==='${l.id}')),'_blank')">เปิด</button><button class="sm ghost" onclick="qrLink('${l.id}')">QR</button><button class="sm dng" onclick="delLink('${l.id}')">ลบ</button></div></div>`; }).join('')}</div>`;
}
function copyLink(id) { const u = linkURL(S.links.find(l => l.id === id)); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('คัดลอกลิงก์แล้ว'), () => modal(`<p>คัดลอกลิงก์นี้</p><input value="${esc(u)}" onfocus="this.select()">`)); }
function qrLink(id) { const u = linkURL(S.links.find(l => l.id === id)); modal('<div id="qrbox" style="display:grid;place-items:center;padding:10px"></div><p class="small mute" style="word-break:break-all">' + esc(u) + '</p>'); if (window.QRCode) new QRCode($('#qrbox'), { text: u, width: 240, height: 240 }); else $('#qrbox').textContent = 'โหลดตัวสร้าง QR ไม่สำเร็จ'; }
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
  const rows = analyzeRound('pre'), done = rows.filter(r => r.sc), cut = S.cfg.cut;
  const cnt = k => ['g', 'y', 'r'].map(z => done.filter(r => r.z[k] === z).length);
  const redAny = done.filter(r => r.reds.length), multi = done.filter(r => r.reds.length > 1);
  const byClass = S.classes.map(c => { const rs = rows.filter(r => r.st.classId === c.id), d = rs.filter(r => r.sc); return { c, n: rs.length, d: d.length, red: Object.fromEntries(IK.map(k => [k, d.filter(r => r.reds.includes(k)).length])) }; });
  return `<div class="kpis"><div class="kpi"><b>${done.length}/${S.students.length}</b><span>ประเมินแล้ว (${pct(done.length, S.students.length)}%)</span></div><div class="kpi"><b>${redAny.length}</b><span>มีแดงอย่างน้อย 1 ประเด็น</span></div><div class="kpi"><b>${multi.length}</b><span>แดงซ้อนหลายประเด็น</span></div><div class="kpi"><b>${S.cfg.cap * 3}</b><span>เพดานกลุ่มเป้าหมาย (${S.cfg.cap} คน/ประเด็น)</span></div></div>
  <div class="grid g3">${ISSUES.map(I => { const [g, y, r] = cnt(I.k); return `<div class="card issue" style="--ic:${I.color}"><h3>${I.name}</h3>${zbar(g, y, r)}<div class="small" style="margin-top:6px"><span class="dot zg"></span>เขียว ${g} <span class="dot zy"></span>เหลือง ${y} <span class="dot zr"></span>แดง ${r}</div><div class="small mute">ผู้ดูแล: ${esc(ownerOf(I.k))}</div></div>`; }).join('')}</div>
  <div class="card"><h3>ความคืบหน้าและจำนวนแดงรายห้อง</h3><div class="tw"><table><tr><th>ห้อง</th><th class="c">ประเมินแล้ว</th>${ISSUES.map(I => `<th class="c">แดง ${I.name}</th>`).join('')}</tr>
   ${byClass.map(b => `<tr><td>${esc(b.c.name)}</td><td class="c">${b.d}/${b.n} <div class="pbar"><i style="width:${pct(b.d, b.n)}%"></i></div></td>${IK.map(k => `<td class="c">${b.red[k] || '<span class="mute">0</span>'}</td>`).join('')}</tr>`).join('')}</table></div></div>
  <div class="card"><h3>เกณฑ์แบ่งสี (คะแนนรวมต่อประเด็น 0-9)</h3><div class="row"><label>แดง ถึง</label><input id="cut-r" type="number" min="0" max="8" value="${cut.red}" style="width:80px"><label>เหลือง ถึง</label><input id="cut-y" type="number" min="1" max="8" value="${cut.yellow}" style="width:80px"><button class="pri sm" onclick="saveCut()">บันทึกเกณฑ์</button></div>
   <p class="small mute">ตอนนี้: <span class="chip r">แดง 0–${cut.red}</span> <span class="chip y">เหลือง ${cut.red + 1}–${cut.yellow}</span> <span class="chip g">เขียว ${cut.yellow + 1}–9</span> ปรับให้กลุ่มแดงมีขนาดที่ครูดูแลรายคนได้ แล้วค่อยยืนยันกลุ่มในขั้นที่ 3 (เลือกกลุ่ม Red Zone)</p></div>
  <div class="row noprint"><button class="ghost" onclick="exportPreCSV()">⬇ ส่งออกผลคัดกรอง (CSV)</button></div>`;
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
function cohortHTML() {
  const rows = analyzeRound('pre').filter(r => r.sc && r.reds.length);
  if (!analyzeRound('pre').some(r => r.sc)) return '<div class="card hint warn">ยังไม่มีผลการประเมินก่อน รอครูส่งผลประเมินก่อน</div>';
  if (!S.sel) initSel();
  const cur = Object.values(S.cohort);
  const order = rows.slice().sort((a, b) => IK.indexOf(S.sel[a.st.id].issue) - IK.indexOf(S.sel[b.st.id].issue) || a.sc[S.sel[a.st.id].issue] - b.sc[S.sel[b.st.id].issue]);
  const nOn = k => order.filter(r => S.sel[r.st.id].on && S.sel[r.st.id].issue === k).length;
  return `<div class="card"><h3>กลุ่ม Red Zone ที่ยืนยันแล้ว: ${cur.length} คน</h3><div class="grid g3">${ISSUES.map(I => `<div class="small"><span class="dot" style="background:${I.color}"></span><b>${I.name}</b> ${cur.filter(c => c.issue === I.k).length} คน</div>`).join('')}</div>
   ${cur.length ? '' : '<div class="small mute">ยังไม่ได้ยืนยัน เลือกรายชื่อด้านล่างแล้วกด “ยืนยันกลุ่ม Red Zone”</div>'}</div>
  <div class="card"><h3>รายชื่อที่เข้าเกณฑ์แดง (${rows.length} คน)</h3><div class="hint">กติกา 1 คน 1 ประเด็น: แดงประเด็นเดียว → ประเด็นนั้น · แดงหลายประเด็น → ตามที่ครูห่วงที่สุด หรือคะแนนต่ำสุด · แอดมินเปลี่ยนประเด็นได้ในตาราง</div>
   <div class="row noprint"><label>เพดานต่อประเด็น</label><input id="cap" type="number" min="1" value="${S.cfg.cap}" style="width:80px"><button class="sm" onclick="autoPick()">เลือกอัตโนมัติ (คะแนนต่ำสุดก่อน)</button><span class="small mute">เลือกอยู่: ${ISSUES.map(I => `${I.name} ${nOn(I.k)}`).join(' · ')}</span></div>
   <div class="tw" style="margin-top:8px"><table><tr><th></th><th>ห้อง/เลขที่</th><th>ชื่อ</th>${ISSUES.map(I => `<th class="c">${I.name}</th>`).join('')}<th>ครูห่วง</th><th>จัดเข้าประเด็น</th><th class="hide-s">เหตุผล</th></tr>
   ${order.map(r => { const s = S.sel[r.st.id]; return `<tr><td><input type="checkbox" ${s.on ? 'checked' : ''} onchange="S.sel['${r.st.id}'].on=this.checked;render()"></td><td>${esc(className(r.st.classId))} / ${r.st.no}</td><td>${esc(r.st.name)}</td>${IK.map(k => `<td class="c">${r.sc[k]} ${chipZ(r.z[k])}</td>`).join('')}<td>${r.concern ? (r.concern === 'none' ? '-' : ISS[r.concern].name) : ''}</td>
    <td><select onchange="S.sel['${r.st.id}'].issue=this.value;render()">${ISSUES.map(I => `<option value="${I.k}" ${s.issue === I.k ? 'selected' : ''}>${I.name}</option>`).join('')}</select></td><td class="hide-s small mute">${esc(r.reds.length > 1 && s.issue !== r.issue ? 'ปรับโดยแอดมิน' : r.why)}</td></tr>`; }).join('')}</table></div>
   <div class="row" style="margin-top:12px"><button class="pri" onclick="confirmCohort()">ยืนยันกลุ่ม Red Zone (${order.filter(r => S.sel[r.st.id].on).length} คน)</button></div></div>`;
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
  const head = `<div class="row"><h2 class="grow">ขั้นติดตามเรดโซน</h2><button class="ghost sm" onclick="reload()">🔄 โหลดใหม่</button></div><p class="mute small">ผู้รับผิดชอบแต่ละประเด็นบันทึกหลักฐาน KPI และสิ่งที่ทำกับนักเรียนกลุ่มแดงรายเดือน · ตรวจกลางทางต้น ก.พ.</p>` + subNav('s2', [['track', 'ติดตามรายเดือน'], ['mid', 'ตรวจกลางทาง']]);
  if (!coh.length) return head + '<div class="card hint warn">ยังไม่มีกลุ่ม Red Zone ที่ยืนยัน <button class="sm" onclick="S.subs.s1=\'cohort\';setTab(\'s1\')">ไปเลือกกลุ่มในขั้นที่ 1</button></div>';
  if (sub === 'mid') return head + linkForm('mid') + linksList(['mid']) + midHTML();
  return head + linkForm('mon') + linksList(['mon']) + ISSUES.map(I => {
    const cs = coh.filter(c => c.issue === I.k).sort((a, b) => a.classId.localeCompare(b.classId) || a.no - b.no);
    return `<div class="card issue" style="--ic:${I.color}"><h3>${I.name} · ${cs.length} คน</h3><div class="small mute">ผู้ดูแล: ${esc(ownerOf(I.k))}</div>
     <div class="tw"><table><tr><th>นักเรียน</th><th class="c">ก่อน</th>${MONTHS.map(m => `<th class="c">${monthLabel(m)}</th>`).join('')}<th class="hide-s">สิ่งที่ทำล่าสุด</th></tr>
     ${cs.map(c => { const ls = Object.values(S.logs).filter(l => l.sid === c.sid).sort((a, b) => b.at - a.at); return `<tr><td>${esc(c.name)}<div class="small mute">${esc(className(c.classId))}/${c.no}</div></td><td class="c">${c.pre[c.issue]} ${chipZ(c.zPre)}</td>
      ${MONTHS.map(m => { const l = S.logs[m + '_' + c.sid]; if (!l) return '<td class="c mute">-</td>'; const a = l.k.reduce((x, y) => x + y, 0) / 3; return `<td class="c"><span class="chip ${kpiZ(a)}" title="${esc(l.action || '')}">${a.toFixed(1)}</span></td>`; }).join('')}<td class="hide-s small">${esc(ls[0] ? ls[0].action : '')}</td></tr>`; }).join('')}</table></div></div>`;
  }).join('') + '<p class="small mute">ตัวเลขในช่องเดือนคือค่าเฉลี่ยหลักฐาน KPI 3 ข้อ (0-3): <span class="chip r">&lt;1</span> <span class="chip y">1-1.9</span> <span class="chip g">≥2</span></p>';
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
    (sub === 'links' ? (S.classes.length ? linkForm('post') + linksList(['post']) + (Object.keys(S.cohort).length ? linkForm('mon') + '<p class="small mute">เลือกเดือน “สรุปปลายทาง” เพื่อให้ผู้รับผิดชอบสรุปหลักฐาน KPI ของแต่ละคนก่อนตัดสิน</p>' : '') : needRoster()) : resultHTML());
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
  const text = ['สรุปผลนักเรียนกลุ่ม Red Zone ปีงบประมาณ ' + S.fy, ...sm.map(s => `${s.I.name}: กลุ่มเป้าหมาย ${s.n} คน ประเมินหลัง ${s.m} คน หลังกิจกรรมเขียว ${s.g} เหลือง ${s.y} แดง ${s.r} | ขยับขึ้นและยืนยันด้วย KPI ${s.ok} คน (${pct(s.ok, s.n)}%) รอทบทวน ${s.review} ยังไม่ขยับ ${s.same} ลดลง ${s.down}`), `รวม: กลุ่มเป้าหมาย ${tot('n')} คน ขยับขึ้นและยืนยันแล้ว ${tot('ok')} คน (${pct(tot('ok'), tot('n'))}%) ขยับขึ้น (ตามคะแนนครู) ${tot('moved')} คน (${pct(tot('moved'), tot('n'))}%)`].join('\n');
  window._sumText = text;
  return `<div class="kpis"><div class="kpi"><b>${tot('n')}</b><span>กลุ่ม Red Zone</span></div><div class="kpi"><b>${tot('ok')}</b><span>ขยับและยืนยันแล้ว (${pct(tot('ok'), tot('n'))}%)</span></div><div class="kpi"><b>${tot('moved')}</b><span>ขยับตามคะแนนครู (${pct(tot('moved'), tot('n'))}%)</span></div><div class="kpi"><b>${tot('review') + tot('nokpi')}</b><span>รอทบทวน/รอหลักฐาน KPI</span></div></div>
  <div class="grid g3">${sm.map(s => `<div class="card issue" style="--ic:${s.I.color}"><h3>${s.I.name}</h3><div class="small">กลุ่มเป้าหมาย ${s.n} คน · ประเมินหลังแล้ว ${s.m}</div><div class="small mute" style="margin:6px 0 2px">ระดับหลังกิจกรรม (คะแนนรวมครู+KPI)</div>${zbar(s.g, s.y, s.r)}
   <div class="small" style="margin-top:8px"><span class="chip g">ขยับและยืนยัน ${s.ok}</span> <span class="chip y">ทบทวน ${s.review}</span> <span class="chip b">รอ KPI ${s.nokpi}</span> <span class="chip r">ไม่ขยับ ${s.same + s.down}</span></div><b class="kt" style="font-size:22px;color:${s.I.color}">${pct(s.ok, s.n)}%</b> <span class="small mute">ของกลุ่มเป้าหมายขยับและยืนยันแล้ว</span></div>`).join('')}</div>
  <div class="card"><h3>เปรียบเทียบการเปลี่ยนแปลงเฉลี่ย (คะแนนครู เพิ่ม/ลดต่อประเด็น)</h3><div class="row"><span class="chip r">กลุ่ม Red Zone ${avg(mine)} คะแนน (n=${mine.length})</span><span class="chip n">นักเรียนกลุ่มอื่น ${avg(others)} คะแนน (n=${others.length})</span></div><p class="small mute">กลุ่มที่เริ่มจากคะแนนต่ำมักเพิ่มขึ้นเองบางส่วนตอนวัดซ้ำ (ถดถอยสู่ค่าเฉลี่ย) จึงควรอ่านตัวเลขนี้คู่กับกลุ่มเปรียบเทียบและเรื่องเล่ารายกรณี</p></div>
  <div class="card"><h3>ผลรายคน</h3><div class="tw"><table><tr><th>นักเรียน</th><th>ประเด็น</th><th class="c">ก่อน</th><th class="c">หลัง</th><th class="c">+/-</th><th class="c">KPI (0-9)</th><th class="c">รวม</th><th>สถานะ</th></tr>
  ${J.map(j => `<tr><td>${esc(j.c.name)}<div class="small mute">${esc(className(j.c.classId))}/${j.c.no}</div></td><td>${ISS[j.k].name}</td><td class="c">${j.pre} ${chipZ(j.zPre)}</td><td class="c">${j.po == null ? '-' : j.po + ' ' + (chipZ(j.zPost))}</td><td class="c">${j.gain == null ? '-' : (j.gain > 0 ? '+' : '') + j.gain}</td><td class="c">${j.kp ? j.kp.sum9 + ' ' + chipZ(j.zK) : '-'}</td><td class="c">${j.merged == null ? '-' : j.merged.toFixed(1) + ' ' + chipZ(j.zF)}</td><td><span class="chip ${STATUS[j.status][1]}">${STATUS[j.status][0]}</span></td></tr>`).join('')}</table></div>
  <p class="small mute">เกณฑ์: ขยับ = ข้ามโซนขึ้นและคะแนนเพิ่มอย่างน้อย ${cfg.gain} · ยืนยัน = ระดับ KPI ไม่ต่ำกว่าระดับคะแนนครู${cfg.tol ? ' เกิน ' + cfg.tol + ' ระดับ' : ''} · คะแนนรวม = ครู ${Math.round(cfg.w * 100)}% + KPI ${Math.round((1 - cfg.w) * 100)}% (ปรับได้ใน ตั้งค่า → เกณฑ์และผู้รับผิดชอบ)</p></div>
  <div class="card"><h3>ข้อความสรุปสำหรับนำเสนอ (DE ปลายน้ำ)</h3><pre style="white-space:pre-wrap;font-family:inherit;margin:0" class="small">${esc(text)}</pre><div class="row noprint" style="margin-top:8px"><button class="sm" onclick="navigator.clipboard&&navigator.clipboard.writeText(window._sumText).then(()=>toast('คัดลอกแล้ว'))">คัดลอก</button><button class="sm ghost" onclick="exportResultCSV()">⬇ ส่งออกผลรายคน (CSV)</button><button class="sm ghost" onclick="print()">🖨 พิมพ์</button></div></div>`;
}
function exportResultCSV() {
  const rows = [['ห้อง', 'เลขที่', 'ชื่อ', 'ประเด็น', 'คะแนนก่อน', 'สีก่อน', 'คะแนนหลัง', 'สีหลัง', 'เปลี่ยน', 'KPI(0-9)', 'สี KPI', 'คะแนนรวม', 'สีสุดท้าย', 'สถานะ']];
  judge().forEach(j => rows.push([className(j.c.classId), j.c.no, j.c.name, ISS[j.k].name, j.pre, ZN[j.zPre] || '', j.po == null ? '' : j.po, ZN[j.zPost] || '', j.gain == null ? '' : j.gain, j.kp ? j.kp.sum9 : '', ZN[j.zK] || '', j.merged == null ? '' : j.merged.toFixed(1), ZN[j.zF] || '', STATUS[j.status][0]]));
  download('redzone-result-' + S.fy + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
}

/* ---------- โหมดผู้ใช้งาน (พรีวิวมุมมองครู) ---------- */
function userPreviewHTML() {
  const ls = S.links.slice(0, 8);
  return `<main><div class="card"><h3>มุมมองของครู (ผู้ใช้งาน)</h3><p class="small">ครูไม่ต้องล็อกอิน เปิดลิงก์ที่แอดมินส่งให้ แล้วกรอกชื่อ ประเมินนักเรียนทีละคนบนมือถือ ระบบบันทึกอัตโนมัติ ครูหลายคนเปิดลิงก์เดียวกันแบ่งกันประเมินได้</p>
  ${ls.length ? ls.map(l => `<div class="linkrow"><div class="grow"><b>${ROUND_NAME[l.type]}</b> · ${esc(l.className || ISS[l.issue].name)} ${l.label ? '· ' + esc(l.label) : ''}</div><button class="sm" onclick="previewLink('${l.id}')">ดูพรีวิว</button><button class="sm ghost" onclick="copyLink('${l.id}')">คัดลอกลิงก์</button></div>`).join('') : '<div class="hint warn">ยังไม่มีลิงก์ สร้างได้ที่ขั้นที่ 1</div>'}</div></main>`;
}
function previewLink(id) { const l = S.links.find(x => x.id === id); teacherPreview(Object.assign({}, l, { id })); render(); scrollTo(0, 0); }

/* ---------- ตั้งค่า ---------- */
function setHTML() {
  const sub = S.subs.set;
  return `<h2>ตั้งค่า</h2>` + subNav('set', [['brand', 'ชื่อ โลโก้ ไอคอน'], ['params', 'ปีงบประมาณ เกณฑ์ ผู้รับผิดชอบ'], ['roster', 'ทะเบียนนักเรียน'], ['data', 'ข้อมูล ส่งออก ล้างข้อมูล']]) + ({ brand: brandHTML, params: paramsHTML, roster: rosterHTML, data: dataHTML })[sub]();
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
   <div><label>เพดานกลุ่มแดงต่อประเด็น</label><input id="p-cap" type="number" value="${c.cap}"></div><div><label>คะแนนที่ต้องเพิ่มจึงนับว่าขยับ</label><input id="p-gain" type="number" value="${c.gain}"></div>
   <div><label>น้ำหนักคะแนนครู (%)</label><input id="p-w" type="number" min="0" max="100" value="${Math.round(c.w * 100)}"></div><div><label>ยอมให้ KPI ต่ำกว่าครูได้ (ระดับ)</label><input id="p-tol" type="number" min="0" max="2" value="${c.tol}"></div></div></div>
  <div class="card"><h3>ผู้รับผิดชอบประเด็น</h3><div class="grid g3">${ISSUES.map(I => `<div><label>${I.name}</label><input id="p-own-${I.k}" value="${esc(ownerOf(I.k))}"></div>`).join('')}</div><div style="margin-top:12px"><button class="pri" onclick="saveParams()">บันทึกการตั้งค่า</button></div></div>`;
}
async function addFY() { const y = +$('#newfy').value; if (!(y > 2500 && y < 2700)) { toast('กรอกปี พ.ศ. ให้ถูกต้อง'); return; } if (!S.cfg.years.includes(y)) S.cfg.years = [...S.cfg.years, y].sort(); await D.set('settings/main', { years: S.cfg.years }); await setFY(y); toast('เพิ่มปีงบประมาณ ' + y + ' แล้ว'); }
async function saveParams() {
  const v = id => +$('#' + id).value, red = v('p-red'), yel = v('p-yel');
  if (!(red >= 0 && yel > red && yel <= 8)) { toast('เกณฑ์สีไม่ถูกต้อง'); return; }
  Object.assign(S.cfg, { cut: { red, yellow: yel }, cap: v('p-cap') || 10, gain: v('p-gain'), w: Math.min(100, Math.max(0, v('p-w'))) / 100, tol: v('p-tol') });
  IK.forEach(k => S.cfg.owners[k] = $('#p-own-' + k).value.trim());
  await D.set('settings/main', { cut: S.cfg.cut, cap: S.cfg.cap, gain: S.cfg.gain, w: S.cfg.w, tol: S.cfg.tol, owners: S.cfg.owners, fy: S.fy }); S.sel = null; render(); toast('บันทึกการตั้งค่าแล้ว');
}

function rosterHTML() {
  return `<div class="card"><h3>นำเข้ารายชื่อนักเรียนและห้อง ด้วยไฟล์ template</h3>
   <ol class="small"><li>ดาวน์โหลดไฟล์ template แล้วเปิดด้วย Excel / Google Sheets</li><li>กรอกคอลัมน์ <b>ชั้น/ห้อง · เลขที่ · ชื่อ-สกุล · ครูประจำชั้น</b> (คอลัมน์ครูไม่บังคับ) ได้หลายห้องในไฟล์เดียว</li><li>บันทึกเป็น .csv หรือ .xlsx แล้วเลือกไฟล์ด้านล่าง</li></ol>
   <div class="row"><button class="pri" onclick="dlTemplate()">⬇ ดาวน์โหลด template (.csv)</button></div>
   <div class="drop" style="margin-top:10px"><input type="file" id="ros-file" accept=".csv,.tsv,.txt,.xlsx,.xls" onchange="readRosterFile(this.files[0])"><div class="small mute" style="margin-top:6px">ชื่อซ้ำกับของเดิม (ห้อง+เลขที่เดียวกัน) จะอัปเดต ไม่ซ้ำซ้อน</div></div>
   <div id="ros-prev"></div>
   <details style="margin-top:10px"><summary class="small">หรือวางข้อความจาก Excel (เลขที่, ชื่อ-สกุล, ห้อง)</summary><textarea id="ros-txt" rows="5" placeholder="1&#9;เด็กชายตัวอย่าง หนึ่ง&#9;ม.1/1"></textarea><div class="row" style="margin-top:8px"><button onclick="importRosterText()">นำเข้าจากข้อความ</button></div></details>
   <div class="small mute" style="margin-top:8px">ตอนนี้มี ${S.students.length} คน ${S.classes.length} ห้อง</div></div>
  <div class="card"><h3>ห้องเรียนและครูประจำชั้น</h3>${S.classes.length ? `<div class="tw"><table><tr><th>ห้อง</th><th class="c">นักเรียน</th><th>ครูประจำชั้น (ไว้แสดงในรายการลิงก์)</th><th></th></tr>${S.classes.map(c => `<tr><td>${esc(c.name)}</td><td class="c">${S.students.filter(s => s.classId === c.id).length}</td><td><input value="${esc(c.teachers || '')}" onchange="saveTeachers('${esc(c.id)}',this.value)" placeholder="ชื่อครู"></td><td><button class="sm dng" onclick="delClass('${esc(c.id)}')">ลบห้อง</button></td></tr>`).join('')}</table></div>` : '<span class="mute">ยังไม่มีห้อง</span>'}</div>`;
}
function dlTemplate() {
  const rows = [['ชั้น/ห้อง', 'เลขที่', 'ชื่อ-สกุล', 'ครูประจำชั้น'], ['ม.1/1', 1, 'เด็กชายตัวอย่าง หนึ่ง', 'ครูตัวอย่าง'], ['ม.1/1', 2, 'เด็กหญิงตัวอย่าง สอง', 'ครูตัวอย่าง'], ['ม.2/1', 1, 'เด็กชายตัวอย่าง สาม', 'ครูตัวอย่าง อีกท่าน']];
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
  if (!ROS_PENDING || !ROS_PENDING.length) return; const ops = [], cls = {};
  ROS_PENDING.forEach(x => { const classId = slug(x.cn), id = classId + '-' + String(x.no).padStart(2, '0'); cls[classId] = cls[classId] || { name: x.cn }; if (x.teacher) cls[classId].teachers = x.teacher; ops.push({ op: 'set', p: P('students') + '/' + id, o: { no: x.no, name: x.name, classId } }); });
  Object.entries(cls).forEach(([id, o]) => ops.push({ op: 'set', p: P('classes') + '/' + id, o }));
  const n = ROS_PENDING.length; ROS_PENDING = null; await D.batch(ops); await loadAll(); render(); toast('นำเข้า ' + n + ' คน');
}
async function importRosterText() {
  const lines = $('#ros-txt').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean), ops = [], cls = new Set(), seen = new Set(); let n = 0;
  for (const l of lines) {
    const p = l.split(/\t|,|;/).map(x => x.trim()); if (p.length < 3 || !/^\d+$/.test(p[0])) continue;
    const no = +p[0], name = p[1], cn = p.slice(2).join(' ').trim(), classId = slug(cn), id = classId + '-' + String(no).padStart(2, '0');
    if (!name || !cn || seen.has(id)) continue; seen.add(id); cls.add(cn);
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
async function saveTeachers(id, v) { await D.set(P('classes') + '/' + id, { teachers: v.trim() }); const c = S.classes.find(x => x.id === id); if (c) c.teachers = v.trim(); toast('บันทึกแล้ว'); }
function delClass(id) { ask(`ลบห้อง <b>${esc(className(id))}</b> พร้อมรายชื่อนักเรียนในห้อง? (ผลประเมินที่บันทึกไว้แล้วจะไม่ถูกลบ)`, async () => { const ops = S.students.filter(s => s.classId === id).map(s => ({ op: 'del', p: P('students') + '/' + s.id })); ops.push({ op: 'del', p: P('classes') + '/' + id }); await D.batch(ops); await loadAll(); render(); toast('ลบห้องแล้ว'); }, 'ลบห้อง'); }

/* ---------- ข้อมูล: ส่งออก JSON / นำเข้า / ล้าง ---------- */
const COLS = ['students', 'classes', 'links', 'ratings', 'cohort', 'logs'];
const COLN = { students: 'ทะเบียนนักเรียน', classes: 'ห้องเรียน', links: 'ลิงก์ที่ออก', ratings: 'ผลการประเมินของครู', cohort: 'กลุ่ม Red Zone ที่ยืนยัน', logs: 'บันทึกติดตามรายเดือน' };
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
async function seedDemo(level) {
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const names = ['สมชาย', 'สมหญิง', 'ธนากร', 'พิมพ์ใจ', 'ภูมิพัฒน์', 'ชลธิชา', 'วีรภัทร', 'อรปรียา', 'กิตติพงษ์', 'นิภาพร', 'ปรเมศวร์', 'ศิริพร', 'เอกชัย', 'รัตนาภรณ์', 'ณัฐวุฒิ', 'กมลชนก', 'อนุชา', 'สุพัตรา', 'จักรกฤษณ์', 'มณีรัตน์'];
  const cls = [['ม.1/1', 22], ['ม.2/1', 20], ['ม.3/1', 21], ['ม.4/1', 20], ['ม.5/1', 18], ['ม.6/1', 19]], ops = [];
  const rate = (round, sid, classId, bias, linkId, by, items) => ops.push({ op: 'set', p: P('ratings') + '/' + round + '_' + sid, o: { round, sid, classId, items, concern: '', by, linkId, at: Date.now() }, replace: true });
  const roster = {};
  cls.forEach(([cn, n]) => { const classId = slug(cn); ops.push({ op: 'set', p: P('classes') + '/' + classId, o: { name: cn, teachers: 'ครูตัวอย่าง ' + cn } }); roster[classId] = [];
    for (let i = 1; i <= n; i++) { const id = classId + '-' + String(i).padStart(2, '0'), name = (i % 2 ? 'เด็กชาย' : 'เด็กหญิง') + names[(i * 7 + cn.length) % names.length] + ' ' + names[(i * 3) % names.length] + 'พงศ์'; ops.push({ op: 'set', p: P('students') + '/' + id, o: { no: i, name, classId } }); roster[classId].push({ sid: id, no: i, name, classId }); } });
  const lid = {}; cls.forEach(([cn]) => { const classId = slug(cn); lid[classId] = 'demo' + classId.replace(/[^a-z0-9]/gi, '') + 'pre'; ops.push({ op: 'set', p: P('links') + '/' + lid[classId], o: { type: 'pre', classId, className: cn, issue: '', from: 0, to: 0, label: 'ตัวอย่าง', roster: roster[classId], month: '', at: Date.now() }, replace: true }); });
  const gen = (risk) => { const items = {}; ISSUES.forEach(I => { const weak = rnd() < risk; I.items.forEach(it => { items[it.id] = weak ? Math.floor(rnd() * 2.2) : 1 + Math.floor(rnd() * 3); }); }); return items; };
  const pre = {};
  cls.forEach(([cn]) => { const classId = slug(cn); roster[classId].forEach(s => { const items = gen(0.2); pre[s.sid] = items; const sc = sums({ items }), as = assignIssue(sc, '', S.cfg.cut); rate('pre', s.sid, classId, 0, lid[classId], 'ครูตัวอย่าง', items); const ci = ops[ops.length - 1].o; ci.concern = as.reds.length ? as.reds[0] : 'none'; }); });
  await D.batch(ops);
  if (level >= 2) {
    await loadAll(); const rows = analyzeRound('pre').filter(r => r.reds.length), ops2 = [], cap = 6;
    IK.forEach(k => rows.filter(r => r.issue === k).sort((a, b) => a.sc[k] - b.sc[k]).slice(0, cap).forEach(r => {
      ops2.push({ op: 'set', p: P('cohort') + '/' + r.st.id, o: { sid: r.st.id, name: r.st.name, classId: r.st.classId, no: r.st.no, issue: k, pre: r.sc, zPre: r.z[k], at: Date.now() }, replace: true });
      ['2026-12', '2027-01', '2027-02'].forEach((m, mi) => ops2.push({ op: 'set', p: P('logs') + '/' + m + '_' + r.st.id, o: { sid: r.st.id, month: m, issue: k, k: [0, 1, 2].map(() => Math.min(3, Math.floor(rnd() * 2 + mi * 0.7))), action: 'พูดคุยรายบุคคล ติดตามงานรายสัปดาห์', note: '', by: 'ครูตัวอย่าง', linkId: 'demo', at: Date.now() + mi }, replace: true }));
      const items = {}; ISS[k].items.forEach(it => items[it.id] = Math.min(3, Math.floor(rnd() * 3) + 1)); const full = Object.assign({}, pre[r.st.id], items);
      ops2.push({ op: 'set', p: P('ratings') + '/post_' + r.st.id, o: { round: 'post', sid: r.st.id, classId: r.st.classId, items: full, concern: '', by: 'ครูตัวอย่าง', linkId: 'demo', at: Date.now() }, replace: true });
      ops2.push({ op: 'set', p: P('logs') + '/final_' + r.st.id, o: { sid: r.st.id, month: 'final', issue: k, k: [0, 1, 2].map(() => Math.min(3, 1 + Math.floor(rnd() * 3))), action: 'สรุปปลายทาง', note: '', by: 'ครูตัวอย่าง', linkId: 'demo', at: Date.now() }, replace: true });
    }));
    await D.batch(ops2);
  }
  await loadAll(); S.sel = null; toast('สร้างข้อมูลตัวอย่างแล้ว');
}
