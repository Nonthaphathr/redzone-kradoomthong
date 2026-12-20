'use strict';
/* =====================================================================
   teacher.js = โหมดผู้ใช้งาน: ครูประจำชั้น/ครูผู้รับผิดชอบเปิดลิงก์ที่แอดมินออกให้
   ไม่ต้องล็อกอิน (ใช้ Anonymous Auth) แบ่งกันประเมินได้โดยเปิดลิงก์เดียวกันพร้อมกัน
   ===================================================================== */
const T = { link: null, ratings: {}, logs: {}, draft: {}, open: null, name: LS.get('rz_tname') || '', from: '', to: '', hide: false, month: '', err: '', preview: false };

async function bootTeacher() {
  try { await loadSettings(); } catch (e) { }
  applyBrand();
  if (!D) { T.err = A.err || 'เชื่อมต่อฐานข้อมูลไม่ได้'; return; }
  try {
    T.link = await D.get(P('links') + '/' + TOKEN);
    if (!T.link) { T.err = 'ไม่พบลิงก์นี้ หรือแอดมินปิดลิงก์แล้ว'; return; }
    T.link.id = TOKEN;
    if (T.link.teacher) T.name = T.link.teacher;
    await teacherReload();
    if (T.link.type === 'mon') T.month = T.link.month || MONTHS[1];
  } catch (e) { T.err = 'อ่านลิงก์ไม่สำเร็จ: ' + (e.code || e.message); }
}
async function teacherReload() {
  const lk = T.link.id || TOKEN;
  if (T.link.type === 'mon') T.logs = Object.fromEntries((await D.list(P('logs'), ['linkId', lk])).map(r => [r.id, r]));
  else T.ratings = Object.fromEntries((await D.list(P('ratings'), ['linkId', lk])).map(r => [r.id, r]));
}
function teacherPreview(link) { T.link = link; T.preview = true; T.ratings = {}; T.logs = {}; T.month = MONTHS[1]; }

const tKey = (sid) => (T.link.type === 'mon' ? T.month : T.link.type) + '_' + sid;
const tRec = sid => T.link.type === 'mon' ? T.logs[tKey(sid)] : T.ratings[tKey(sid)];
const tDraft = sid => T.draft[tKey(sid)] || (T.draft[tKey(sid)] = (() => {
  const r = tRec(sid);
  if (T.link.type === 'mon') return { k: r ? r.k.slice() : ISS[T.link.issue].kpis.map(() => null), action: r ? r.action : '', note: r ? r.note : '' };
  return { items: r ? Object.assign({}, r.items) : {}, concern: r ? r.concern : '' };
})());
const tComplete = sid => { const d = tDraft(sid); return T.link.type === 'mon' ? d.k.every(x => x != null) : (IK.every(k => ISS[k].items.every(it => d.items[it.id] != null)) && !!d.concern); };

function teacherHTML() {
  const c = S.cfg, L = T.link;
  const head = `<header class="top"><img src="${esc(logoSrc())}" alt=""><div class="tt"><h1>${esc(c.appTitle)}</h1><small>${esc(c.schoolName)} · ปีงบประมาณ ${S.fy}</small></div></header>`;
  if (T.err || !L) return head + `<main><div class="card hint bad">${esc(T.err || 'กำลังโหลด…')}${A.err ? '<br>' + esc(A.err) : ''}</div></main>`;
  const mon = L.type === 'mon';
  let roster = L.roster || [];
  const f = +T.from || 0, t = +T.to || 1e9;
  const done = roster.filter(s => tRec(s.sid)).length;
  let list = roster.filter(s => s.no >= f && s.no <= t && (!T.hide || !tRec(s.sid)));
  const title = `${ROUND_NAME[L.type]}${L.className ? ' · ' + L.className : ''}${L.issue ? ' · ' + ISS[L.issue].name : ''}`;
  return head + (T.preview ? '<div class="demobar">โหมดพรีวิวของครู (ไม่บันทึกข้อมูลจริง) <button class="sm" onclick="T.preview=false;T.link=null;render()">กลับ</button></div>' : '') + `<main>
  <div class="card"><h3>${esc(title)}</h3>
   <div class="small mute">${esc(L.label || '')}${L.from || L.to ? ' · เลขที่ ' + (L.from || 1) + '–' + (L.to || 'สุดท้าย') : ''} · นักเรียน ${roster.length} คน</div>
   <div class="row" style="margin-top:8px"><div class="grow"><label>ชื่อผู้ประเมิน (ครู)</label><input id="tname" value="${esc(T.name)}" placeholder="พิมพ์ชื่อครู" oninput="T.name=this.value;LS.set('rz_tname',this.value)"></div>
   ${mon ? `<div><label>เดือนที่บันทึก</label><select onchange="T.month=this.value;T.open=null;render()">${MONTHS.map(m => `<option value="${m}" ${T.month === m ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select></div>` : ''}</div>
   <div style="margin-top:10px"><div class="pbar"><i style="width:${pct(done, roster.length)}%"></i></div><div class="small mute">บันทึกแล้ว ${done}/${roster.length} คน</div></div>
   ${mon ? '' : `<div class="hint">ให้คะแนนตามพฤติกรรมที่เห็นในช่วง 4-6 สัปดาห์ที่ผ่านมา<br><b>0</b> แทบไม่เคย · <b>1</b> นาน ๆ ครั้ง (ต้องเตือนเกือบทุกครั้ง) · <b>2</b> บ่อยครั้ง (เตือนบ้าง) · <b>3</b> เป็นประจำ (ทำเองสม่ำเสมอ)</div>`}
   <div class="row small"><span>แบ่งกันประเมิน: เลขที่</span><input style="width:70px" type="number" min="1" value="${esc(T.from)}" placeholder="จาก" onchange="T.from=this.value;render()"><span>ถึง</span><input style="width:70px" type="number" min="1" value="${esc(T.to)}" placeholder="ถึง" onchange="T.to=this.value;render()"><label class="row"><input type="checkbox" ${T.hide ? 'checked' : ''} onchange="T.hide=this.checked;render()"> ซ่อนคนที่บันทึกแล้ว</label><button class="sm" onclick="teacherRefresh()">🔄 รีเฟรช</button></div>
  </div>
  ${list.map(s => tCard(s, mon)).join('') || '<div class="card mute">ไม่มีรายชื่อในช่วงนี้</div>'}
  <div class="small mute" style="text-align:center;margin-top:20px">ออกแบบและพัฒนาระบบโดย ครูนนทพัทธ์ หิรัญเรือง</div></main>`;
}
async function teacherRefresh() { if (!T.preview) { await teacherReload(); } render(); toast('รีเฟรชแล้ว'); }

function tCard(s, mon) {
  const rec = tRec(s.sid), open = T.open === s.sid, d = open ? tDraft(s.sid) : null;
  const by = rec ? esc(rec.by || '') : '';
  return `<details class="tcard ${rec ? 'done' : ''}" ${open ? 'open' : ''}>
   <summary onclick="event.preventDefault();T.open=${open ? 'null' : `'${s.sid}'`};render();${open ? '' : `setTimeout(()=>document.getElementById('c-${s.sid}')&&document.getElementById('c-${s.sid}').scrollIntoView({block:'start'}),30)`}" id="c-${s.sid}">
    <span class="no">${s.no}</span><span class="grow"><b>${esc(s.name)}</b>${mon ? `<div class="small mute">${esc(s.cls || '')}</div>` : ''}</span>
    ${rec ? `<span class="chip g">✓ ${by || 'บันทึกแล้ว'}</span>` : '<span class="chip n">ยังไม่บันทึก</span>'}</summary>
   ${open ? `<div class="tbody">${mon ? monBody(s, d) : rateBody(s, d)}
     <div class="row" style="margin-top:14px"><button class="pri" onclick="tSave('${s.sid}')" ${tComplete(s.sid) ? '' : 'disabled'}>บันทึกและไปคนถัดไป</button>${tComplete(s.sid) ? '' : `<span class="small mute">${mon ? 'ให้คะแนนครบ ' + ISS[T.link.issue].kpis.length + ' ข้อ' : 'ตอบให้ครบ 9 ข้อและเลือกประเด็นที่ห่วง'}</span>`}</div></div>` : ''}
  </details>`;
}
function rateBody(s, d) {
  return ISSUES.map(I => `<div class="ihd" style="--ic:${I.color}">ประเด็น ${esc(I.name)}</div>` + I.items.map((it, i) => `<div class="q"><div class="qt">${i + 1}. ${esc(it.t)}</div><div class="qk">เชื่อมกับ KPI ${esc(it.kpi)} · ตรวจเทียบ: ${esc(it.ev)}</div>
    <div class="opts">${FREQ.map(([v, l]) => `<button class="${d.items[it.id] === +v ? 'on' : ''}" onclick="tSet('${s.sid}','${it.id}',${v})">${v}<small>${l}</small></button>`).join('')}</div></div>`).join('')).join('') +
    `<div class="ihd" style="--ic:#7c3aed">ประเด็นที่ครูห่วงที่สุดสำหรับนักเรียนคนนี้</div><div class="chips" style="margin-top:8px">${ISSUES.map(I => `<button class="${d.concern === I.k ? 'on' : ''}" onclick="tConcern('${s.sid}','${I.k}')">${I.name}</button>`).join('')}<button class="${d.concern === 'none' ? 'on' : ''}" onclick="tConcern('${s.sid}','none')">ไม่มี</button></div>`;
}
function monBody(s, d) {
  const I = ISS[T.link.issue];
  return `<div class="ihd" style="--ic:${I.color}">หลักฐาน KPI ประเด็น ${esc(I.name)} · ${monthLabel(T.month)}</div>` + I.kpis.map((q, i) => `<div class="q"><div class="qt">KPI ${q.code} ${esc(q.t)}</div><div class="qk">ดูจาก: ${esc(q.src)}</div><div class="opts">${q.lv.map((l, v) => `<button class="${d.k[i] === v ? 'on' : ''}" onclick="tK('${s.sid}',${i},${v})">${v}<small>${esc(l)}</small></button>`).join('')}</div></div>`).join('') +
    `<div class="q"><div class="qt">สิ่งที่ทำกับนักเรียนในเดือนนี้ (กิจกรรม/วิธีช่วยเหลือ)</div><textarea oninput="tText('${s.sid}','action',this.value)" placeholder="เช่น พูดคุยรายบุคคล ติดตามสมุดแผนทุกสัปดาห์ ชวนทำเวร">${esc(d.action)}</textarea></div>
     <div class="q"><div class="qt">ข้อสังเกต/ผลที่เห็น/อุปสรรค</div><textarea oninput="tText('${s.sid}','note',this.value)">${esc(d.note)}</textarea></div>`;
}
function tSet(sid, id, v) { tDraft(sid).items[id] = v; render(); }
function tConcern(sid, k) { tDraft(sid).concern = k; render(); }
function tK(sid, i, v) { tDraft(sid).k[i] = v; render(); }
function tText(sid, f, v) { tDraft(sid)[f] = v; }
async function tSave(sid) {
  if (!T.name.trim()) { toast('กรุณาพิมพ์ชื่อผู้ประเมินก่อน'); $('#tname') && $('#tname').focus(); return; }
  const L = T.link, s = L.roster.find(x => x.sid === sid), d = tDraft(sid), now = Date.now();
  let id, doc;
  if (L.type === 'mon') { id = T.month + '_' + sid; doc = { sid, month: T.month, issue: L.issue, k: d.k, action: d.action || '', note: d.note || '', by: T.name.trim(), linkId: L.id || TOKEN, at: now }; }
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
