'use strict';
/* =====================================================================
   teacher.js = โหมดผู้ใช้งาน: ครูที่ปรึกษาเปิดลิงก์ที่แอดมินออกให้
   ไม่ต้องล็อกอิน (ใช้ Anonymous Auth) แบ่งกันประเมินได้โดยเปิดลิงก์เดียวกันพร้อมกัน
   ===================================================================== */
const T = { link: null, ratings: {}, logs: {}, subj: [], subjErr: '', view: qs.get('view') || 'kpi', draft: {}, open: null, name: LS.get('rz_tname') || '', mode: LS.get('rz_mode') === 'paper' ? 'paper' : 'web', dirty: {}, ptool: '', from: '', to: '', hide: false, month: '', err: '', preview: false };

async function bootTeacher() {
  // โหลดตั้งค่าและลิงก์พร้อมกัน (ลิงก์ระบุปีมาแล้ว)
  const settings = loadSettings().catch(() => { });
  let early = null;
  if (+FY_URL && D) { S.fy = +FY_URL; early = D.get(P('links') + '/' + TOKEN); early.catch(() => { }); }
  await settings;
  applyBrand();
  if (!D) { T.err = A.err || 'เชื่อมต่อฐานข้อมูลไม่ได้'; return; }
  try {
    T.link = await (early || D.get(P('links') + '/' + TOKEN));
    if (!T.link) { T.err = 'ไม่พบลิงก์นี้ หรือแอดมินปิดลิงก์แล้ว'; return; }
    T.link.id = TOKEN;
    if (T.link.teacher && !T.link.grade) T.name = T.link.teacher;
    await teacherReload();
    if (T.link.type === 'mon') T.month = T.link.month || MONTHS[1];
    if (T.view === 'print') { T.view = 'kpi'; T.mode = 'paper'; }
    const sp = qs.get('s'); if (sp && (T.link.roster || []).some(x => x.sid === sp)) { T.open = sp; T.jump = sp; }
  } catch (e) { T.err = 'อ่านลิงก์ไม่สำเร็จ: ' + (e.code || e.message); }
}
async function teacherReload() {
  const lk = T.link.id || TOKEN;
  if (T.link.type === 'mon') {
    const subj = D.list(P('subj'), ['linkId', lk]).then(x => [x, ''], e => [[], 'ยังอ่านใบย่อยไม่ได้ แอดมินต้องเผยแพร่กฎฐานข้อมูลชุดใหม่ (' + (e.code || e.message) + ')']);
    T.logs = Object.fromEntries((await D.list(P('logs'), ['linkId', lk])).map(r => [r.id, r]));
    [T.subj, T.subjErr] = await subj;
  }
  else T.ratings = Object.fromEntries((await D.list(P('ratings'), ['linkId', lk])).map(r => [r.id, r]));
}
function teacherPreview(link, view) { T.link = link; T.preview = true; T.ratings = {}; T.logs = {}; T.draft = {}; T.dirty = {}; T.month = MONTHS[1]; T.view = view || 'kpi'; T.subj = (S.subj || []).filter(o => o.linkId === link.id); }
const sIssue = s => s.issue || T.link.issue;

const tKey = (sid) => (T.link.type === 'mon' ? T.month : T.link.type) + '_' + sid;
const tRec = sid => T.link.type === 'mon' ? T.logs[tKey(sid)] : T.ratings[tKey(sid)];
const tDraft = sid => T.draft[tKey(sid)] || (T.draft[tKey(sid)] = (() => {
  const r = tRec(sid);
  if (T.link.type === 'mon') {
    const v = r && r.v ? JSON.parse(JSON.stringify(r.v)) : {};
    const s = T.link.roster.find(x => x.sid === sid);
    if (!r) carryForward(sid, sIssue(s), v);
    return { v, old: r && !r.v ? r.k : null, action: r ? r.action : '', note: r ? r.note : '' };
  }
  // ยังไม่เคยบันทึก: ตั้งคะแนนเริ่มต้นเป็น 3 ไว้ให้ครูปรับลง (ยังไม่นับว่าประเมินจนกว่าจะกดบันทึก และต้องเลือกประเด็นที่ห่วงก่อน)
  return { items: r ? Object.assign({}, r.items) : Object.fromEntries(ISSUES.flatMap(I => I.items.map(it => [it.id, 3]))), concern: r ? r.concern : '' };
})());
const tLevels = sid => { const s = T.link.roster.find(x => x.sid === sid); return kpiPasses(sIssue(s), tDraft(sid).v); };
// ยกยอดผลจากเดือนก่อน: เครื่องมือที่วัดครั้งเดียว/วัดไม่ทุกเดือน ไม่ต้องกรอกซ้ำ (ยกเว้นเวรที่นับใหม่ทุกเดือน) · r.at = เดือนที่วัดจริง
function carryForward(sid, issue, v) {
  const prev = Object.values(T.logs).filter(l => l.sid === sid && l.v && (T.month === 'final' ? l.month !== 'final' : l.month < T.month)).sort((a, b) => a.month.localeCompare(b.month));
  ISS[issue].kpis.forEach(q => { const K = kk(q.code); toolsOf(q.code).forEach((t, ti) => { if (t.type === 'ratio') return;
    for (let i = prev.length - 1; i >= 0; i--) { const r = ((prev[i].v || {})[K] || {})['t' + ti]; if (r && toolPass(t, r) != null) { (v[K] = v[K] || {})['t' + ti] = Object.assign({}, r, { at: r.at || prev[i].month }); break; } } }); });
}
const tComplete = sid => { const d = tDraft(sid); return T.link.type === 'mon' ? tLevels(sid).some(x => x != null) : (IK.every(k => ISS[k].items.every(it => d.items[it.id] != null)) && !!d.concern); };

function teacherHTML() {
  const c = S.cfg, L = T.link;
  const head = `<header class="top"><img src="${esc(logoSrc())}" alt=""><div class="tt"><h1>${esc(c.appTitle)}</h1><small>${esc(c.schoolName)} · ปีงบประมาณ ${S.fy}</small></div></header>`;
  if (T.err || !L) return head + `<main><div class="card hint bad">${esc(T.err || 'กำลังโหลด…')}${A.err ? '<br>' + esc(A.err) : ''}</div></main>`;
  const mon = L.type === 'mon';
  let roster = L.roster || [];
  const f = +T.from || 0, t = +T.to || 1e9;
  const done = roster.filter(s => tRec(s.sid)).length;
  let list = roster.filter(s => s.no >= f && s.no <= t && (!T.hide || !tRec(s.sid)));
  const title = `${ROUND_NAME[L.type]}${L.className ? ' · ' + L.className : ''}${L.grade ? ' · ระดับชั้น ' + L.grade : ''}${L.issue ? ' · ' + ISS[L.issue].name : ''}`;
    if (mon && T.view === 'subject') return head + previewBar() + `<main>${subjHTML(L)}</main>`;
  return head + (T.preview ? previewBar() : '') + `<main>${modeBar()}${mon ? subjEntry() : ''}
  <div class="card"><h3>${esc(title)}</h3>
   <div class="small mute">${esc(L.label || '')}${L.from || L.to ? ' · เลขที่ ' + (L.from || 1) + '–' + (L.to || 'สุดท้าย') : ''} · นักเรียน ${roster.length} คน</div>
   <div class="row" style="margin-top:8px"><div class="grow"><label>ชื่อผู้ประเมิน (ครู)</label>${namePick(T.name, "T.name=v;LS.set('rz_tname',v)", 'tname', String(L.teacher || '').split(',').map(x => x.trim()).filter(Boolean))}</div>
   ${mon ? `<div><label>เดือนที่บันทึก</label><select onchange="if(Object.keys(T.dirty).length){this.value=T.month;toast('กรุณาบันทึกที่กรอกก่อนเปลี่ยนเดือน');return}T.month=this.value;T.open=null;render()">${MONTHS.map(m => `<option value="${m}" ${T.month === m ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select></div>` : ''}</div>
   <div style="margin-top:10px"><div class="pbar"><i style="width:${pct(done, roster.length)}%"></i></div><div class="small mute">บันทึกแล้ว ${done}/${roster.length} คน</div></div>
   ${mon || T.mode === 'paper' ? '' : `<div class="hint">ให้คะแนนตามพฤติกรรมที่เห็นในช่วง 4-6 สัปดาห์ที่ผ่านมา<br><b>0</b> แทบไม่เคย · <b>1</b> นาน ๆ ครั้ง (ต้องเตือนเกือบทุกครั้ง) · <b>2</b> บ่อยครั้ง (เตือนบ้าง) · <b>3</b> เป็นประจำ (ทำเองสม่ำเสมอ)</div>`}
   <div class="row small"><span>แบ่งกันประเมิน: เลขที่</span><input style="width:70px" type="number" min="1" value="${esc(T.from)}" placeholder="จาก" onchange="T.from=this.value;render()"><span>ถึง</span><input style="width:70px" type="number" min="1" value="${esc(T.to)}" placeholder="ถึง" onchange="T.to=this.value;render()"><label class="row"><input type="checkbox" ${T.hide ? 'checked' : ''} onchange="T.hide=this.checked;render()"> ซ่อนคนที่บันทึกแล้ว</label><button class="sm" onclick="teacherRefresh()">🔄 รีเฟรช</button></div>
  </div>
  ${T.mode === 'paper' ? paperHTML(L) : list.map(s => tCard(s, mon)).join('') || '<div class="card mute">ไม่มีรายชื่อในช่วงนี้</div>'}
  <div class="small mute" style="text-align:center;margin-top:20px">ออกแบบและพัฒนาระบบโดย ครูนนทพัทธ์ หิรัญเรือง</div></main>`;
}
const previewBar = () => T.preview ? '<div class="demobar noprint">โหมดพรีวิวของครู (ไม่บันทึกข้อมูลจริง) <button class="sm" onclick="T.preview=false;T.link=null;render()">กลับ</button></div>' : '';
async function teacherRefresh() { if (!T.preview) { await teacherReload(); } render(); toast('รีเฟรชแล้ว'); }

function tCard(s, mon) {
  const rec = tRec(s.sid), open = T.open === s.sid, d = open ? tDraft(s.sid) : null;
  const by = rec ? esc(rec.by || '') : '';
  return `<details class="tcard ${rec ? 'done' : ''}" ${open ? 'open' : ''}>
   <summary onclick="event.preventDefault();tOpen('${s.sid}')" id="c-${s.sid}">
    <span class="no">${s.no}</span><span class="grow"><b>${esc(s.name)}</b>${mon ? `<div class="small mute">${esc(s.cls || '')}${s.cno ? ' เลขที่ ' + s.cno : ''} · <span style="color:${ISS[sIssue(s)].color}">${esc(ISS[sIssue(s)].name)}</span></div>` : ''}</span>
    ${rec ? `<span class="chip g">✓ ${by || 'บันทึกแล้ว'}</span>` : '<span class="chip n">ยังไม่บันทึก</span>'}</summary>
   ${open ? `<div class="tbody">${mon ? monBody(s, d) : rateBody(s, d)}
     <div class="row" style="margin-top:14px"><button class="pri" onclick="tSave('${s.sid}')" ${tComplete(s.sid) ? '' : 'disabled'}>บันทึกและไปคนถัดไป</button>${tComplete(s.sid) ? '' : `<span class="small mute">${mon ? 'กรอกผลอย่างน้อย 1 KPI' : 'ตอบให้ครบ 9 ข้อและเลือกประเด็นที่ห่วง'}</span>`}</div></div>` : ''}
  </details>`;
}
// วาดใหม่เฉพาะการ์ดของนักเรียนคนเดียว ไม่วาดทั้งหน้า (หน้าไม่กระตุกบนมือถือ)
function tPaint(sid) {
  const e = document.getElementById('c-' + sid), s = e && (T.link.roster || []).find(x => x.sid === sid);
  if (!s) { render(); return; }
  e.parentNode.outerHTML = tCard(s, T.link.type === 'mon');
}
function tOpen(sid) {
  const prev = T.open; T.open = prev === sid ? null : sid;
  if (prev && prev !== sid) tPaint(prev);
  tPaint(sid);
  if (T.open) { const e = document.getElementById('c-' + sid); e && e.scrollIntoView({ block: 'start' }); }
}
function rateBody(s, d) {
  return ISSUES.map(I => `<div class="ihd" style="--ic:${I.color}">ประเด็น ${esc(I.name)}</div>` + I.items.map((it, i) => `<div class="q"><div class="qt">${i + 1}. ${esc(it.t)}</div><div class="qk">เชื่อมกับ KPI ${esc(it.kpi)} · ตรวจเทียบ: ${esc(it.ev)}</div>
    <div class="opts">${FREQ.map(([v, l]) => `<button class="${d.items[it.id] === +v ? 'on' : ''}" onclick="tSet('${s.sid}','${it.id}',${v})">${v}<small>${l}</small></button>`).join('')}</div></div>`).join('')).join('') +
    `<div class="ihd" style="--ic:#7c3aed">ประเด็นที่ครูห่วงที่สุดสำหรับนักเรียนคนนี้</div><div class="chips" style="margin-top:8px">${ISSUES.map(I => `<button class="${d.concern === I.k ? 'on' : ''}" onclick="tConcern('${s.sid}','${I.k}')">${I.name}</button>`).join('')}<button class="${d.concern === 'none' ? 'on' : ''}" onclick="tConcern('${s.sid}','none')">ไม่มี</button></div>`;
}
const pfCls = p => 'lvb ' + (p == null ? '' : p ? 'l3' : 'l0');
const pfTxt = (p, none) => p == null ? none : p ? '✓ ผ่าน' : '✗ ไม่ผ่าน';
function toolInput(sid, q, t, ti, r) {
  const K = kk(q.code), id = `'${sid}','${K}',${ti}`, l = toolPass(t, r);
  const num = (f, ph, w) => `<input type="number" min="0" step="any" inputmode="decimal" style="max-width:${w || 110}px" placeholder="${ph}" value="${r[f] == null ? '' : esc(r[f])}" oninput="tNum(${id},'${f}',this.value)">`;
  let body = '';
  if (t.type === 'level') body = `<div class="chips">${lvLabels(t).map((x, xi) => `<button class="${+r.l === xi && nOK(r.l) ? 'on' : ''}" onclick="tLv(${id},${xi})">${esc(x.t)}</button>`).join('')}</div>`;
  if (t.type === 'score') body = `<div class="row" style="flex-wrap:nowrap">ได้ ${num('g', 'คะแนน')} จากคะแนนเต็ม ${num('m', t.max || 'เต็ม')}</div>`;
  if (t.type === 'count0') body = `<div class="row" style="flex-wrap:nowrap">จำนวน ${num('n', '0')} วิชา/รายการ</div>`;
  if (t.type === 'hours') body = `<div class="row" style="flex-wrap:nowrap">ชั่วโมงสะสมจากแบบบันทึก ${num('x', '0')} ชม.</div><div class="small mute">นับเฉพาะกิจกรรมที่โรงเรียนจัดและมีครูลงชื่อรับรอง</div>`;
  if (t.type === 'ratio') body = `<div class="row" style="flex-wrap:nowrap">ทำ ${num('k', 'ครั้ง', 90)} จากที่กำหนด ${num('d', 'ครั้ง', 90)} ครั้ง</div>`;
  return `<div class="kf tool"><div class="row" style="align-items:flex-start"><div class="grow"><b class="small">📄 ${esc(t.name)}</b>${t.main === false ? ' <span class="chip n">ตัวเสริม</span>' : ''}${t.once ? ` <span class="chip b">จัดครั้งเดียว${t.month ? ' · ' + monthLabel(t.month) : ''}</span>` : ''}${r.at && r.at !== T.month ? ` <span class="chip y" id="cf-${sid}-${K}-${ti}">ยกมาจาก ${monthLabel(r.at)}</span>` : ''}${t.once && t.month === T.month && l == null ? '<div class="small" style="color:#b45309">⚠ เดือนนี้เป็นเดือนที่จัดกิจกรรมนี้ กรอกผลจากใบคะแนน</div>' : ''}${t.owner ? `<div class="small mute">ผู้ใช้เครื่องมือ: ${esc(t.owner)}${t.when ? ' · ' + esc(t.when) : ''}</div>` : ''}</div><span id="tl-${sid}-${K}-${ti}" class="${pfCls(l)}">${pfTxt(l, '-')}</span></div>${webToolBody(sid, K, ti, t, r, body)}<div class="small mute">เกณฑ์: ${esc(toolRule(t))}</div></div>`;
}
function monBody(s, d) {
  const I = ISS[sIssue(s)], lv = tLevels(s.sid);
  return `<div class="ihd" style="--ic:${I.color}">หลักฐาน KPI ประเด็น ${esc(I.name)} · ${monthLabel(T.month)}</div>` +
    (d.old ? `<div class="hint warn small">มีบันทึกแบบเดิม (ระดับ ${d.old.join(', ')}) กรอกใหม่เพื่อแทนที่</div>` : '') +
    subjBox(s) +
    `<div class="hint small">ให้คะแนนหรือกรอกตัวเลขจากหลักฐานที่ครูผู้รับผิดชอบ KPI ส่งมา เครื่องมือไหนเดือนนี้ยังไม่ได้ใช้ ปล่อยว่างได้ ผลที่เคยกรอกเดือนก่อนจะยกมาให้อัตโนมัติ (มีป้าย “ยกมาจาก…”) แก้ทับได้ถ้ามีการวัดใหม่</div>` +
    I.kpis.map((q, i) => { const raw = d.v[kk(q.code)] || {}; return `<div class="q kq"><div class="row"><div class="qt grow">KPI ${q.code} ${esc(q.t)}</div><span id="lv-${s.sid}-${i}" class="${pfCls(lv[i])}">${pfTxt(lv[i], 'ยังไม่กรอก')}</span></div>
      ${toolsOf(q.code).map((t, ti) => toolInput(s.sid, q, t, ti, raw['t' + ti] || {})).join('')}</div>`; }).join('') +
    `<div class="q"><div class="qt">สิ่งที่ทำกับนักเรียนในเดือนนี้ (กิจกรรม/วิธีช่วยเหลือ)</div><textarea oninput="tText('${s.sid}','action',this.value)" placeholder="เช่น พูดคุยรายบุคคล ติดตามสมุดแผนทุกสัปดาห์ ชวนทำเวร">${esc(d.action)}</textarea></div>
     <div class="q"><div class="qt">ข้อสังเกต/ผลที่เห็น/อุปสรรค</div><textarea oninput="tText('${s.sid}','note',this.value)">${esc(d.note)}</textarea></div>`;
}
const tRaw = (sid, K, ti) => { const v = tDraft(sid).v; v[K] = v[K] || {}; return (v[K]['t' + ti] = v[K]['t' + ti] || {}); };
function tNum(sid, K, ti, f, val) { const r = tRaw(sid, K, ti); r[f] = val === '' ? null : +val; r.at = T.month; const e = document.getElementById(`cf-${sid}-${K}-${ti}`); if (e) e.remove(); tLvPaint(sid); }
function tLv(sid, K, ti, xi) { const r = tRaw(sid, K, ti); r.l = r.l === xi ? null : xi; r.at = T.month; tPaint(sid); }
function tLvPaint(sid) {
  const s = T.link.roster.find(x => x.sid === sid), I = ISS[sIssue(s)], lv = tLevels(sid);
  I.kpis.forEach(q => toolsOf(q.code).forEach((t, ti) => { const e = document.getElementById(`tl-${sid}-${kk(q.code)}-${ti}`); if (!e) return; const l = toolPass(t, ((tDraft(sid).v[kk(q.code)] || {})['t' + ti])); e.className = pfCls(l); e.textContent = pfTxt(l, '-'); }));
  lv.forEach((l, i) => { const e = document.getElementById(`lv-${sid}-${i}`); if (e) { e.className = pfCls(l); e.textContent = pfTxt(l, 'ยังไม่กรอก'); } });
  const b = document.querySelector(`#c-${sid}`) && document.querySelector(`#c-${sid}`).parentNode.querySelector('.tbody button.pri'); if (b) b.disabled = !tComplete(sid);
}
function tSet(sid, id, v) { tDraft(sid).items[id] = v; tPaint(sid); }
function tConcern(sid, k) { tDraft(sid).concern = k; tPaint(sid); }
function tText(sid, f, v) { tDraft(sid)[f] = v; }
async function tStore(sid) {   // ใช้ทั้งโหมดบนเว็บและโหมดกระดาษ
  const L = T.link, s = L.roster.find(x => x.sid === sid), d = tDraft(sid), now = Date.now();
  let id, doc;
  if (L.type === 'mon') { id = T.month + '_' + sid; const v = JSON.parse(JSON.stringify(d.v)); Object.values(v).forEach(k => k && typeof k === 'object' && Object.values(k).forEach(r => { if (r && rubPartial(r) && r.g == null && r.l == null && r.n == null) delete r.s; })); doc = { sid, month: T.month, issue: sIssue(s), k: tLevels(sid), v, action: d.action || '', note: d.note || '', by: T.name.trim(), linkId: L.id || TOKEN, at: now }; }
  else { id = L.type + '_' + sid; doc = { round: L.type, sid, classId: s.classId || L.classId || '', items: d.items, concern: d.concern, by: T.name.trim(), linkId: L.id || TOKEN, at: now }; }
  if (!T.preview) {
    try { await D.put(P(L.type === 'mon' ? 'logs' : 'ratings') + '/' + id, doc); }
    catch (e) { toast('บันทึกไม่สำเร็จ: ' + (e.code || e.message)); return false; }
  }
  (L.type === 'mon' ? T.logs : T.ratings)[id] = Object.assign({ id }, doc);
  return true;
}
async function tSave(sid) {
  if (!T.name.trim()) { toast('กรุณาพิมพ์ชื่อผู้ประเมินก่อน'); npFocus('tname'); return; }
  const L = T.link, s = L.roster.find(x => x.sid === sid);
  if (!await tStore(sid)) return;
  toast('บันทึกแล้ว ✓');
  const f = +T.from || 0, t = +T.to || 1e9;
  const nxt = L.roster.find(x => x.no > s.no && x.no >= f && x.no <= t && !tRec(x.sid)) || L.roster.find(x => x.no >= f && x.no <= t && !tRec(x.sid));
  T.open = nxt ? nxt.sid : null; render();
  if (nxt) setTimeout(() => { const e = document.getElementById('c-' + nxt.sid); e && e.scrollIntoView({ block: 'start' }); }, 30);
}
