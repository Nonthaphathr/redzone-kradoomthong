'use strict';
/* =====================================================================
   teacher.js = โหมดผู้ใช้งาน: ครูประจำชั้น/ครูผู้รับผิดชอบเปิดลิงก์ที่แอดมินออกให้
   ไม่ต้องล็อกอิน (ใช้ Anonymous Auth) แบ่งกันประเมินได้โดยเปิดลิงก์เดียวกันพร้อมกัน
   ===================================================================== */
const T = { link: null, ratings: {}, logs: {}, obs: [], view: qs.get('view') || 'kpi', ob: null, obIss: '', draft: {}, open: null, name: LS.get('rz_tname') || '', from: '', to: '', hide: false, month: '', err: '', preview: false };

async function bootTeacher() {
  try { await loadSettings(); } catch (e) { }
  applyBrand();
  if (!D) { T.err = A.err || 'เชื่อมต่อฐานข้อมูลไม่ได้'; return; }
  try {
    T.link = await D.get(P('links') + '/' + TOKEN);
    if (!T.link) { T.err = 'ไม่พบลิงก์นี้ หรือแอดมินปิดลิงก์แล้ว'; return; }
    T.link.id = TOKEN;
    if (T.link.teacher && !T.link.grade) T.name = T.link.teacher;
    await teacherReload();
    if (T.link.type === 'mon') T.month = T.link.month || MONTHS[1];
    const sp = qs.get('s'); if (sp && (T.link.roster || []).some(x => x.sid === sp)) { T.open = sp; T.jump = sp; }
  } catch (e) { T.err = 'อ่านลิงก์ไม่สำเร็จ: ' + (e.code || e.message); }
}
async function teacherReload() {
  const lk = T.link.id || TOKEN;
  if (T.link.type === 'mon') { T.logs = Object.fromEntries((await D.list(P('logs'), ['linkId', lk])).map(r => [r.id, r])); T.obs = (await D.list(P('obs'), ['linkId', lk])).sort((a, b) => String(b.date).localeCompare(String(a.date))); }
  else T.ratings = Object.fromEntries((await D.list(P('ratings'), ['linkId', lk])).map(r => [r.id, r]));
}
function teacherPreview(link, view) { T.link = link; T.preview = true; T.ratings = {}; T.logs = {}; T.month = MONTHS[1]; T.view = view || 'kpi'; T.obs = link.type === 'mon' ? S.obs.filter(o => o.linkId === link.id) : []; }
const sIssue = s => s.issue || T.link.issue;

const tKey = (sid) => (T.link.type === 'mon' ? T.month : T.link.type) + '_' + sid;
const tRec = sid => T.link.type === 'mon' ? T.logs[tKey(sid)] : T.ratings[tKey(sid)];
const tDraft = sid => T.draft[tKey(sid)] || (T.draft[tKey(sid)] = (() => {
  const r = tRec(sid);
  if (T.link.type === 'mon') {
    const v = r && r.v ? JSON.parse(JSON.stringify(r.v)) : {};
    const s = T.link.roster.find(x => x.sid === sid);
    if (!r) carryForward(sid, sIssue(s), v);
    if (!r) { const cx = obsCtx(T.obs, sid, T.month); if (cx.dutyN) ISS[sIssue(s)].kpis.forEach(q => toolsOf(q.code).forEach((t, ti) => { if (t.type === 'ratio') (v[kk(q.code)] = v[kk(q.code)] || {})['t' + ti] = { d: cx.dutyN, k: cx.dutyDone }; })); }
    return { v, old: r && !r.v ? r.k : null, action: r ? r.action : '', note: r ? r.note : '' };
  }
  return { items: r ? Object.assign({}, r.items) : {}, concern: r ? r.concern : '' };
})());
const tLevels = sid => { const s = T.link.roster.find(x => x.sid === sid); return kpiPasses(sIssue(s), tDraft(sid).v, obsCtx(T.obs, sid, T.month)); };
// ยกยอดผลจากเดือนก่อน: เครื่องมือที่วัดครั้งเดียว/วัดไม่ทุกเดือน ไม่ต้องกรอกซ้ำ (ยกเว้นเวรที่นับใหม่ทุกเดือน) · r.at = เดือนที่วัดจริง
function carryForward(sid, issue, v) {
  const prev = Object.values(T.logs).filter(l => l.sid === sid && l.v && (T.month === 'final' ? l.month !== 'final' : l.month < T.month)).sort((a, b) => a.month.localeCompare(b.month));
  ISS[issue].kpis.forEach(q => { const K = kk(q.code); toolsOf(q.code).forEach((t, ti) => { if (t.type === 'ratio') return;
    for (let i = prev.length - 1; i >= 0; i--) { const r = ((prev[i].v || {})[K] || {})['t' + ti]; if (r && toolPass(t, r, { volH: 0 }) != null) { (v[K] = v[K] || {})['t' + ti] = Object.assign({}, r, { at: r.at || prev[i].month }); break; } } }); });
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
  if (mon && T.view === 'print') return head + printSheet(L);
  const vtabs = mon ? `<div class="sub noprint">${[['kpi', '📊 บันทึก KPI รายเดือน'], ['obs', '👀 บันทึกสังเกตกิจกรรม'], ['print', '🖨️ แบบสังเกตกระดาษ']].map(([k, l]) => `<button class="${T.view === k ? 'act' : ''}" onclick="T.view='${k}';T.ob=null;render()">${l}</button>`).join('')}</div>` : '';
  if (mon && T.view === 'obs') return head + previewBar() + `<main>${vtabs}${obsHTML(L)}</main>`;
  return head + (T.preview ? previewBar() : '') + `<main>${vtabs}
  <div class="card"><h3>${esc(title)}</h3>
   <div class="small mute">${esc(L.label || '')}${L.from || L.to ? ' · เลขที่ ' + (L.from || 1) + '–' + (L.to || 'สุดท้าย') : ''} · นักเรียน ${roster.length} คน</div>
   <div class="row" style="margin-top:8px"><div class="grow"><label>ชื่อผู้ประเมิน (ครู)</label><input id="tname" list="tnames" value="${esc(T.name)}" placeholder="พิมพ์หรือเลือกชื่อครู" oninput="T.name=this.value;LS.set('rz_tname',this.value)"><datalist id="tnames">${String(L.teacher || '').split(',').map(x => x.trim()).filter(Boolean).map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
   ${mon ? `<div><label>เดือนที่บันทึก</label><select onchange="T.month=this.value;T.open=null;render()">${MONTHS.map(m => `<option value="${m}" ${T.month === m ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select></div>` : ''}</div>
   <div style="margin-top:10px"><div class="pbar"><i style="width:${pct(done, roster.length)}%"></i></div><div class="small mute">บันทึกแล้ว ${done}/${roster.length} คน</div></div>
   ${mon ? '' : `<div class="hint">ให้คะแนนตามพฤติกรรมที่เห็นในช่วง 4-6 สัปดาห์ที่ผ่านมา<br><b>0</b> แทบไม่เคย · <b>1</b> นาน ๆ ครั้ง (ต้องเตือนเกือบทุกครั้ง) · <b>2</b> บ่อยครั้ง (เตือนบ้าง) · <b>3</b> เป็นประจำ (ทำเองสม่ำเสมอ)</div>`}
   <div class="row small"><span>แบ่งกันประเมิน: เลขที่</span><input style="width:70px" type="number" min="1" value="${esc(T.from)}" placeholder="จาก" onchange="T.from=this.value;render()"><span>ถึง</span><input style="width:70px" type="number" min="1" value="${esc(T.to)}" placeholder="ถึง" onchange="T.to=this.value;render()"><label class="row"><input type="checkbox" ${T.hide ? 'checked' : ''} onchange="T.hide=this.checked;render()"> ซ่อนคนที่บันทึกแล้ว</label><button class="sm" onclick="teacherRefresh()">🔄 รีเฟรช</button></div>
  </div>
  ${list.map(s => tCard(s, mon)).join('') || '<div class="card mute">ไม่มีรายชื่อในช่วงนี้</div>'}
  <div class="small mute" style="text-align:center;margin-top:20px">ออกแบบและพัฒนาระบบโดย ครูนนทพัทธ์ หิรัญเรือง</div></main>`;
}
const previewBar = () => T.preview ? '<div class="demobar noprint">โหมดพรีวิวของครู (ไม่บันทึกข้อมูลจริง) <button class="sm" onclick="T.preview=false;T.link=null;render()">กลับ</button></div>' : '';
async function teacherRefresh() { if (!T.preview) { await teacherReload(); } render(); toast('รีเฟรชแล้ว'); }

function tCard(s, mon) {
  const rec = tRec(s.sid), open = T.open === s.sid, d = open ? tDraft(s.sid) : null;
  const by = rec ? esc(rec.by || '') : '';
  return `<details class="tcard ${rec ? 'done' : ''}" ${open ? 'open' : ''}>
   <summary onclick="event.preventDefault();T.open=${open ? 'null' : `'${s.sid}'`};render();${open ? '' : `setTimeout(()=>document.getElementById('c-${s.sid}')&&document.getElementById('c-${s.sid}').scrollIntoView({block:'start'}),30)`}" id="c-${s.sid}">
    <span class="no">${s.no}</span><span class="grow"><b>${esc(s.name)}</b>${mon ? `<div class="small mute">${esc(s.cls || '')}${s.cno ? ' เลขที่ ' + s.cno : ''} · <span style="color:${ISS[sIssue(s)].color}">${esc(ISS[sIssue(s)].name)}</span></div>` : ''}</span>
    ${rec ? `<span class="chip g">✓ ${by || 'บันทึกแล้ว'}</span>` : '<span class="chip n">ยังไม่บันทึก</span>'}</summary>
   ${open ? `<div class="tbody">${mon ? monBody(s, d) : rateBody(s, d)}
     <div class="row" style="margin-top:14px"><button class="pri" onclick="tSave('${s.sid}')" ${tComplete(s.sid) ? '' : 'disabled'}>บันทึกและไปคนถัดไป</button>${tComplete(s.sid) ? '' : `<span class="small mute">${mon ? 'กรอกผลอย่างน้อย 1 KPI' : 'ตอบให้ครบ 9 ข้อและเลือกประเด็นที่ห่วง'}</span>`}</div></div>` : ''}
  </details>`;
}
function rateBody(s, d) {
  return ISSUES.map(I => `<div class="ihd" style="--ic:${I.color}">ประเด็น ${esc(I.name)}</div>` + I.items.map((it, i) => `<div class="q"><div class="qt">${i + 1}. ${esc(it.t)}</div><div class="qk">เชื่อมกับ KPI ${esc(it.kpi)} · ตรวจเทียบ: ${esc(it.ev)}</div>
    <div class="opts">${FREQ.map(([v, l]) => `<button class="${d.items[it.id] === +v ? 'on' : ''}" onclick="tSet('${s.sid}','${it.id}',${v})">${v}<small>${l}</small></button>`).join('')}</div></div>`).join('')).join('') +
    `<div class="ihd" style="--ic:#7c3aed">ประเด็นที่ครูห่วงที่สุดสำหรับนักเรียนคนนี้</div><div class="chips" style="margin-top:8px">${ISSUES.map(I => `<button class="${d.concern === I.k ? 'on' : ''}" onclick="tConcern('${s.sid}','${I.k}')">${I.name}</button>`).join('')}<button class="${d.concern === 'none' ? 'on' : ''}" onclick="tConcern('${s.sid}','none')">ไม่มี</button></div>`;
}
const pfCls = p => 'lvb ' + (p == null ? '' : p ? 'l3' : 'l0');
const pfTxt = (p, none) => p == null ? none : p ? '✓ ผ่าน' : '✗ ไม่ผ่าน';
function toolInput(sid, q, t, ti, r, cx) {
  const K = kk(q.code), id = `'${sid}','${K}',${ti}`, l = toolPass(t, r, cx);
  const num = (f, ph, w) => `<input type="number" min="0" step="any" inputmode="decimal" style="max-width:${w || 110}px" placeholder="${ph}" value="${r[f] == null ? '' : esc(r[f])}" oninput="tNum(${id},'${f}',this.value)">`;
  let body = '';
  if (t.type === 'level') body = `<div class="chips">${lvLabels(t).map((x, xi) => `<button class="${+r.l === xi && nOK(r.l) ? 'on' : ''}" onclick="tLv(${id},${xi})">${esc(x.t)}</button>`).join('')}</div>`;
  if (t.type === 'score') body = `<div class="row" style="flex-wrap:nowrap">ได้ ${num('g', 'คะแนน')} จากคะแนนเต็ม ${num('m', t.max || 'เต็ม')}</div>`;
  if (t.type === 'count0') body = `<div class="row" style="flex-wrap:nowrap">จำนวน ${num('n', '0')} วิชา/รายการ</div>`;
  if (t.type === 'hours') body = `<div class="row" style="flex-wrap:nowrap">ชั่วโมงจากเอกสารนอกระบบ ${num('x', '0')} ชม. <span class="small mute">+ จากแบบสังเกตในระบบ <b>${cx.volH}</b> ชม.</span></div>`;
  if (t.type === 'ratio') body = `<div class="row" style="flex-wrap:nowrap">ทำ ${num('k', 'ครั้ง', 90)} จากที่กำหนด ${num('d', 'ครั้ง', 90)} ครั้ง${cx.dutyN ? ` <span class="small mute">(แบบสังเกตเวรเดือนนี้: ${cx.dutyDone}/${cx.dutyN})</span>` : ''}</div>`;
  return `<div class="kf tool"><div class="row" style="align-items:flex-start"><div class="grow"><b class="small">📄 ${esc(t.name)}</b>${t.main === false ? ' <span class="chip n">ตัวเสริม</span>' : ''}${t.once ? ` <span class="chip b">จัดครั้งเดียว${t.month ? ' · ' + monthLabel(t.month) : ''}</span>` : ''}${r.at && r.at !== T.month ? ` <span class="chip y" id="cf-${sid}-${K}-${ti}">ยกมาจาก ${monthLabel(r.at)}</span>` : ''}${t.once && t.month === T.month && l == null ? '<div class="small" style="color:#b45309">⚠ เดือนนี้เป็นเดือนที่จัดกิจกรรมนี้ กรอกผลจากใบคะแนน</div>' : ''}${t.owner ? `<div class="small mute">ผู้ใช้เครื่องมือ: ${esc(t.owner)}${t.when ? ' · ' + esc(t.when) : ''}</div>` : ''}</div><span id="tl-${sid}-${K}-${ti}" class="${pfCls(l)}">${pfTxt(l, '-')}</span></div>${body}<div class="small mute">เกณฑ์: ${esc(toolRule(t))}</div></div>`;
}
function monBody(s, d) {
  const I = ISS[sIssue(s)], cx = obsCtx(T.obs, s.sid, T.month), lv = tLevels(s.sid);
  return `<div class="ihd" style="--ic:${I.color}">หลักฐาน KPI ประเด็น ${esc(I.name)} · ${monthLabel(T.month)}</div>` +
    (d.old ? `<div class="hint warn small">มีบันทึกแบบเดิม (ระดับ ${d.old.join(', ')}) กรอกใหม่เพื่อแทนที่</div>` : '') +
    `<div class="hint small">กรอกตัวเลขจากใบคะแนน/แบบบันทึกของครูผู้จัดกิจกรรม เครื่องมือไหนเดือนนี้ยังไม่ได้ใช้ ปล่อยว่างได้ ผลที่เคยกรอกเดือนก่อนจะยกมาให้อัตโนมัติ (มีป้าย “ยกมาจาก…”) แก้ทับได้ถ้ามีการวัดใหม่</div>` +
    I.kpis.map((q, i) => { const raw = d.v[kk(q.code)] || {}; return `<div class="q kq"><div class="row"><div class="qt grow">KPI ${q.code} ${esc(q.t)}</div><span id="lv-${s.sid}-${i}" class="${pfCls(lv[i])}">${pfTxt(lv[i], 'ยังไม่กรอก')}</span></div>
      ${toolsOf(q.code).map((t, ti) => toolInput(s.sid, q, t, ti, raw['t' + ti] || {}, cx)).join('')}</div>`; }).join('') +
    `<div class="q"><div class="qt">สิ่งที่ทำกับนักเรียนในเดือนนี้ (กิจกรรม/วิธีช่วยเหลือ)</div><textarea oninput="tText('${s.sid}','action',this.value)" placeholder="เช่น พูดคุยรายบุคคล ติดตามสมุดแผนทุกสัปดาห์ ชวนทำเวร">${esc(d.action)}</textarea></div>
     <div class="q"><div class="qt">ข้อสังเกต/ผลที่เห็น/อุปสรรค</div><textarea oninput="tText('${s.sid}','note',this.value)">${esc(d.note)}</textarea></div>`;
}
const tRaw = (sid, K, ti) => { const v = tDraft(sid).v; v[K] = v[K] || {}; return (v[K]['t' + ti] = v[K]['t' + ti] || {}); };
function tNum(sid, K, ti, f, val) { const r = tRaw(sid, K, ti); r[f] = val === '' ? null : +val; r.at = T.month; const e = document.getElementById(`cf-${sid}-${K}-${ti}`); if (e) e.remove(); tLvPaint(sid); }
function tLv(sid, K, ti, xi) { const r = tRaw(sid, K, ti); r.l = r.l === xi ? null : xi; r.at = T.month; render(); }
function tLvPaint(sid) {
  const s = T.link.roster.find(x => x.sid === sid), I = ISS[sIssue(s)], lv = tLevels(sid);
  const cx = obsCtx(T.obs, sid, T.month);
  I.kpis.forEach(q => toolsOf(q.code).forEach((t, ti) => { const e = document.getElementById(`tl-${sid}-${kk(q.code)}-${ti}`); if (!e) return; const l = toolPass(t, ((tDraft(sid).v[kk(q.code)] || {})['t' + ti]), cx); e.className = pfCls(l); e.textContent = pfTxt(l, '-'); }));
  lv.forEach((l, i) => { const e = document.getElementById(`lv-${sid}-${i}`); if (e) { e.className = pfCls(l); e.textContent = pfTxt(l, 'ยังไม่กรอก'); } });
  const b = document.querySelector(`#c-${sid}`) && document.querySelector(`#c-${sid}`).parentNode.querySelector('.tbody button.pri'); if (b) b.disabled = !tComplete(sid);
}
function tSet(sid, id, v) { tDraft(sid).items[id] = v; render(); }
function tConcern(sid, k) { tDraft(sid).concern = k; render(); }
function tText(sid, f, v) { tDraft(sid)[f] = v; }
async function tSave(sid) {
  if (!T.name.trim()) { toast('กรุณาพิมพ์ชื่อผู้ประเมินก่อน'); $('#tname') && $('#tname').focus(); return; }
  const L = T.link, s = L.roster.find(x => x.sid === sid), d = tDraft(sid), now = Date.now();
  let id, doc;
  if (L.type === 'mon') { id = T.month + '_' + sid; const v = JSON.parse(JSON.stringify(d.v)); v.volH = obsCtx(T.obs, sid, T.month).volH; doc = { sid, month: T.month, issue: sIssue(s), k: tLevels(sid), v, action: d.action || '', note: d.note || '', by: T.name.trim(), linkId: L.id || TOKEN, at: now }; }
  else { id = L.type + '_' + sid; doc = { round: L.type, sid, classId: s.classId || L.classId || '', items: d.items, concern: d.concern, by: T.name.trim(), linkId: L.id || TOKEN, at: now }; }
  if (!T.preview) {
    try { await D.put(P(L.type === 'mon' ? 'logs' : 'ratings') + '/' + id, doc); }
    catch (e) { toast('บันทึกไม่สำเร็จ: ' + (e.code || e.message)); return; }
  }
  (L.type === 'mon' ? T.logs : T.ratings)[id] = Object.assign({ id }, doc);
  toast('บันทึกแล้ว ✓');
  const f = +T.from || 0, t = +T.to || 1e9;
  const nxt = L.roster.find(x => x.no > s.no && x.no >= f && x.no <= t && !tRec(x.sid)) || L.roster.find(x => x.no >= f && x.no <= t && !tRec(x.sid));
  T.open = nxt ? nxt.sid : null; render();
  if (nxt) setTimeout(() => { const e = document.getElementById('c-' + nxt.sid); e && e.scrollIntoView({ block: 'start' }); }, 30);
}

/* ---------- แบบสังเกตการร่วมกิจกรรม (ครูประจำชั้นถือไปสังเกตขณะจัดกิจกรรม) ---------- */
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const thDate = d => { if (!d) return ''; const [y, m, dd] = String(d).split('-'); return +dd + ' ' + TH_M[+m - 1] + ' ' + (+y + 543); };
function obsNew() { T.ob = { id: '', date: today(), title: '', kind: 'act', hours: 1, marks: {}, note: '' }; T.obIss = ''; render(); }
function obsEdit(id) { const o = T.obs.find(x => x.id === id); if (!o) return; T.ob = JSON.parse(JSON.stringify(o)); T.obIss = ''; render(); }
function obsHTML(L) {
  const roster = L.roster || [];
  if (!T.ob) return `<div class="card"><div class="row"><h3 class="grow" style="margin:0">บันทึกสังเกตกิจกรรม (${T.obs.length} ครั้ง)</h3><button class="pri" onclick="obsNew()">+ บันทึกกิจกรรมใหม่</button></div>
    <p class="small mute">ใช้ทุกครั้งที่นักเรียนกลุ่มนี้มีกิจกรรม เช่น กิจกรรมพัฒนาตามแผน DE จิตอาสา หรือเวร ระบบนับชั่วโมงจิตอาสาและการทำเวรไปเติมในแบบบันทึก KPI ให้เอง</p></div>
    ${T.obs.map(o => { const ms = Object.values(o.marks || {}), inn = ms.filter(m => m.a).length; return `<div class="card linkrow"><div class="grow"><b>${esc(o.title || '(ไม่มีชื่อกิจกรรม)')}</b><div class="small mute">${thDate(o.date)} · ${esc(OBS_KIND[o.kind] || '')}${o.kind !== 'duty' ? ' · ' + (o.hours || 0) + ' ชม.' : ''} · ${esc(o.by || '')}</div></div><span class="chip g">มา ${inn}/${ms.length}</span><button class="sm" onclick="obsEdit('${o.id}')">แก้ไข</button></div>`; }).join('') || '<div class="card mute">ยังไม่มีบันทึก</div>'}`;
  const o = T.ob, shown = roster.filter(s => !T.obIss || sIssue(s) === T.obIss);
  const att = (s) => { const m = o.marks[s.sid]; return `<div class="att">${[['', '–', 'ไม่เกี่ยว'], ['1', '✓', 'มา/ทำ'], ['0', '✗', 'ไม่มา']].map(([v, ic, l]) => `<button class="${(m ? String(m.a) : '') === v ? 'on a' + (v || 'n') : ''}" title="${l}" onclick="obMark('${s.sid}','${v}')">${ic}</button>`).join('')}</div>`; };
  return `<div class="card"><h3>${o.id ? 'แก้ไข' : 'บันทึก'}กิจกรรม</h3><div class="grid g4">
    <div><label>วันที่</label><input type="date" value="${esc(o.date)}" onchange="T.ob.date=this.value"></div>
    <div><label>ชื่อกิจกรรม</label><input value="${esc(o.title)}" placeholder="เช่น ค่ายวางแผนการเรียน" oninput="T.ob.title=this.value"></div>
    <div><label>ประเภท</label><select onchange="T.ob.kind=this.value;render()">${Object.entries(OBS_KIND).map(([k, l]) => `<option value="${k}" ${o.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${o.kind === 'duty' ? '<div class="small mute" style="align-self:end">เวร: บันทึกว่าทำ/ไม่ทำ ระบบนับเป็นครั้ง</div>' : `<div><label>จำนวนชั่วโมง${o.kind === 'vol' ? ' (นับเป็นชั่วโมงจิตอาสา)' : ''}</label><input type="number" min="0" step="0.5" value="${esc(o.hours)}" oninput="T.ob.hours=+this.value"></div>`}</div>
    <div style="margin-top:8px;max-width:420px"><label>ผู้สังเกต (ครูประจำชั้น)</label><input list="tnames2" value="${esc(T.name)}" placeholder="พิมพ์หรือเลือกชื่อครู" oninput="T.name=this.value;LS.set('rz_tname',this.value)"><datalist id="tnames2">${String(L.teacher || '').split(',').map(x => x.trim()).filter(Boolean).map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
    <div class="row" style="margin-top:10px"><span class="small">แสดง:</span><div class="chips">${[['', 'ทุกประเด็น'], ...ISSUES.map(I => [I.k, I.name])].map(([k, l]) => `<button class="${T.obIss === k ? 'on' : ''}" onclick="T.obIss='${k}';render()">${l}</button>`).join('')}</div>
     <button class="sm" onclick="obAll(1)">✓ ทุกคนที่แสดงมาร่วม</button><button class="sm ghost" onclick="obAll('')">ล้าง</button></div>
    <div class="hint small">ติ๊ก ✓ เมื่อนักเรียนมาร่วม/ทำเวร แล้วเลือกพฤติกรรมที่เห็นจริง · ปล่อย – ไว้ถ้านักเรียนคนนั้นไม่ได้อยู่ในกิจกรรมนี้</div>
    <div class="tw"><table class="obt"><tr><th>นักเรียน</th><th class="c">มา</th><th>พฤติกรรมที่สังเกตเห็น</th></tr>
    ${shown.map(s => { const m = o.marks[s.sid]; return `<tr><td><b>${esc(s.name)}</b><div class="small mute">${esc(s.cls || '')}${s.cno ? ' เลขที่ ' + s.cno : ''} · ${esc(ISS[sIssue(s)].name)}</div></td><td class="c">${att(s)}</td>
      <td>${m && m.a ? `<div class="chips">${BEH.map(([k, l]) => `<button class="${(m.b || []).includes(k) ? 'on' : ''}" onclick="obBeh('${s.sid}','${k}')">${l}</button>`).join('')}</div>` : '<span class="small mute">-</span>'}</td></tr>`; }).join('')}</table></div>
    <label style="margin-top:8px">บันทึกเพิ่มเติม</label><textarea oninput="T.ob.note=this.value">${esc(o.note || '')}</textarea>
    <div class="row" style="margin-top:12px"><button class="pri" onclick="obSave()">บันทึก</button><button class="ghost" onclick="T.ob=null;render()">ยกเลิก</button>${o.id ? `<button class="dng sm" onclick="obDel()">ลบบันทึกนี้</button>` : ''}<span class="small mute grow" style="text-align:right">มา ${Object.values(o.marks).filter(m => m.a).length} · ไม่มา ${Object.values(o.marks).filter(m => !m.a).length}</span></div></div>`;
}
function obMark(sid, v) { const M = T.ob.marks; if (v === '') delete M[sid]; else M[sid] = { a: +v, b: +v ? ((M[sid] || {}).b || []) : [] }; render(); }
function obAll(v) { (T.link.roster || []).filter(s => !T.obIss || sIssue(s) === T.obIss).forEach(s => { if (v === '') delete T.ob.marks[s.sid]; else T.ob.marks[s.sid] = { a: 1, b: (T.ob.marks[s.sid] || {}).b || [] }; }); render(); }
function obBeh(sid, k) { const m = T.ob.marks[sid]; m.b = (m.b || []).includes(k) ? m.b.filter(x => x !== k) : [...(m.b || []), k]; render(); }
async function obSave() {
  if (!T.name.trim()) { toast('กรุณาพิมพ์ชื่อผู้สังเกตก่อน'); return; }
  const o = T.ob; if (!o.date || !o.title.trim()) { toast('ใส่วันที่และชื่อกิจกรรม'); return; }
  if (!Object.keys(o.marks).length) { toast('ยังไม่ได้ติ๊กนักเรียนเลย'); return; }
  const id = o.id || uid(16), doc = { date: o.date, title: o.title.trim(), kind: o.kind, hours: o.kind === 'duty' ? 0 : (+o.hours || 0), grade: T.link.grade || '', marks: o.marks, note: o.note || '', by: T.name.trim(), linkId: T.link.id || TOKEN, at: Date.now() };
  if (!T.preview) { try { await D.put(P('obs') + '/' + id, doc); } catch (e) { toast('บันทึกไม่สำเร็จ: ' + (e.code || e.message)); return; } }
  T.obs = [Object.assign({ id }, doc), ...T.obs.filter(x => x.id !== id)].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  T.draft = {}; T.ob = null; render(); toast('บันทึกกิจกรรมแล้ว ✓');
}
async function obDel() {
  if (!confirmDel()) return; const id = T.ob.id;
  if (!T.preview) { try { await D.del(P('obs') + '/' + id); } catch (e) { toast('ลบไม่สำเร็จ: ' + (e.code || e.message)); return; } }
  T.obs = T.obs.filter(x => x.id !== id); T.draft = {}; T.ob = null; render(); toast('ลบแล้ว');
}
let _delArm = 0; function confirmDel() { if (Date.now() - _delArm < 4000) return true; _delArm = Date.now(); toast('กด “ลบบันทึกนี้” อีกครั้งเพื่อยืนยัน'); return false; }

/* ---------- แบบสังเกต/แบบบันทึก KPI ฉบับกระดาษ A4 ---------- */
function printSheet(L) {
  const roster = (L.roster || []).slice().sort((a, b) => IK.indexOf(sIssue(a)) - IK.indexOf(sIssue(b)) || (a.no - b.no)), c = S.cfg;
  const hd = t => `<div class="ph"><img src="${esc(logoSrc())}" alt=""><div><b>${t}</b><div>${esc(c.schoolName)} · ปีงบประมาณ ${S.fy}${L.grade ? ' · ระดับชั้น ' + esc(L.grade) : ''}</div></div></div>`;
  const box = '<span class="bx"></span>';
  const p1 = `<section class="pg">${hd('แบบสังเกตการร่วมกิจกรรมของนักเรียนกลุ่มเป้าหมาย (Red Zone)')}
    <div class="pl">ชื่อกิจกรรม ........................................................................ วันที่ ............................ เวลา ................ จำนวน ........ ชั่วโมง</div>
    <div class="pl">ประเภท ${Object.values(OBS_KIND).map(l => box + ' ' + l).join('&nbsp;&nbsp; ')}</div>
    <table class="pt"><tr><th style="width:4%">ที่</th><th>ชื่อ-สกุล</th><th style="width:12%">ห้อง (เลขที่)</th><th style="width:11%">ประเด็น</th><th style="width:6%">มา<br>/ทำ</th>${BEH.map(([, l]) => `<th style="width:8%">${l}</th>`).join('')}<th style="width:14%">หมายเหตุ</th></tr>
    ${roster.map((s, i) => `<tr><td class="c">${i + 1}</td><td>${esc(s.name)}</td><td class="c" style="white-space:nowrap">${esc(s.cls || '')}${s.cno ? ' (' + s.cno + ')' : ''}</td><td>${esc(ISS[sIssue(s)].name)}</td><td class="c">${box}</td>${BEH.map(() => `<td class="c">${box}</td>`).join('')}<td></td></tr>`).join('')}${[1, 2, 3].map(i => `<tr><td class="c">${roster.length + i}</td><td></td><td></td><td></td><td class="c">${box}</td>${BEH.map(() => `<td class="c">${box}</td>`).join('')}<td></td></tr>`).join('')}</table>
    <div class="pn">วิธีบันทึก: ติ๊ก “มา/ทำ” เมื่อนักเรียนเข้าร่วมหรือทำเวรจริง แล้วติ๊กพฤติกรรมที่เห็นระหว่างกิจกรรม · ชั่วโมงจิตอาสานับจากกิจกรรมประเภทจิตอาสาเท่านั้น · นำผลไปกรอกในระบบที่แท็บ “บันทึกสังเกตกิจกรรม”</div>
    <div class="psg">ลงชื่อ ...................................................... ผู้สังเกต (ครูประจำชั้น)<br>(......................................................)</div></section>`;
  const blk = s => { const I = ISS[sIssue(s)]; return `<div class="pk"><div class="pkh" style="border-color:${I.color}"><b>${esc(s.name)}</b> · ${esc(s.cls || '')}${s.cno ? ' เลขที่ ' + s.cno : ''} · ประเด็น <b>${esc(I.name)}</b></div>
    ${I.kpis.map(q => `<div class="pq"><b>KPI ${q.code}</b> ${esc(q.t)}${toolsOf(q.code).filter(t => !t.once || !t.month || t.month === T.month).map(t => `<div>• ${esc(t.name)}${t.once ? ' (จัดครั้งเดียว)' : ''}: ${t.type === 'level' ? lvLabels(t).map(x => box + ' ' + esc(x.t)).join('&nbsp; ') : t.type === 'score' ? 'ได้ ........ จากคะแนนเต็ม ........' : t.type === 'count0' ? 'จำนวน ........ วิชา/รายการ' : t.type === 'hours' ? 'ชั่วโมงจากเอกสารนอกระบบ ........ ชม. (+ จากแบบสังเกต)' : 'ทำ ........ จากที่กำหนด ........ ครั้ง'}</div><div class="mute">เกณฑ์: ${esc(toolRule(t))}</div>`).join('')}<div>→ ผล KPI ${box} ผ่าน &nbsp; ${box} ไม่ผ่าน</div></div>`).join('')}
    <div class="pq">สิ่งที่ทำ/ข้อสังเกต ..................................................................................................................................................</div></div>`; };
  const p2 = `<section class="pg">${hd('แบบบันทึกหลักฐาน KPI รายบุคคล ประจำเดือน ' + monthLabel(T.month))}
    <div class="pn">คัดลอกคะแนน/ตัวเลขจากใบคะแนนหรือแบบบันทึกของครูผู้จัดกิจกรรม (เครื่องมือตามไฟล์ DE) แล้วกรอกลงระบบ ระบบตัดสินผ่าน/ไม่ผ่านให้เอง</div>${roster.map(blk).join('')}
    <div class="psg">ลงชื่อ ...................................................... ผู้บันทึก (ครูประจำชั้น)<br>(......................................................)</div></section>`;
  return `<main class="printwrap"><div class="sub noprint">${[['kpi', '📊 บันทึก KPI รายเดือน'], ['obs', '👀 บันทึกสังเกตกิจกรรม'], ['print', '🖨️ แบบสังเกตกระดาษ']].map(([k, l]) => `<button class="${T.view === k ? 'act' : ''}" onclick="T.view='${k}';render()">${l}</button>`).join('')}</div>
   <div class="card noprint row" style="flex-wrap:wrap"><span class="grow small">แบบฟอร์มกระดาษ A4 สำหรับ${L.grade ? 'ระดับชั้น ' + esc(L.grade) : 'กลุ่มนี้'} ${roster.length} คน · หน้าแรกใช้ถือไปสังเกตกิจกรรม หน้าถัดไปใช้บันทึก KPI รายเดือน</span>
   <select style="width:auto" onchange="T.month=this.value;render()">${MONTHS.map(m => `<option value="${m}" ${T.month === m ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select><button class="pri" onclick="window.print()">🖨️ พิมพ์</button></div>
   <div class="paper">${p1}${p2}</div></main>`;
}
