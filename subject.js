'use strict';
/* =====================================================================
   subject.js = ใบย่อยของครูประจำวิชา (เปิดจากลิงก์ติดตาม + &view=subject)
   think: ครูกลุ่มสาระให้คะแนนทักษะการคิด (KPI 1.2.1) ผลใช้ค่าเฉลี่ยของวิชาที่ส่ง
   work : ครูประจำวิชารายงานงานและผลการเรียน (KPI 1.1.3, 1.1.4)
   ===================================================================== */
const SUBJECTS = ['ภาษาไทย', 'คณิตศาสตร์', 'วิทยาศาสตร์และเทคโนโลยี', 'สังคมศึกษา ศาสนาและวัฒนธรรม', 'สุขศึกษาและพลศึกษา', 'ศิลปะ', 'การงานอาชีพ', 'ภาษาต่างประเทศ'];
const WORK_F = [['a', 'งานที่สั่ง'], ['o', 'ส่งตรงเวลา'], ['p', 'งานค้าง/ซ่อมที่สั่ง'], ['q', 'ส่งแล้ว'], ['m', 'นัดพบ (ครั้ง)'], ['n', 'มาพบ (ครั้ง)'], ['z', 'ยังติด 0 ร มส. (1=ติด 0=ไม่ติด)']];
const SJ = { name: LS.get('rz_tname') || '', subject: LS.get('rz_subject') || '', draft: {} };
const sjStudents = kind => (T.link.roster || []).filter(s => sIssue(s) === (kind === 'think' ? 'b' : 'a'));
const sjId = (kind, sid) => `${T.month}_${sid}_${kind}_${slug(SJ.subject)}`;
const sjDraft = (kind, sid) => { const id = sjId(kind, sid); if (!SJ.draft[id]) { const old = T.subj.find(x => x.id === id); SJ.draft[id] = old ? { s: (old.s || []).slice(), d: Object.assign({}, old.d) } : { s: [null, null, null, null, null], d: {} }; } return SJ.draft[id]; };
const sjComplete = (kind, d) => kind === 'think' ? rubFull(d) : WORK_F.every(([k]) => d.d[k] != null) && d.d.o <= d.d.a && d.d.q <= d.d.p && d.d.n <= d.d.m && d.d.z <= 1;

function subjHTML(L) {
  const R = KPI_TOOLS[4], a = sjStudents('work'), b = sjStudents('think');
  const head = `<div class="card"><h3>ใบย่อยสำหรับครูประจำวิชา · ${L.grade ? 'ระดับชั้น ' + esc(L.grade) : ''}</h3><p class="small">กรอกเฉพาะนักเรียนที่ท่านสอน เดือนละครั้ง ระบบรวมทุกวิชาให้ครูที่ปรึกษายืนยันผล</p>
    <div class="row"><div class="grow"><label>ชื่อครู</label><input id="tname" value="${esc(SJ.name)}" oninput="SJ.name=this.value;LS.set('rz_tname',this.value)"></div>
    <div><label>วิชา/กลุ่มสาระ</label><select onchange="SJ.subject=this.value;LS.set('rz_subject',this.value);render()"><option value="">— เลือกวิชา —</option>${SUBJECTS.map(x => `<option ${SJ.subject === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div><label>เดือน</label><select onchange="T.month=this.value;render()">${MONTHS.map(m => `<option value="${m}" ${T.month === m ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select></div></div>${T.subjErr ? `<div class="hint bad">${esc(T.subjErr)}</div>` : ''}</div>${modeBar()}`;
  const back = '<div class="row"><button onclick="T.view=\'kpi\';render();scrollTo(0,0)">← กลับไปหน้าครูที่ปรึกษา</button></div>';
  if (!SJ.subject) return back + head + '<div class="card hint warn">เลือกวิชาก่อน</div>';
  const paper = T.mode === 'paper';
  const state = (kind, s) => T.subj.some(x => x.id === sjId(kind, s.sid)) ? '<span class="chip g">✓ ส่งแล้ว</span>' : '<span class="chip n">ยังไม่ส่ง</span>';
  const inp = (kind, s, k, v, max) => `<input class="${kind === 'think' ? '' : 'w'}" inputmode="numeric" ${max ? 'maxlength="1"' : ''} value="${v == null ? '' : v}" oninput="sjNum('${kind}','${s.sid}','${k}',this)">`;
  const block = (kind, list, title, cols) => !list.length ? '' : `<div class="card"><h3>${title}</h3>
    ${paper ? `<div class="row"><button onclick="showPrint('ใบย่อย',subjSheet('${kind}',sjStudents('${kind}'),linkLabel(T.link)))">🖨️ พิมพ์ใบย่อยพร้อมใบปะหน้า</button><button class="ex" onclick="showExample('subj','${kind}')">ตัวอย่างการกรอกเครื่องมือ</button></div>` : ''}
    ${!paper && kind === 'think' ? list.map(s => { const d = sjDraft(kind, s.sid); return `<div class="q kq"><div class="row"><div class="qt grow">${who(s)}</div>${state(kind, s)}</div>
        <div class="rub">${R.crit.map((c, ci) => `<div class="rubq"><div class="rubt">${ci + 1}. ${esc(c.t)}</div><div class="rubo">${[4, 3, 2, 1].map((v, j) => `<button class="${d.s[ci] === v ? 'on' : ''}" onclick="sjRub('${s.sid}',${ci},${v})"><b>${v}</b><small>${esc(c.lv[j])}</small></button>`).join('')}</div></div>`).join('')}</div>
        <div class="small rubsum">${rubFull(d) ? 'รวม ' + d.s.reduce((x, y) => x + y, 0) + '/20' : 'กดให้ครบ 5 ข้อ'}</div></div>`; }).join('')
      : `<div class="tw"><table class="grid-in"><tr><th>นักเรียน</th>${cols.map(c => `<th class="c">${c[1]}</th>`).join('')}<th></th></tr>${list.map(s => { const d = sjDraft(kind, s.sid); return `<tr><td class="nm">${who(s)}</td>${cols.map(c => `<td class="c">${inp(kind, s, c[0], kind === 'think' ? d.s[c[0]] : d.d[c[0]], kind === 'think')}</td>`).join('')}<td>${state(kind, s)}</td></tr>`; }).join('')}</table></div>`}
    <div class="row" style="margin-top:10px"><button class="pri" onclick="sjSave('${kind}')">ส่งให้ครูที่ปรึกษา</button></div></div>`;
  return back + head + block('think', b, 'ทักษะการคิด (KPI 1.2.1) · ให้คะแนนตาม Rubric', [0, 1, 2, 3, 4].map(i => [i, 'ข้อ ' + (i + 1)])) +
    block('work', a, 'งานและผลการเรียน (KPI 1.1.3, 1.1.4) · กรอกตัวเลขจากบันทึกของวิชา', WORK_F) + (a.length || b.length ? '' : '<div class="card mute">ระดับชั้นนี้ไม่มีนักเรียนกลุ่มที่ต้องใช้ใบย่อย</div>');
}
function sjRub(sid, ci, v) { sjDraft('think', sid).s[ci] = v; sjDraft('think', sid).dirty = 1; render(); }
function sjNum(kind, sid, k, el) {
  const d = sjDraft(kind, sid); let v;
  if (kind === 'think') { v = gDigit(el, 1, 4); d.s[+k] = v; }
  else { const t = thDigits(el.value).trim(); v = t === '' || !/^\d+$/.test(t) ? null : +t; if (v == null) { if (t) el.value = ''; delete d.d[k]; } else d.d[k] = v; }
  d.dirty = 1;
}
async function sjSave(kind) {
  if (!SJ.name.trim()) { toast('กรุณาพิมพ์ชื่อครูก่อน'); $('#tname') && $('#tname').focus(); return; }
  const list = sjStudents(kind).filter(s => sjDraft(kind, s.sid).dirty); if (!list.length) { toast('ยังไม่มีข้อมูลที่แก้ไข'); return; }
  let ok = 0, skip = 0;
  for (const s of list) {
    const d = sjDraft(kind, s.sid); if (!sjComplete(kind, d)) { skip++; continue; }
    const id = sjId(kind, s.sid), doc = { sid: s.sid, month: T.month, kind, subject: SJ.subject, by: SJ.name.trim(), linkId: T.link.id || TOKEN, at: Date.now() };
    if (kind === 'think') doc.s = d.s; else doc.d = d.d;
    if (!T.preview) { try { await D.put(P('subj') + '/' + id, doc); } catch (e) { toast('บันทึกไม่สำเร็จ: ' + (e.code || e.message)); return; } }
    T.subj = T.subj.filter(x => x.id !== id).concat(Object.assign({ id }, doc)); delete d.dirty; ok++;
  }
  render(); toast(skip ? `ยังไม่ส่ง ${skip} คน ที่กรอกไม่ครบหรือตัวเลขเกิน (ส่งแล้ว ${ok} คน)` : `ส่งแล้ว ${ok} คน ✓`);
}

/* ---------- ทางเข้าใบย่อยจากหน้าครูที่ปรึกษา ---------- */
const subjURL = () => location.origin + location.pathname + '?t=' + (T.link.id || TOKEN) + '&fy=' + S.fy + (DEMO ? '&demo=1' : '') + '&view=subject';
function subjEntry() {
  const kinds = [['think', 'แบบย่อย ก · ครูกลุ่มสาระ (ทักษะการคิด)'], ['work', 'แบบย่อย ข · ครูประจำวิชา (งาน และ 0 ร มส.)']].filter(([k]) => sjStudents(k).length);
  if (!kinds.length) return '';
  return `<div class="card subjcard"><h3>ใบย่อยสำหรับครูประจำวิชา</h3>${kinds.map(([k, l]) => `<div class="linkrow"><div class="grow"><b>${l}</b><div class="small mute">นักเรียน ${sjStudents(k).length} คน</div></div><button class="sm" onclick="showPrint('ใบย่อย',subjSheet('${k}',sjStudents('${k}'),linkLabel(T.link)))">🖨️ พิมพ์ใบย่อย</button><button class="sm ex" onclick="showExample('subj','${k}')">ตัวอย่างการกรอก</button></div>`).join('')}
    <div class="row" style="margin-top:8px"><button onclick="T.view='subject';render();scrollTo(0,0)">เปิดหน้ากรอกใบย่อย</button><button onclick="copySubjURL()">คัดลอกลิงก์ส่งครูประจำวิชา</button></div></div>`;
}
async function copySubjURL() {
  if (T.preview) { toast('โหมดพรีวิว: คัดลอกลิงก์ได้จากปุ่ม "ลิงก์ครูประจำวิชา" ของแอดมิน', 'info'); return; }
  try { await navigator.clipboard.writeText(subjURL()); toast('คัดลอกลิงก์แล้ว ส่งให้ครูประจำวิชาได้เลย'); } catch (e) { prompt('คัดลอกลิงก์นี้', subjURL()); }
}

/* ---------- รวมผลให้ครูที่ปรึกษา ---------- */
function sjSum(sid) {
  const rows = (T.subj || []).filter(x => x.sid === sid && x.month === T.month), think = rows.filter(x => x.kind === 'think' && rubFull(x)), work = rows.filter(x => x.kind === 'work');
  const w = {}; WORK_F.forEach(([k]) => w[k] = work.reduce((a, x) => a + (+x.d[k] || 0), 0));
  const avg = think.length ? Math.floor(10 * think.reduce((a, x) => a + x.s.reduce((p, q) => p + q, 0), 0) / think.length) / 10 : null;
  const pc = (a, b) => b ? 100 * a / b : 100;
  const onTime = !work.length || !w.a ? null : (p => p >= 90 ? 4 : p >= 75 ? 3 : p >= 50 ? 2 : 1)(pc(w.o, w.a));
  const t4 = work.length ? [w.z === 0 ? 4 : w.z === 1 ? 3 : w.z === 2 ? 2 : 1, (p => p >= 100 ? 4 : p >= 70 ? 3 : p >= 40 ? 2 : 1)(pc(w.q, w.p)), (p => p >= 100 ? 4 : p >= 75 ? 3 : p >= 50 ? 2 : 1)(pc(w.n, w.m))] : null;
  return { think, work, w, avg, onTime, t4 };
}
function sjApply(sid) {   // เติมผลรวมจากใบย่อยลงเครื่องมือของนักเรียน (ครูที่ปรึกษายังต้องกดบันทึก)
  const s = T.link.roster.find(x => x.sid === sid), x = sjSum(sid); let done = 0;
  ISS[sIssue(s)].kpis.forEach(q => toolsOf(q.code).forEach((t, ti) => {
    const R = rubricOf(t); if (!R) return; const n = KPI_TOOLS.indexOf(R) + 1;
    if (n === 5 && x.avg != null) { const r = tRaw(sid, kk(q.code), ti); delete r.s; r.tot = x.avg; r.at = T.month; rubApply(t, r); done++; }
    if (n === 4 && x.t4) { const r = tRaw(sid, kk(q.code), ti); r.n = x.w.z; const s5 = Array.isArray(r.s) ? r.s.slice() : [null, null, null, null, null]; x.t4.forEach((v, i) => s5[i] = v); r.s = s5; r.at = T.month; done++; }
    if (n === 3 && x.onTime != null) { const r = tRaw(sid, kk(q.code), ti); const s5 = rubFull(r) ? r.s.slice() : Array.isArray(r.s) ? r.s.slice() : [null, null, null, null, null]; s5[2] = x.onTime; r.s = s5; delete r.tot; r.at = T.month; if (!rubFull(r)) { delete r.g; delete r.m; } rubApply(t, r); done++; }
  }));
  return done;
}
function sjUse(sid) { if (sjApply(sid)) { T.dirty[sid] = 1; render(); toast('เติมผลจากใบย่อยแล้ว ตรวจสอบและกดบันทึก', 'info'); } }
function sjLine(s) {
  const x = sjSum(s.sid), k = sIssue(s);
  if (k === 'b') return x.think.length ? `ครูส่งแล้ว ${x.think.length} วิชา (${x.think.map(y => esc(y.subject) + ' ' + y.s.reduce((a, b) => a + b, 0)).join(', ')}) · เฉลี่ย <b>${x.avg}/20</b>` : '';
  if (k === 'a') return x.work.length ? `ครูส่งแล้ว ${x.work.length} วิชา (${x.work.map(y => esc(y.subject)).join(', ')}) · งานส่งตรงเวลา ${x.w.o}/${x.w.a} · ยังติด 0 ร มส. <b>${x.w.z}</b> วิชา` : '';
  return '';
}
function subjBox(s) {
  if (sIssue(s) === 'c') return '';
  const line = sjLine(s);
  return `<div class="subjbox small">ใบย่อยจากครูประจำวิชา: ${line || 'ยังไม่มีวิชาใดส่งในเดือนนี้'}${line ? ` <button class="sm" onclick="sjUse('${s.sid}')">ใช้ผลจากใบย่อย</button>` : ''}</div>`;
}
function subjFillBar(q, t) {   // โหมดกระดาษ: เติมผลจากใบย่อยให้ทุกคนในตาราง
  const R = rubricOf(t), n = R ? KPI_TOOLS.indexOf(R) + 1 : 0; if (![3, 4, 5].includes(n)) return '';
  const list = sjStudents(n === 5 ? 'think' : 'work').filter(s => sjLine(s));
  return `<div class="card subjbox small">${list.length ? `มีใบย่อยจากครูประจำวิชา ${list.length} คน: ${list.map(s => `<div>${esc(s.name)} · ${sjLine(s)}</div>`).join('')}<button class="sm" onclick="sjFillAll()">เติมผลจากใบย่อยลงตาราง</button>` : 'เดือนนี้ยังไม่มีใบย่อยจากครูประจำวิชา'}</div>`;
}
function sjFillAll() { let c = 0; (T.link.roster || []).forEach(s => { if (sjLine(s) && sjApply(s.sid)) { T.dirty[s.sid] = 1; c++; } }); render(); toast(`เติมผล ${c} คน ตรวจสอบและกดบันทึก`, 'info'); }

/* ---------- แบบพิมพ์ใบย่อย ---------- */
function subjSheet(kind, students, label, sample) {
  const R = KPI_TOOLS[4], rows = blankRows(students, 12), think = kind === 'think';
  const exS = [[4, 3, 3, 3, 3], [3, 3, 2, 3, 3], [2, 2, 3, 2, 3]], exW = [[8, 8, 0, 0, 0, 0, 0], [8, 7, 1, 1, 1, 1, 0], [8, 5, 3, 1, 2, 1, 1]];
  const title = think ? 'ครูกลุ่มสาระประเมินทักษะการคิดเชิงวิพากษ์' : 'ครูประจำวิชารายงานงานและผลการเรียน';
  return coverSheet(think ? 'แบบย่อย ก' : 'แบบย่อย ข', title, think ? '1.2.1' : '1.1.3, 1.1.4', think ? 'ครูกลุ่มสาระ' : 'ครูประจำวิชา', label, sample) +
    `<section class="pg">${phead(title, label, sample)}<div class="pl">วิชา/กลุ่มสาระ ${fill('ภาษาไทย', '....................................', sample)} ครูผู้สอน ${fill('ครูสมใจ ตัวอย่าง', '....................................', sample)} เดือน ${fill('มกราคม 2570', '....................', sample)}</div>
    ${think ? `<div class="pn">ให้คะแนนข้อละ 1–4 ตามตาราง ผลของนักเรียนคือค่าเฉลี่ยคะแนนรวมจากวิชาที่ส่ง ผ่านเมื่อได้ 14 ขึ้นไป</div><table class="pt prub"><tr><th style="width:28%">เกณฑ์</th><th>4</th><th>3</th><th>2</th><th>1</th></tr>${R.crit.map((c, i) => `<tr><td>${i + 1}. ${esc(c.t)}</td>${c.lv.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table>` : '<div class="pn">กรอกตัวเลขจากบันทึกของวิชา แล้วส่งครูที่ปรึกษา</div>'}
    <table class="pt"><tr><th style="width:5%">ที่</th><th>ชื่อ-สกุล</th><th style="width:10%">ชั้น/เลขที่</th>${(think ? [1, 2, 3, 4, 5].map(n => 'ข้อ ' + n).concat('รวม (20)') : WORK_F.map(f => f[1])).map(c => `<th style="width:${think ? 7 : 9}%">${c}</th>`).join('')}</tr>
    ${rows.map((s, i) => { const v = !sample ? [] : think ? exS[i].concat(exS[i].reduce((a, b) => a + b, 0)) : exW[i];
      return `<tr><td class="c">${i + 1}</td><td>${s ? esc(s.name) : ''}</td><td class="c">${s ? esc(s.cls || '') + (s.cno ? ' (' + s.cno + ')' : '') : ''}</td>${Array.from({ length: think ? 6 : 7 }, (_, j) => `<td class="c">${sample ? hw(v[j]) : ''}</td>`).join('')}</tr>`; }).join('')}</table>
    ${psign(think ? 'ครูกลุ่มสาระ' : 'ครูประจำวิชา', sample)}</section>`;
}
