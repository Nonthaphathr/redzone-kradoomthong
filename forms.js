'use strict';
/* =====================================================================
   forms.js = เครื่องมือประเมินบนเว็บและแบบกระดาษ
   สองโหมดใช้ข้อคำถาม Rubric และสูตรคิดผลชุดเดียวกัน (rubApply / tDoc) จึงได้ผลตรงกัน
   ===================================================================== */
const TOOL_FILE = 'files/redzone-kpi-tools.docx';
const rubricOf = t => { const m = String(t.name || '').match(/เครื่องมือที่\s*(\d+)/); return m ? KPI_TOOLS[+m[1] - 1] || null : null; };
const toolUser = R => R.user.replace('ครูประจำชั้น/ครูที่ปรึกษา', 'ครูที่ปรึกษา').replace(/ครูประจำชั้น/g, 'ครูที่ปรึกษา');
const byTotal = t => t.type === 'score' || t.type === 'level';   // ผลตัดสินมาจากคะแนน Rubric (ชนิดอื่นตัดสินจากจำนวนครั้ง/ชั่วโมง/วิชา)
const rubFull = r => Array.isArray(r.s) && r.s.length === 5 && r.s.every(x => x >= 1 && x <= 4);
const rubPartial = r => !rubFull(r) && Array.isArray(r.s) && r.s.some(x => x != null);
const rubTotal = r => rubFull(r) ? r.s.reduce((a, b) => a + b, 0) : !rubPartial(r) && r.tot >= 5 && r.tot <= 20 ? r.tot : null;
function levelFor(t, total) {
  return lvLabels(t).findIndex(x => { let m = x.t.match(/(\d+)\s*[–-]\s*(\d+)/); if (m) return total >= +m[1] && total <= +m[2]; m = x.t.match(/ต่ำกว่า\s*(\d+)/); return m ? total < +m[1] : false; });
}
function rubApply(t, r) {   // แปลงคะแนน Rubric เป็นค่าที่ระบบใช้ตัดสิน (ใช้ร่วมกันทั้งสองโหมด)
  const total = rubTotal(r); if (total == null || !byTotal(t)) return;
  if (t.type === 'score') { r.g = total; r.m = 20; }
  else { const i = levelFor(t, total); r.l = i < 0 ? null : i; }
}
const rubText = (t, r) => { const n = rubTotal(r); return n == null ? '' : `รวม ${n}/20` + (t.type === 'level' && r.l != null && lvLabels(t)[r.l] ? ' · ' + lvLabels(t)[r.l].t : ''); };

/* ---------- โหมดบนเว็บ: กดคะแนนตาม Rubric ---------- */
function rubButtons(sid, K, ti, t, r, R) {
  const id = `'${sid}','${K}',${ti}`;
  return `<div class="rub">${R.crit.map((c, ci) => `<div class="rubq"><div class="rubt">${ci + 1}. ${esc(c.t)}</div><div class="rubo">${[4, 3, 2, 1].map((v, j) => `<button class="${r.s && r.s[ci] === v ? 'on' : ''}" onclick="tRub(${id},${ci},${v})"><b>${v}</b><small>${esc(c.lv[j])}</small></button>`).join('')}</div></div>`).join('')}</div>
   <div class="small rubsum">${rubText(t, r) || (rubPartial(r) ? `ให้คะแนนแล้ว ${r.s.filter(x => x != null).length}/5 ข้อ` : 'กดคะแนนให้ครบ 5 ข้อ ระบบรวมและตัดสินให้')}</div>`;
}
function webToolBody(sid, K, ti, t, r, direct) {
  const R = rubricOf(t); if (!R) return direct;
  const how = `<details class="rubhow"><summary class="small">วิธีประเมินและข้อมูลที่ใช้นับ</summary><ol class="small">${R.steps.slice(0, 2).map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>`;
  if (!byTotal(t)) return direct + `<details class="rubhow" ${r.s ? 'open' : ''}><summary class="small">ให้คะแนนคุณภาพตาม Rubric (ไม่บังคับ ไม่มีผลต่อผ่าน/ไม่ผ่าน)</summary>${rubButtons(sid, K, ti, t, r, R)}</details>`;
  const old = !r.s && toolPass(t, r) != null ? `<div class="hint small">มีผลบันทึกไว้แล้ว: <b>${esc(t.type === 'score' ? r.g + '/' + (r.m || t.max) : lvLabels(t)[r.l].t)}</b>${r.tot ? '' : ' (ไม่มีคะแนนรายข้อ)'} กดครบ 5 ข้อเพื่อแทนที่</div>` : '';
  const none = t.type === 'level' ? lvLabels(t).map((x, xi) => /ยังไม่ทำ|ไม่ส่ง/.test(x.t) ? `<div class="chips"><button class="${r.l === xi ? 'on' : ''}" onclick="tNone('${sid}','${K}',${ti},${xi})">${esc(x.t)}</button></div>` : '').join('') : '';
  return how + old + none + rubButtons(sid, K, ti, t, r, R);
}
function tRub(sid, K, ti, ci, v) {
  const r = tRaw(sid, K, ti), t = toolsOf(codeOfKey(K))[ti];
  if (!Array.isArray(r.s)) r.s = [null, null, null, null, null];
  r.s[ci] = v; delete r.tot; r.at = T.month; rubApply(t, r); tPaint(sid);
}
function tNone(sid, K, ti, xi) { const r = tRaw(sid, K, ti); r.l = r.l === xi ? null : xi; delete r.s; delete r.tot; r.at = T.month; tPaint(sid); }
const codeOfKey = K => ISSUES.flatMap(i => i.kpis).find(q => kk(q.code) === K).code;

/* ---------- สลับโหมด ---------- */
const modeBar = () => `<div class="sub modes noprint"><button class="${T.mode === 'web' ? 'act' : ''}" onclick="setEvalMode('web')">📱 ประเมินบนเว็บ</button><button class="${T.mode === 'paper' ? 'act' : ''}" onclick="setEvalMode('paper')">📝 ประเมินด้วยกระดาษ</button><a class="small" href="${TOOL_FILE}" download>⬇ ไฟล์เครื่องมือ (.docx)</a></div>`;
function setEvalMode(m) { T.mode = m; LS.set('rz_mode', m); T.open = null; T.dirty = {}; render(); }

/* ---------- โหมดกระดาษ: พิมพ์แบบ แล้วกรอกผลเป็นตาราง ---------- */
const monTools = L => ISSUES.flatMap(I => I.kpis.flatMap(q => toolsOf(q.code).map((t, ti) => ({ I, q, t, ti })))).filter(x => (L.roster || []).some(s => sIssue(s) === x.I.k));
const ratedStudents = () => (T.link.roster || []).filter(s => s.no >= (+T.from || 0) && s.no <= (+T.to || 1e9));
const who = s => `<b>${esc(s.name)}</b><div class="small mute">${esc(s.cls || '')}${s.cno ? ' เลขที่ ' + s.cno : ''}</div>`;
function paperHTML(L) {
  if (L.type !== 'mon') {
    const items = ISSUES.flatMap(I => I.items);
    return `<div class="card"><h3>แบบกระดาษ: ${esc(ROUND_NAME[L.type])}</h3><ol class="small"><li>พิมพ์แบบประเมิน แล้วให้คะแนน 0–3 ครบ 9 ข้อ และประเด็นที่ห่วง</li><li>กรอกตัวเลขตามแผ่นกระดาษในตารางด้านล่าง แล้วกดบันทึก ได้ผลเท่ากับประเมินบนเว็บ</li></ol>
      <div class="row"><button class="pri" onclick="printPre()">🖨️ พิมพ์แบบประเมิน 9 ข้อ</button><button class="ex" onclick="showExample('pre')">ตัวอย่างการกรอกเครื่องมือ</button></div></div>
     <div class="card"><div class="tw"><table class="grid-in"><tr><th>ที่</th><th>นักเรียน</th>${items.map((it, i) => `<th class="c" title="${esc(it.t)}">ข้อ ${i + 1}</th>`).join('')}<th>ห่วง</th><th class="c">สถานะ</th></tr>
     ${ratedStudents().map(s => { const d = tDraft(s.sid); return `<tr><td>${s.no}</td><td class="nm">${who(s)}</td>${items.map(it => `<td><input inputmode="numeric" maxlength="1" value="${d.items[it.id] == null ? '' : d.items[it.id]}" oninput="gItem(this,'${s.sid}','${it.id}')"></td>`).join('')}
       <td><select onchange="gConcern(this,'${s.sid}')"><option value="">—</option>${ISSUES.map(I => `<option value="${I.k}" ${d.concern === I.k ? 'selected' : ''}>${I.name}</option>`).join('')}<option value="none" ${d.concern === 'none' ? 'selected' : ''}>ไม่มี</option></select></td><td class="c small" id="gs-${s.sid}">${gState(s.sid)}</td></tr>`; }).join('')}</table></div>
     ${saveRow()}</div>`;
  }
  const list = monTools(L); if (!list.length) return '<div class="card mute">ไม่มีนักเรียน</div>';
  const x = list.find(y => y.q.code + ':' + y.ti === T.ptool) || list[0]; T.ptool = x.q.code + ':' + x.ti;
  const { I, q, t, ti } = x, R = rubricOf(t), K = kk(q.code);
  const cnt = { count0: [['n', 'คงเหลือ (วิชา)']], hours: [['x', 'ชม.จากเอกสาร']], ratio: [['k', 'ทำ (ครั้ง)'], ['d', 'กำหนด (ครั้ง)']] }[t.type] || [];
  const direct = !R && t.type === 'score' ? [['g', 'คะแนนที่ได้'], ['m', 'คะแนนเต็ม']] : [];
  return `<div class="card"><h3>แบบกระดาษ: เครื่องมือ KPI</h3><ol class="small"><li>พิมพ์เครื่องมือ ครูผู้รับผิดชอบ KPI ให้คะแนนบนกระดาษ แล้วส่งให้ครูที่ปรึกษา</li><li>เลือกเครื่องมือเดียวกันด้านล่าง กรอกคะแนนรายข้อ (หรือคะแนนรวม) แล้วกดบันทึก ได้ผลเท่ากับประเมินบนเว็บ</li></ol>
    <label>เครื่องมือ</label><select onchange="if(!gLeave(this))return;T.ptool=this.value;render()">${list.map(y => `<option value="${y.q.code}:${y.ti}" ${T.ptool === y.q.code + ':' + y.ti ? 'selected' : ''}>KPI ${y.q.code} · ${esc(y.t.name)}</option>`).join('')}</select>
    <div class="row" style="margin-top:10px"><button class="pri" onclick="printTools(false)">🖨️ พิมพ์เครื่องมือนี้</button><button onclick="printTools(true)">🖨️ พิมพ์ทุกเครื่องมือ</button><button class="ex" onclick="printExample()">ตัวอย่างการกรอกเครื่องมือ</button></div></div>
   ${subjFillBar(q, t)}
   <div class="card"><div class="small mute">เกณฑ์: ${esc(toolRule(t))}${t.type === 'level' && R ? ' (กรอกคะแนน ระบบแปลงเป็นระดับให้)' : ''}</div><div class="tw"><table class="grid-in"><tr><th>นักเรียน</th>${cnt.concat(direct).map(c => `<th class="c">${c[1]}</th>`).join('')}${R ? [1, 2, 3, 4, 5].map(n => `<th class="c" title="${esc(R.crit[n - 1].t)}">ข้อ ${n}</th>`).join('') + '<th class="c">รวม</th>' : ''}${!R && t.type === 'level' ? '<th>ผล</th>' : ''}<th class="c">ผล</th></tr>
   ${ratedStudents().filter(s => sIssue(s) === I.k).map(s => { const r = ((tDraft(s.sid).v[K] || {})['t' + ti]) || {}, a = `'${s.sid}','${K}',${ti}`, full = rubFull(r);
      return `<tr><td class="nm">${who(s)}</td>${cnt.concat(direct).map(c => `<td><input class="w" inputmode="decimal" value="${r[c[0]] == null ? '' : r[c[0]]}" oninput="gVal(this,${a},'${c[0]}')"></td>`).join('')}
        ${R ? [0, 1, 2, 3, 4].map(ci => `<td><input inputmode="numeric" maxlength="1" value="${r.s && r.s[ci] != null ? r.s[ci] : ''}" oninput="gCrit(this,${a},${ci})"></td>`).join('') + `<td><input class="w" id="gt-${s.sid}" inputmode="numeric" ${full ? 'readonly' : ''} value="${full ? rubTotal(r) : r.tot == null ? (t.type === 'score' && r.g != null ? r.g : '') : r.tot}" oninput="gTot(this,${a})"></td>` : ''}
        ${!R && t.type === 'level' ? `<td><select onchange="gVal(this,${a},'l')"><option value="">—</option>${lvLabels(t).map((o, i) => `<option value="${i}" ${r.l === i ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select></td>` : ''}
        <td class="c" id="gs-${s.sid}">${gPass(s.sid, t, K, ti)}</td></tr>`; }).join('')}</table></div>${saveRow()}</div>`;
}
const saveRow = () => `<div class="row" style="margin-top:12px"><button class="pri" onclick="gSave()">บันทึกที่กรอก</button><span class="small mute">บันทึกเฉพาะแถวที่แก้ไข · พิมพ์เลขแล้วเลื่อนช่องถัดไปให้เอง</span></div>`;
const gState = sid => T.dirty[sid] ? (tComplete(sid) ? '<span class="chip y">รอบันทึก</span>' : '<span class="chip n">ยังไม่ครบ</span>') : tRec(sid) ? '<span class="chip g">✓</span>' : '-';
function gPass(sid, t, K, ti) { const r = (tDraft(sid).v[K] || {})['t' + ti] || {}, p = toolPass(t, r); return `<span class="${pfCls(p)}">${byTotal(t) && rubPartial(r) ? 'ยังไม่ครบ' : pfTxt(p, '-')}</span>${T.dirty[sid] ? '<div class="small mute">รอบันทึก</div>' : ''}`; }
function gNext(el) { const all = [...document.querySelectorAll('.grid-in input:not([readonly])')], n = all[all.indexOf(el) + 1]; if (n) { n.focus(); n.select(); } }
const thDigits = v => String(v).replace(/[๐-๙]/g, c => c.charCodeAt(0) - 3664);
function gDigit(el, min, max) { const v = thDigits(el.value).trim(); if (v === '') return null; if (!/^\d$/.test(v) || +v < min || +v > max) { el.value = ''; toast(`ช่องนี้ใส่ได้ ${min}–${max}`); return null; } el.value = v; gNext(el); return +v; }
function gItem(el, sid, id) { const v = gDigit(el, 0, 3), d = tDraft(sid); if (v == null) delete d.items[id]; else d.items[id] = v; T.dirty[sid] = 1; $('#gs-' + sid).innerHTML = gState(sid); }
function gConcern(el, sid) { tDraft(sid).concern = el.value; T.dirty[sid] = 1; $('#gs-' + sid).innerHTML = gState(sid); }
function gPaint(sid, K, ti) { $('#gs-' + sid).innerHTML = gPass(sid, toolsOf(codeOfKey(K))[ti], K, ti); }
function gVal(el, sid, K, ti, f) { const r = tRaw(sid, K, ti), v = thDigits(el.value).trim(); r[f] = v === '' || isNaN(+v) || +v < 0 ? null : +v; r.at = T.month; T.dirty[sid] = 1; gPaint(sid, K, ti); }
function gCrit(el, sid, K, ti, ci) {
  const v = gDigit(el, 1, 4), r = tRaw(sid, K, ti), t = toolsOf(codeOfKey(K))[ti];
  if (!Array.isArray(r.s)) { r.s = [null, null, null, null, null]; }
  const was = rubFull(r); r.s[ci] = v; delete r.tot; r.at = T.month;
  if (r.s.every(x => x == null)) delete r.s;
  if (was && !rubFull(r) && byTotal(t)) { delete r.g; delete r.m; delete r.l; }
  rubApply(t, r); T.dirty[sid] = 1;
  const tot = $('#gt-' + sid); tot.readOnly = rubFull(r); tot.value = rubFull(r) ? rubTotal(r) : ''; gPaint(sid, K, ti);
}
function gTot(el, sid, K, ti) {
  const r = tRaw(sid, K, ti), t = toolsOf(codeOfKey(K))[ti], v = +thDigits(el.value);
  delete r.s; r.at = T.month; T.dirty[sid] = 1;
  if (v >= 5 && v <= 20 && Number.isInteger(v)) { r.tot = v; rubApply(t, r); } else { delete r.tot; if (byTotal(t)) { delete r.g; delete r.m; delete r.l; } }
  gPaint(sid, K, ti);
}
function gLeave(sel) { if (!Object.keys(T.dirty).length) return true; sel.value = T.ptool; toast('กรุณาบันทึกที่กรอกก่อนเปลี่ยนเครื่องมือ'); return false; }
const rowPartial = sid => T.link.type === 'mon' && ISS[sIssue(T.link.roster.find(x => x.sid === sid))].kpis.some(q => toolsOf(q.code).some((t, ti) => byTotal(t) && rubPartial((tDraft(sid).v[kk(q.code)] || {})['t' + ti] || {})));
async function gSave() {
  if (!T.name.trim()) { toast('กรุณาพิมพ์ชื่อผู้บันทึกก่อน'); npFocus('tname'); return; }
  const ids = Object.keys(T.dirty); if (!ids.length) { toast('ยังไม่มีแถวที่แก้ไข'); return; }
  let ok = 0, skip = 0;
  for (const sid of ids) {
    if (!tComplete(sid) || rowPartial(sid)) { skip++; continue; }
    if (!await tStore(sid)) return;
    delete T.dirty[sid]; ok++;
  }
  render(); toast(skip ? `ยังไม่บันทึก ${skip} แถวที่กรอกไม่ครบ (บันทึกแล้ว ${ok} คน)` : `บันทึกแล้ว ${ok} คน ✓`);
}

/* ---------- แบบพิมพ์ A4 (ใช้ข้อความชุดเดียวกับหน้าเว็บ) ---------- */
/* ค่าสมมติสำหรับ "ตัวอย่างการกรอกเครื่องมือ" */
const SAMPLE = [{ no: 1, name: 'เด็กหญิงตัวอย่าง หนึ่ง', cls: 'ม.2/1', cno: 1 }, { no: 2, name: 'เด็กชายตัวอย่าง สอง', cls: 'ม.2/1', cno: 2 }, { no: 3, name: 'เด็กหญิงตัวอย่าง สาม', cls: 'ม.2/1', cno: 3 }];
const SAMPLE_S = { score: [[4, 3, 4, 3, 3], [3, 2, 3, 3, 3], [2, 3, 2, 2, 3]], count0: [[4, 4, 4, 4, 3], [4, 3, 3, 3, 3], [3, 2, 2, 2, 2]], hours: [[4, 4, 3, 4, 3], [4, 3, 3, 3, 3], [2, 2, 3, 3, 2]], ratio: [[4, 4, 4, 4, 4], [3, 3, 3, 3, 3], [2, 2, 2, 3, 2]] };
const hw = v => `<span class="hw">${esc(v)}</span>`;
function sampleRec(t, i) {
  const s = SAMPLE_S[byTotal(t) ? 'score' : t.type][i], r = { s: s.slice() }, p = +t.pass || defPass(t);
  if (t.type === 'count0') r.n = [0, 0, 1][i];
  if (t.type === 'hours') r.x = [p + 2, p, Math.max(0, p - 4)][i];
  if (t.type === 'ratio') { r.k = [10, 9, 7][i]; r.d = 10; }
  rubApply(t, r); return r;
}
const demoMark = sample => sample ? '<span class="demo-mark">ตัวอย่าง · ข้อมูลสมมติ</span>' : '';
const phead = (title, sub, sample) => `${demoMark(sample)}<div class="ph"><img src="${esc(logoSrc())}" alt=""><div><b>${esc(title)}</b><div>${esc(S.cfg.schoolName)} · ปีงบประมาณ ${S.fy}${sub ? ' · ' + esc(sub) : ''}</div></div></div>`;
const psign = (role, sample) => `<div class="psg">ลงชื่อ ${sample ? hw('สมใจ ตัวอย่าง') : '......................................................'} ${role}<br>(${sample ? hw('ครูสมใจ ตัวอย่าง') : '......................................................'})</div>`;
const blankRows = (list, min) => list.length ? list : Array.from({ length: min }, () => null);
const fill = (v, dots, sample) => sample ? hw(v) : dots;
const periodLine = sample => `<div class="pl">ภาคเรียนที่ ${fill('2', '........', sample)} ปีการศึกษา ${fill('2569', '............', sample)} เดือน/ครั้งที่ประเมิน ${fill('มกราคม 2570', '......................', sample)}</div>`;
// ใบปะหน้า: แยกชุดเอกสารของแต่ละเครื่องมือ กันปะปน
function coverSheet(num, title, code, user, label, sample) {
  return `<section class="pg cover">${demoMark(sample)}<div class="ln">${esc(S.cfg.schoolName)} · กระบวนการ DE กลุ่ม Red Zone</div><div class="big">${esc(num)}</div><div class="ttl">${esc(title)}</div><div class="kp">KPI ${esc(code)}</div><div class="ln">ผู้ประเมิน: ${esc(user)}</div>
    <div class="ln">ระดับชั้น ${label ? '<b>' + esc(label) + '</b>' : '..............'} &nbsp; เดือน ${fill('มกราคม 2570', '......................', sample)} &nbsp; จำนวน ${fill('1', '...........', sample)} แผ่น</div>
    <div class="ln">ผู้ส่ง ${fill('ครูสมใจ ตัวอย่าง', '......................................', sample)} วันที่ส่ง ${fill('29 ม.ค. 2570', '....................', sample)}</div>
    <div class="ln">ผู้รับ (ครูที่ปรึกษา) ${fill('ครูสมหมาย ตัวอย่าง', '......................................', sample)} วันที่รับ ${fill('1 ก.พ. 2570', '....................', sample)}</div>
    <div class="ln">เอกสารมีข้อมูลนักเรียน เก็บเป็นความลับ</div></section>`;
}
function preSheet(students, label, round, sample) {
  const items = ISSUES.flatMap(I => I.items), ex = [[1, 0, 1, 2, 3, 2, 3, 2, 3], [2, 3, 2, 1, 0, 1, 2, 2, 3], [3, 2, 3, 3, 2, 3, 1, 1, 0]];
  return coverSheet('แบบประเมิน 9 ข้อ', 'แบบประเมินพฤติกรรมนักเรียน · ' + round, 'คัดกรอง Red Zone', 'ครูที่ปรึกษา', label, sample) +
    `<section class="pg">${phead('แบบประเมินพฤติกรรมนักเรียน 9 ข้อ · ' + round, label, sample)}
    <div class="pn">ให้คะแนนตามพฤติกรรมที่เห็นในช่วง 4–6 สัปดาห์ที่ผ่านมา: <b>0</b> แทบไม่เคย · <b>1</b> นาน ๆ ครั้ง · <b>2</b> บ่อยครั้ง · <b>3</b> เป็นประจำ</div>
    <table class="pt pitems">${ISSUES.map(I => I.items.map(it => `<tr><td class="c">${items.indexOf(it) + 1}</td><td>${esc(it.t)}</td><td style="white-space:nowrap">${esc(I.name)}</td></tr>`).join('')).join('')}</table>
    <table class="pt"><tr><th style="width:5%">ที่</th><th>ชื่อ-สกุล</th>${items.map((x, i) => `<th style="width:5%">${i + 1}</th>`).join('')}<th style="width:15%">ประเด็นที่ห่วง</th></tr>
    ${blankRows(students, 15).map((s, i) => `<tr><td class="c">${s ? s.no : i + 1}</td><td>${s ? esc(s.name) : ''}</td>${items.map((x, j) => `<td class="c">${sample ? hw(ex[i][j]) : ''}</td>`).join('')}<td>${sample ? hw(ISSUES[i].name) : ''}</td></tr>`).join('')}</table>
    ${psign('ครูที่ปรึกษา (ผู้ประเมิน)', sample)}</section>`;
}
function toolSheet(q, t, students, label, sample) {
  const R = rubricOf(t);
  const count = { count0: ['คงเหลือ (วิชา)'], hours: ['ชม.สะสม'], ratio: ['ทำ / กำหนด'] }[t.type] || [];
  const rows = blankRows(students, 15);
  const num = R ? String(t.name).match(/เครื่องมือที่\s*\d+/)[0] : 'เครื่องมือ KPI';
  let h = coverSheet(num, R ? R.title : t.name, q.code, R ? toolUser(R) : (t.owner || 'ครูผู้รับผิดชอบ KPI'), label, sample) +
    `<section class="pg">${phead(t.name, label, sample)}<div class="pl"><b>KPI ${q.code}</b> ${esc(q.t)} · เกณฑ์: ${esc(toolRule(t))}</div>`;
  if (R) h += `<div class="pn">ผู้ใช้เครื่องมือ: ${esc(toolUser(R))} · ช่วงเวลา: ${esc(R.when)} · ข้อมูลที่ใช้นับ: ${esc(R.src)}</div>
    <table class="pt prub"><tr><th style="width:28%">เกณฑ์</th><th>4 (ดีมาก)</th><th>3 (ดี)</th><th>2 (พอใช้)</th><th>1 (ปรับปรุง)</th></tr>${R.crit.map((c, i) => `<tr><td>${i + 1}. ${esc(c.t)}</td>${c.lv.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table>
    <div class="pn">${R.judge.filter(x => !/กรอกในระบบ/.test(x)).map(esc).join('<br>')}</div>`;
  h += periodLine(sample) + `<table class="pt"><tr><th style="width:5%">ที่</th><th>ชื่อ-สกุล</th><th style="width:13%">ชั้น/เลขที่</th>${count.map(c => `<th style="width:11%">${c}</th>`).join('')}${R ? [1, 2, 3, 4, 5].map(n => `<th style="width:6%">ข้อ ${n}</th>`).join('') + '<th style="width:8%">รวม (20)</th>' : '<th style="width:20%">คะแนน/ผล</th>'}<th style="width:11%">ผ่าน/ไม่ผ่าน</th></tr>
    ${rows.map((s, i) => { const r = sample ? sampleRec(t, i) : null;
      const cnt = !r ? '' : t.type === 'count0' ? r.n : t.type === 'hours' ? r.x : r.k + ' / ' + r.d;
      return `<tr><td class="c">${i + 1}</td><td>${s ? esc(s.name) : ''}</td><td class="c">${s ? esc(s.cls || '') + (s.cno ? ' (' + s.cno + ')' : '') : ''}</td>${count.map(() => `<td class="c">${r ? hw(cnt) : ''}</td>`).join('')}${R ? [0, 1, 2, 3, 4].map(c => `<td class="c">${r ? hw(r.s[c]) : ''}</td>`).join('') + `<td class="c">${r ? hw(r.s.reduce((a, b) => a + b, 0)) : ''}</td>` : '<td></td>'}<td class="c">${r ? hw(toolPass(t, r) ? 'ผ่าน' : 'ไม่ผ่าน') : ''}</td></tr>`; }).join('')}</table>
    ${psign('ครูผู้รับผิดชอบ KPI (ผู้ประเมิน)', sample)}</section>`;
  if (R && R.log) h += rows.filter((s, i) => sample ? i === 0 : s || i === 0).map(s => `<section class="pg">${phead(R.log.title, label, sample)}<div class="pl">ชื่อ-สกุล ${s ? '<b>' + esc(s.name) + '</b> ' + esc(s.cls || '') : '......................................................'}</div>
    <table class="pt"><tr>${R.log.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${Array.from({ length: 18 }, (_, i) => {
      const n = !sample ? 0 : t.type === 'hours' ? 4 : 10, on = i < n, hrs = [3, 3, 3, 3];
      const vals = !on ? [] : t.type === 'hours' ? [(6 + i * 7) + ' ม.ค. 70', ['เก็บขยะหน้าเสาธง', 'ทำความสะอาดห้องสมุด', 'กิจกรรม 5ส อาคารเรียน', 'ดูแลสวนหน้าโรงเรียน'][i], hrs[i], 'ครูสมใจ'] : [(4 + i * 2) + ' ม.ค. 70', 'เขตหน้าอาคาร 1', i === 7 ? 'ไม่ทำ' : 'ทำ', 'ครูสมใจ'];
      return `<tr><td class="c">${i + 1}</td>${R.log.cols.slice(1).map((c, j) => `<td class="c">${on ? hw(vals[j]) : ''}</td>`).join('')}</tr>`; }).join('')}</table>
    <div class="pl">รวม ${sample ? hw(t.type === 'hours' ? '12 ชั่วโมง' : '9 ครั้ง จากที่กำหนด 10 ครั้ง (90%)') : '..................................................................'}</div></section>`).join('');
  return h;
}
function showPrint(title, pages) {
  closeQR();
  const box = document.createElement('div'); box.id = 'qrprint';
  box.innerHTML = `<div class="qrbar noprint"><b class="grow">${esc(title)}</b><button class="pri" onclick="print()">🖨️ พิมพ์ / บันทึก PDF</button><button onclick="closeQR()">ปิด</button></div><div class="paper">${pages}</div>`;
  document.body.appendChild(box); document.body.classList.add('qrmode'); box.scrollTop = 0;
}
const linkLabel = L => L.grade ? 'ระดับชั้น ' + L.grade : L.className || '';
function printPre() { const L = T.link; showPrint('แบบประเมิน 9 ข้อ', preSheet(ratedStudents(), linkLabel(L), ROUND_NAME[L.type])); }
function printTools(all) {
  const L = T.link, pick = monTools(L).filter(x => all || x.q.code + ':' + x.ti === T.ptool);
  const pages = pick.map(x => toolSheet(x.q, x.t, ratedStudents().filter(s => sIssue(s) === x.I.k), linkLabel(L))).join('');
  showPrint(all ? 'เครื่องมือ KPI ทั้งหมดของกลุ่มนี้' : 'เครื่องมือ KPI', pages);
}
async function showExample(kind, i) {
  if (!document.getElementById('hw-font')) {   // ฟอนต์ลายมือ โหลดเฉพาะตอนดูตัวอย่าง
    const l = document.createElement('link'); l.id = 'hw-font'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Playpen+Sans+Thai:wght@400;600&display=swap';
    await new Promise(res => { l.onload = l.onerror = res; setTimeout(res, 4000); document.head.appendChild(l); });
  }
  try { await document.fonts.load("16px 'Playpen Sans Thai'", 'ตัวอย่าง123'); } catch (e) { }
  const pages = kind === 'pre' ? preSheet(SAMPLE, 'ม.2 (ข้อมูลสมมติ)', 'ก่อนกิจกรรม', true) : kind === 'subj' ? subjSheet(i, SAMPLE, 'ม.2 (ข้อมูลสมมติ)', true) : (x => toolSheet(x.q, x.t, SAMPLE, 'ม.2 (ข้อมูลสมมติ)', true))(allTools()[i]);
  showPrint('ตัวอย่างการกรอกเครื่องมือ (ชื่อและคะแนนสมมติ)', pages);
}
function printExample() { const [code, ti] = T.ptool.split(':'); showExample('tool', allTools().findIndex(x => x.q.code === code) + +ti); }   // เครื่องมือที่เลือกอยู่

/* ---------- หน้าเครื่องมือของแอดมิน ---------- */
const allTools = () => ISSUES.flatMap(I => I.kpis.flatMap(q => toolsOf(q.code).map(t => ({ I, q, t }))));
function instrumentsHTML() {
  return `<div class="card"><h2 style="margin-top:0">เครื่องมือประเมิน</h2><p class="small">แอดมินสถานศึกษาจัดทำให้ครูใช้ได้ทันที ประเมินบนเว็บหรือพิมพ์ไปใช้บนกระดาษได้ ข้อคำถาม Rubric และเกณฑ์เป็นชุดเดียวกัน ครูเลือกโหมดได้ในลิงก์ของตัวเอง</p>
    <a class="btnlink" href="${TOOL_FILE}" download="เครื่องมือวัด KPI Red Zone.docx">⬇ ดาวน์โหลดไฟล์เครื่องมือ KPI (Word)</a></div>
   <div class="card"><div class="row"><div class="grow"><b>แบบประเมินพฤติกรรมนักเรียน 9 ข้อ</b><div class="small mute">ครูที่ปรึกษา · ประเมินก่อน (ธ.ค.) และหลัง (มี.ค.)</div></div><button class="sm" onclick="showPrint('แบบประเมิน 9 ข้อ',preSheet([],'','ก่อน / หลังกิจกรรม'))">ดู/พิมพ์แบบเปล่า</button><button class="sm ex" onclick="showExample('pre')">ตัวอย่างการกรอกเครื่องมือ</button></div></div>
   ${ISSUES.map(I => `<div class="card issue" style="--ic:${I.color}"><h3>${esc(I.name)}</h3>${allTools().map((x, i) => x.I !== I ? '' : `<div class="linkrow"><div class="grow"><b>KPI ${x.q.code}</b> ${esc(x.t.name)}<div class="small mute">${esc(toolRule(x.t))}${rubricOf(x.t) ? ' · ' + esc(toolUser(rubricOf(x.t))) : ''}</div></div><button class="sm" onclick="printBlank(${i})">ดู/พิมพ์แบบเปล่า</button></div>`).join('')}</div>`).join('')}`;
}
function printBlank(i) { const x = allTools()[i]; showPrint('KPI ' + x.q.code, toolSheet(x.q, x.t, [], '')); }
