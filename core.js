'use strict';
/* =====================================================================
   ระบบวิเคราะห์และติดตาม Redzone โรงเรียนกระดุมทองวิทยา
   core.js = ค่าตั้งต้น ชั้นข้อมูล (Firestore / โหมดสาธิต) การยืนยันตัวตน และสูตรวิเคราะห์
   ===================================================================== */

// วาง firebaseConfig ของโปรเจกต์ Firebase ตรงนี้ (ถ้าเป็น null ระบบจะรันโหมดสาธิตในเบราว์เซอร์)
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBJ3k1GqTCLXMVd2AAt_GeF3LfS_z1OlAE",
  authDomain: "redzone-kradoomthong.firebaseapp.com",
  projectId: "redzone-kradoomthong",
  storageBucket: "redzone-kradoomthong.firebasestorage.app",
  messagingSenderId: "920624098381",
  appId: "1:920624098381:web:be68f16ab9e1ba57368004"
};

const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } }, del: k => { try { localStorage.removeItem(k); } catch (e) { } } };
const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo') || !FIREBASE_CONFIG;
const TOKEN = qs.get('t');           // มีค่า = โหมดผู้ใช้งาน (ครูประเมิน)
const FY_URL = qs.get('fy');

/* ---------- ประเด็น Red Zone และข้อคำถาม ---------- */
const FREQ = [['0', 'แทบไม่เคย'], ['1', 'นาน ๆ ครั้ง'], ['2', 'บ่อยครั้ง'], ['3', 'เป็นประจำ']];
const ISSUES = [
  { k: 'a', name: 'จัดการตนเอง', color: '#0f766e', items: [
      { id: 'a1', t: 'มาเรียนและส่งงานตรงเวลา ปฏิบัติตามระเบียบโรงเรียนได้เอง โดยไม่ต้องถูกตักเตือน', kpi: '1.1.1', ev: 'คะแนนความประพฤติ, การมาสาย' },
      { id: 'a2', t: 'ตั้งเป้าหมายและวางแผนการเรียนของตน และทำตามแผนนั้นได้', kpi: '1.1.2, 1.1.3', ev: 'สมุดแผนการเรียน' },
      { id: 'a3', t: 'ติดตามงานค้างและแก้ 0 ร มส. ของตนให้เสร็จทันกำหนด (ถ้าไม่มีงานค้างเลย ให้ 3)', kpi: '1.1.4', ev: 'รายงาน ร/0/มส.' }],
    kpis: [
      { code: '1.1.1', t: 'วินัยตามระเบียบโรงเรียน', src: 'ระดับจากแบบสรุปคะแนนพฤติกรรม/ความประพฤติ (ครูที่ปรึกษา)', lv: ['ต้องปรับปรุง', 'พอใช้', 'ดี (ผ่าน)', 'ดีมาก'] },
      { code: '1.1.2', t: 'ออกแบบและจัดทำสมุดแผนการเรียนรายบุคคล', src: 'แบบประเมินสมุดแผนการเรียน (เหมาะสม/ไม่เหมาะสม)', lv: ['ยังไม่ทำ', 'ทำแล้วแต่ยังไม่เหมาะสม', 'เหมาะสม (ผ่าน)', 'เหมาะสม ครบทุกส่วน'] },
      { code: '1.1.3', t: 'ปฏิบัติตามสมุดแผนการเรียนได้ตามเป้าหมาย', src: 'แบบประเมินการปฏิบัติตามสมุดแผน', lv: ['ไม่ได้ทำตามแผน', 'ทำได้บางเป้าหมาย', 'บรรลุเป้าส่วนใหญ่ (ผ่าน)', 'บรรลุครบทุกเป้า'] },
      { code: '1.1.4', t: 'ไม่มีผลการเรียน 0 ร มส.', src: 'รายงานจากงานทะเบียน + บันทึกโฮมรูม', lv: ['ติด 3 วิชาขึ้นไป', 'ติด 1–2 วิชา', 'กำลังแก้ เหลือไม่เกิน 1 วิชา', 'ไม่มีเลย (ผ่าน)'] }] },
  { k: 'b', name: 'ทักษะการคิด', color: '#2563eb', items: [
      { id: 'b1', t: 'ตั้งคำถามหรือให้เหตุผลเมื่อรับข้อมูลหรือข่าวสาร ไม่เชื่อตามทันที', kpi: '1.2.1', ev: 'งานวิเคราะห์สื่อ' },
      { id: 'b2', t: 'กล้าแสดงความคิดเห็นของตนในห้องเรียนหรืองานกลุ่ม', kpi: '1.2', ev: 'บันทึกในคาบ' },
      { id: 'b3', t: 'ใช้ AI/อินเทอร์เน็ตช่วยคิด และอธิบายคำตอบด้วยภาษาของตนได้ ไม่ลอกหรือให้ AI ทำแทน', kpi: '1.2.1', ev: 'ชิ้นงาน' }],
    kpis: [
      { code: '1.2.1', t: 'ทักษะการคิดเชิงวิพากษ์ต่อข่าวสารและสื่อออนไลน์', src: 'แบบประเมินทักษะการคิดเชิงวิพากษ์ (ชิ้นงานอ่านวิเคราะห์/โต้วาที/แสดงความเห็นต่อสื่อ)', lv: ['ปรับปรุง', 'พอใช้', 'ดี (ผ่าน)', 'ดีมาก'] }] },
  { k: 'c', name: 'จิตอาสา', color: '#db2777', items: [
      { id: 'c1', t: 'เข้าร่วมกิจกรรมจิตอาสาหรือสาธารณะประโยชน์ด้วยความสมัครใจ', kpi: '1.3.1', ev: 'ชั่วโมงจิตอาสา' },
      { id: 'c2', t: 'ทำเวรเขตพื้นที่และรักษาความสะอาดตามที่ได้รับมอบหมายอย่างสม่ำเสมอ', kpi: '1.3.2', ev: 'บันทึกเวร' },
      { id: 'c3', t: 'ช่วยเหลือเพื่อน ครู หรือส่วนรวมด้วยตนเอง โดยไม่ต้องร้องขอ', kpi: '1.3', ev: 'ข้อสังเกตครู' }],
    kpis: [
      { code: '1.3.1', t: 'ชั่วโมงจิตอาสาสะสมในภาคเรียน', src: 'แบบบันทึกกิจกรรมสาธารณะประโยชน์/สภานักเรียน/นศท. (รวมทุกแหล่ง)', lv: ['0 ชม.', '1–4 ชม.', '5–9 ชม.', '10 ชม. ขึ้นไป (ผ่าน)'] },
      { code: '1.3.2', t: 'ทำเวรรักษาความสะอาดพื้นที่ส่วนรวมตามที่กำหนด', src: 'แบบบันทึกดูแลเขตพื้นที่ + กิจกรรม 5ส', lv: ['ต่ำกว่าครึ่งหนึ่ง', '50–79%', '80–99%', 'ครบ 100% (ผ่าน)'] }] }
];
const IK = ISSUES.map(i => i.k);
const ISS = Object.fromEntries(ISSUES.map(i => [i.k, i]));
/* ---------- เครื่องมือวัด KPI: ใช้เครื่องมือเดิมในไฟล์ DE (สไลด์ 41-43) ระบบรับตัวเลขจากใบคะแนน/แบบบันทึก แล้วตัดสิน ผ่าน/ไม่ผ่าน รายคน ----------
   ชนิด (type): level = เลือกผลตามที่เครื่องมือให้ (labels "ชื่อ=ผ่าน/ไม่ผ่าน" คั่นด้วย ,) · score = คะแนนที่ได้/คะแนนเต็ม (pass = % ที่ถือว่าผ่าน)
   count0 = ผ่านเมื่อเป็น 0 (เช่น 0 ร มส.) · hours = ชั่วโมงสะสม (pass = ชั่วโมงเป้าหมาย, รวมจากแบบสังเกตในระบบ) · ratio = ครั้งที่ทำ/ครั้งที่กำหนด (pass = % ที่ถือว่าผ่าน)
   main = เครื่องมือหลัก: KPI ผ่านเมื่อผ่านทุกเครื่องมือหลักที่กรอก (ถ้าไม่มีกรอกตัวหลักเลย ใช้ตัวเสริม) · ตั้งค่าได้ที่ ตั้งค่า > เครื่องมือ KPI
   ผลของกลุ่ม = ร้อยละของนักเรียน Red Zone ที่ผ่าน (ตรงกับคำบรรยาย KPI ใน DE) */
const TOOL_TYPE = { level: 'เลือกผลตามเครื่องมือ (ระดับ/เหมาะสม)', score: 'คะแนนที่ได้/คะแนนเต็ม', count0: 'นับจำนวน (ผ่านเมื่อเป็น 0)', hours: 'ชั่วโมงสะสมจากแบบบันทึก', ratio: 'ครั้งที่ทำ/ครั้งที่กำหนด' };
const DEF_TOOLS = {   // ตรงกับไฟล์ "เครื่องมือวัด KPI Red Zone.docx" (เครื่องมือที่ 1–8 · Rubric 5 เกณฑ์ × 4 ระดับ = เต็ม 20)
  '1.1.1': [{ name: 'เครื่องมือที่ 1 แบบประเมินความมีวินัยตามระเบียบ (นับจากแบบบันทึกคะแนนพฤติกรรม/ความประพฤติ)', type: 'level', labels: 'ปรับปรุง (5–9)=ไม่ผ่าน, พอใช้ (10–13)=ไม่ผ่าน, ดี (14–17)=ผ่าน, ดีมาก (18–20)=ผ่าน', main: true, owner: 'นายเดชา วงศ์เจริญ', when: 'สรุปทุกเดือน' }],
  '1.1.2': [{ name: 'เครื่องมือที่ 2 แบบประเมินการออกแบบและจัดทำสมุดแผนการเรียนรายบุคคล', type: 'level', labels: 'ยังไม่ทำ/ไม่ส่ง=ไม่ผ่าน, ไม่เหมาะสม (ต่ำกว่า 14)=ไม่ผ่าน, เหมาะสม (14–20)=ผ่าน', main: true, owner: 'นางสาวยุพา ทองคำ', when: 'หลังนักเรียนส่งสมุดแผน' }],
  '1.1.3': [{ name: 'เครื่องมือที่ 3 แบบประเมินการปฏิบัติตามสมุดแผนการเรียนรายบุคคล', type: 'score', max: 20, pass: 70, main: true, owner: 'นางสาวยุพา ทองคำ', when: 'ทุกเดือน' }],
  '1.1.4': [{ name: 'เครื่องมือที่ 4 แบบติดตามผลการเรียน 0 ร มส. (ข้อมูลงานทะเบียน/วัดผล) *เพิ่มเพราะ DE ยังไม่ระบุเครื่องมือ', type: 'count0', main: true, owner: 'นางสาวยุพา ทองคำ', when: 'สิ้นภาคเรียน/ปลายทาง' }],
  '1.2.1': [{ name: 'เครื่องมือที่ 5 แบบประเมินทักษะการคิดเชิงวิพากษ์ต่อข่าวสารและสื่อออนไลน์ (8 กลุ่มสาระ)', type: 'score', max: 20, pass: 70, main: true, owner: 'นายนนทพัทธ์ หิรัญเรือง', when: '' },
            { name: 'เครื่องมือที่ 6 แบบประเมินทักษะการเขียนบทร้อยกรอง (หลักฐานเสริม)', type: 'score', max: 20, pass: 70, main: false, owner: 'นายนนทพัทธ์ หิรัญเรือง', when: '' }],
  '1.3.1': [{ name: 'เครื่องมือที่ 7 แบบบันทึกและสรุปผลการเข้าร่วมกิจกรรมสาธารณประโยชน์ (จิตอาสา)', type: 'hours', pass: 10, main: true, owner: 'นายอาจหาญ วิริยโกศล', when: 'สะสมทั้งภาคเรียน' }],
  '1.3.2': [{ name: 'เครื่องมือที่ 8 แบบบันทึกและสรุปผลการเข้าร่วมกิจกรรมดูแลเขตพื้นที่และกิจกรรม 5ส', type: 'ratio', pass: 80, main: true, owner: 'นายอาจหาญ วิริยโกศล', when: 'ทุกเดือน' }]
};
/* ---------- ช่องชื่อครู: เลือกจากรายชื่อ หรือ "อื่น ๆ" แล้วพิมพ์เอง ----------
   ค่าจริงอยู่ในช่อง input (id ที่ส่งมา) · set = คำสั่งที่รับชื่อในตัวแปร v */
const nameKey = s => String(s || '').trim().replace(/^(ครู|นางสาว|นาง|นาย)\s*/, '');
function namePick(val, set = '', id = '', first = []) {
  const all = (S.cfg.teachers || []).map(t => t.name), list = [...first.filter(n => all.includes(n)), ...all.filter(n => !first.includes(n))];
  const hit = val ? list.find(n => nameKey(n) === nameKey(val)) : '', other = !!val && !hit;
  return `<span class="npick"><select onchange="{const v=npSel(this);${set}}"><option value="">— เลือกครู —</option>${list.map(n => `<option value="${esc(n)}" ${n === hit ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="__other" ${other ? 'selected' : ''}>อื่น ๆ (พิมพ์ชื่อเอง)</option></select><input class="npin" ${id ? `id="${id}"` : ''} value="${esc(hit || val || '')}" placeholder="พิมพ์ชื่อ-สกุล" style="${other ? '' : 'display:none'}" oninput="{const v=this.value;${set}}"></span>`;
}
function npSel(sel) {
  const inp = sel.nextElementSibling, other = sel.value === '__other';
  inp.value = other ? '' : sel.value; inp.style.display = other ? '' : 'none'; if (other) inp.focus();
  return inp.value;
}
function npFocus(id) { const i = $('#' + id); if (i) (i.style.display === 'none' ? i.previousElementSibling : i).focus(); }
const nOK = x => x !== '' && x != null && !isNaN(+x);
const defPass = t => t.type === 'hours' ? 10 : t.type === 'ratio' ? 80 : 70;
function lvLabels(t) { const raw = String(t.labels || '').split(',').map(x => x.trim()).filter(Boolean), n = raw.length;
  return raw.map((x, i) => { const m = x.match(/^(.*?)\s*=\s*(ผ่าน|ไม่ผ่าน|[0-3])$/); return m ? { t: m[1], ok: m[2] === 'ผ่าน' || (/[0-3]/.test(m[2]) && +m[2] >= 2) } : { t: x, ok: i >= n / 2 }; }); }
function toolRule(t) {
  const p = +t.pass || defPass(t);
  if (t.type === 'level') return 'ผ่าน: ' + lvLabels(t).filter(x => x.ok).map(x => x.t).join(', ');
  if (t.type === 'score') return `ผ่านเมื่อได้ ${p}% ของคะแนนเต็มขึ้นไป`;
  if (t.type === 'count0') return 'ผ่านเมื่อเป็น 0';
  if (t.type === 'hours') return `ผ่านเมื่อรวม ${p} ชั่วโมงขึ้นไป`;
  if (t.type === 'ratio') return `ผ่านเมื่อทำได้ ${p}% ของครั้งที่กำหนดขึ้นไป`;
  return '';
}
function toolPass(t, r) {   // 1 = ผ่าน, 0 = ไม่ผ่าน, null = ยังไม่กรอก
  r = r || {}; const p = +t.pass || defPass(t);
  if (t.type === 'level') { if (!nOK(r.l)) return null; const L = lvLabels(t)[+r.l]; return L ? (L.ok ? 1 : 0) : null; }
  if (t.type === 'score') { const m = nOK(r.m) ? +r.m : +t.max; if (!nOK(r.g) || !m) return null; return 100 * +r.g / m >= p ? 1 : 0; }
  if (t.type === 'count0') return !nOK(r.n) ? null : +r.n === 0 ? 1 : 0;
  if (t.type === 'hours') { if (!nOK(r.x)) return null; return +r.x >= p ? 1 : 0; }
  if (t.type === 'ratio') { if (!nOK(r.d) || !nOK(r.k) || !+r.d) return null; return 100 * +r.k / +r.d >= p ? 1 : 0; }
  return null;
}
const toolsOf = code => {   // เก็บใน settings เป็น kpiTools.k111 (ไม่มีจุดในชื่อฟิลด์)
  const def = DEF_TOOLS[code] || [], saved = (S.cfg.kpiTools || {})['k' + code.replace(/\./g, '')];
  return saved ? saved.map(t => t.owner ? t : Object.assign({}, t, { owner: (def[0] || {}).owner || '' })) : def;   // ช่องผู้รับผิดชอบที่ว่าง ใช้ค่าเริ่มต้น
};
const kk = code => 'k' + code.replace(/\./g, '');   // คีย์เก็บค่าดิบของแต่ละ KPI เช่น k111 → { t0: {...}, t1: {...} }
function kpiPass(code, raw) {
  const got = toolsOf(code).map((t, i) => ({ main: t.main !== false, p: toolPass(t, (raw || {})['t' + i]) })).filter(x => x.p != null);
  if (!got.length) return null; const use = got.some(x => x.main) ? got.filter(x => x.main) : got;
  return use.every(x => x.p === 1) ? 1 : 0;
}
const kpiPasses = (issue, v) => ISS[issue].kpis.map(q => kpiPass(q.code, (v || {})[kk(q.code)]));   // ต่อ KPI: 1 ผ่าน / 0 ไม่ผ่าน / null
const ROUND_NAME = { pre: 'ประเมินก่อน (คัดกรอง)', mid: 'ตรวจกลางทาง', post: 'ประเมินหลังกิจกรรม', mon: 'บันทึกติดตามรายเดือน' };
const ZN = { g: 'เขียว', y: 'เหลือง', r: 'แดง' }, ZR = { r: 0, y: 1, g: 2 };
const MONTHS = ['2026-12', '2027-01', '2027-02', 'final'];   // มี.ค. คือรอบสรุปปลายทาง
const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const monthLabel = m => m === 'final' ? 'สรุปปลายทาง (มี.ค.)' : TH_M[+m.slice(5) - 1] + ' ' + (+m.slice(0, 4) + 543);

const DEF = {
  schoolName: 'โรงเรียนกระดุมทองวิทยา', appTitle: 'ระบบวิเคราะห์และติดตาม Redzone', fy: 2570, years: [2570],
  cut: { red: 3, yellow: 6 },      // ผลรวม 0-9 ต่อประเด็น: แดง ≤ red, เหลือง ≤ yellow, นอกนั้นเขียว
  need: 50,                        // นักเรียนต้องผ่าน KPI ของประเด็นตนเองอย่างน้อยกี่ % (50 = อย่างน้อยครึ่งหนึ่ง)
  cap: 10,                         // จำนวนกลุ่มแดงสูงสุดต่อประเด็น (ใช้ตอนเลือกอัตโนมัติ)
  owners: { a: 'นายเดชา วงศ์เจริญ · นางสาวยุพา ทองคำ', b: 'นายนนทพัทธ์ หิรัญเรือง', c: 'นายอาจหาญ วิริยโกศล' },
  // รายชื่อครูเริ่มต้น (ชื่อ ชื่อเรียก ตำแหน่ง เท่านั้น) แก้ได้ที่ ตั้งค่า > ครู
  teachers: [
    { name: 'นางสุนิสา ใจใหญ่', nick: 'ผอ.หน่อย', pos: 'ผู้อำนวยการโรงเรียน' },
    { name: 'นางสุคันทร บาอินทร์', nick: 'รองสุ', pos: 'รองผู้อำนวยการโรงเรียน' },
    { name: 'นายวิทยา ใหม่คามิ', nick: 'ครูวิท', pos: 'ครู' },
    { name: 'นางสาววิไลจิตร จันแจ้ง', nick: 'ครูตั๋น', pos: 'ครู' },
    { name: 'นายเดชา วงศ์เจริญ', nick: 'ครูเด', pos: 'ครู' },
    { name: 'นางสาวสุพัฒตา ศรีเมือง', nick: 'ครูพัฒตา', pos: 'ครู' },
    { name: 'นายอาจหาญ วิริยโกศล', nick: 'ครูเน', pos: 'ครู' },
    { name: 'นายไกรสร จันทวี', nick: 'ครูไกรสร', pos: 'ครู' },
    { name: 'นางสาวยุพา ทองคำ', nick: 'ครูยุ', pos: 'ครู' },
    { name: 'นางสาวกานต์มณี แก้วพวง', nick: 'ครูกานต์', pos: 'ครู' },
    { name: 'นางสาวรัตนา สีฟ้า', nick: 'ครูแต้ว', pos: 'ครู' },
    { name: 'นางสาวณิชารีย์ คำศรีทา', nick: 'ครูอัญ', pos: 'ครู' },
    { name: 'นายนนทพัทธ์ หิรัญเรือง', nick: 'ครูนนท์', pos: 'ครู' },
    { name: 'นางสาวปริมปภาพร บาอินทร์', nick: 'ครูปริม', pos: 'ครูอัตราจ้าง' },
    { name: 'นายต้นกล้า เพชรเลื่อน', nick: 'ครูต้นกล้า', pos: 'ครูอัตราจ้าง' }
  ],
  logo: '', fav: '', touch: '',
  kpiTools: null                 // null = ใช้ DEF_TOOLS
};

/* ---------- ตัวช่วย ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = n => { const a = new Uint8Array(n || 12); crypto.getRandomValues(a); return Array.from(a, x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join(''); };
const slug = s => String(s).trim().replace(/\s+/g, '').replace(/[\/#?.\[\]*]/g, '-');
/* ---------- แจ้งเตือนแบบ sweet alert + แอนิเมชันโหลด ---------- */
const SW_ICON = {
  success: '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg>',
  warning: '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M26 14v15M26 36v1"/></svg>',
  error: '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M18 18l16 16M34 18L18 34"/></svg>',
  question: '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M20 20a6 6 0 1 1 8 5.6c-1.4.6-2 1.6-2 3V31M26 37v1"/></svg>',
  info: '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M26 23v14M26 15v1"/></svg>'
};
function swal(o) {   // o: {icon,title,html,confirm,cancel,danger}
  return new Promise(res => {
    const w = document.createElement('div'); w.className = 'swal-wrap';
    w.innerHTML = `<div class="swal-box" role="dialog" aria-modal="true"><div class="swal-ic ${o.icon || 'info'}">${SW_ICON[o.icon || 'info']}</div>${o.title ? `<h3>${o.title}</h3>` : ''}${o.html ? `<div class="swal-body">${o.html}</div>` : ''}<div class="swal-btns">${o.cancel ? `<button class="ghost" data-v="0">${o.cancel}</button>` : ''}<button class="${o.danger ? 'dng' : 'pri'}" data-v="1">${o.confirm || 'ตกลง'}</button></div></div>`;
    const done = v => { w.classList.add('out'); setTimeout(() => w.remove(), 160); document.removeEventListener('keydown', kd); res(v); };
    const kd = e => { if (e.key === 'Escape') done(false); if (e.key === 'Enter') done(true); };
    w.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) done(b.dataset.v === '1'); else if (e.target === w && o.cancel) done(false); });
    document.addEventListener('keydown', kd); document.body.appendChild(w); setTimeout(() => { const b = w.querySelector('button[data-v="1"]'); b && b.focus(); }, 30);
  });
}
const TOAST_BAD = /^(ไม่|ยังไม่|กรุณา|ใส่|บันทึกไม่|ลบไม่|โหลด.*ไม่|คัดลอกอัตโนมัติไม่|บัญชีนี้ยังไม่|ย้ายได้เฉพาะ|ไฟล์|รูปแบบ)/;
let _tq = null;
function toast(m, icon) {
  m = String(m || ''); icon = icon || (/ไม่สำเร็จ|ผิดพลาด|error/i.test(m) ? 'error' : TOAST_BAD.test(m) ? 'warning' : /อีกครั้งเพื่อยืนยัน|รอสักครู่|กำลัง/.test(m) ? 'info' : 'success');
  if (icon === 'error' || icon === 'warning') { swal({ icon, title: icon === 'error' ? 'เกิดข้อผิดพลาด' : 'แจ้งเตือน', html: esc(m) }); return; }
  let box = document.querySelector('.swal-toasts'); if (!box) { box = document.createElement('div'); box.className = 'swal-toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'swal-toast ' + icon; t.innerHTML = `<span class="swal-ic sm ${icon}">${SW_ICON[icon]}</span><span>${esc(m.replace(/\s*✓$/, ''))}</span><i></i>`;
  box.appendChild(t); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 250); }, 2400);
}
const LOAD = { n: 0, t: null, w: false };
function loadingOn(write) { LOAD.n++; LOAD.w = LOAD.w || write; if (LOAD.t || document.querySelector('.rz-loader')) return; LOAD.t = setTimeout(() => { LOAD.t = null; if (LOAD.n <= 0) return; const d = document.createElement('div'); d.className = 'rz-loader'; d.innerHTML = `<div class="rz-ld-box"><div class="rz-spin"><i></i><i></i><i></i></div><div class="rz-ld-t">${LOAD.w ? 'กำลังบันทึก…' : 'กำลังโหลดข้อมูล…'}</div></div>`; document.body.appendChild(d); }, 220); }
function loadingOff() { LOAD.n = Math.max(0, LOAD.n - 1); if (LOAD.n) return; LOAD.w = false; clearTimeout(LOAD.t); LOAD.t = null; const d = document.querySelector('.rz-loader'); if (d) { d.classList.add('out'); setTimeout(() => d.remove(), 180); } }
function withLoading(db) {   // ทุกคำสั่งอ่าน/เขียนฐานข้อมูลแสดงแอนิเมชันโหลด (ขึ้นเมื่อนานกว่า 0.2 วินาที)
  const o = {}; Object.keys(db).forEach(k => { o[k] = async (...a) => { loadingOn(k !== 'get' && k !== 'list'); try { return await db[k](...a); } finally { loadingOff(); } }; }); return o;
}
const pct = (a, b) => b ? (100 * a / b).toFixed(1).replace(/\.0$/, '') : '0';
const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
const csvCell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
const toCSV = rows => '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');

/* ---------- ชั้นข้อมูล ---------- */
function demoDB() {
  const K = 'rz_demo_v1';
  const load = () => { if (window._rzmem) return window._rzmem; try { return JSON.parse(LS.get(K) || '{}'); } catch (e) { return {}; } };
  const save = m => { window._rzmem = m; LS.set(K, JSON.stringify(m)); };
  const parent = p => p.slice(0, p.lastIndexOf('/'));
  return {
    async get(p) { const m = load(); return m[p] ? JSON.parse(JSON.stringify(m[p])) : null; },
    async set(p, o) { const m = load(); m[p] = Object.assign(m[p] || {}, JSON.parse(JSON.stringify(o))); save(m); },
    async put(p, o) { const m = load(); m[p] = JSON.parse(JSON.stringify(o)); save(m); },
    async list(c, w) { const m = load(); return Object.keys(m).filter(k => parent(k) === c).map(k => Object.assign({ id: k.slice(c.length + 1) }, JSON.parse(JSON.stringify(m[k])))).filter(d => !w || d[w[0]] === w[1]); },
    async del(p) { const m = load(); delete m[p]; save(m); },
    async batch(ops) { const m = load(); ops.forEach(x => { if (x.op === 'del') delete m[x.p]; else m[x.p] = x.replace ? JSON.parse(JSON.stringify(x.o)) : Object.assign(m[x.p] || {}, JSON.parse(JSON.stringify(x.o))); }); save(m); }
  };
}
function fsDB() {
  const db = firebase.firestore();
  return {
    async get(p) { const s = await db.doc(p).get(); return s.exists ? s.data() : null; },
    async set(p, o) { await db.doc(p).set(o, { merge: true }); },
    async put(p, o) { await db.doc(p).set(o); },
    async list(c, w) { let q = db.collection(c); if (w) q = q.where(w[0], '==', w[1]); const s = await q.get(); return s.docs.map(d => Object.assign({ id: d.id }, d.data())); },
    async del(p) { await db.doc(p).delete(); },
    async batch(ops) { for (let i = 0; i < ops.length; i += 400) { const b = db.batch(); ops.slice(i, i + 400).forEach(x => { const r = db.doc(x.p); if (x.op === 'del') b.delete(r); else b.set(r, x.o, x.replace ? {} : { merge: true }); }); await b.commit(); } }
  };
}
let D = null;
const A = { user: null, isAdmin: false, ready: false, err: '' };

async function authInit() {
  if (DEMO) {
    D = withLoading(demoDB()); A.isAdmin = LS.get('rz_demo_admin') === '1' || qs.has('admin'); A.ready = true; return;
  }
  if (typeof firebase === 'undefined') { A.err = 'โหลด Firebase SDK ไม่สำเร็จ ตรวจสอบอินเทอร์เน็ต'; A.ready = true; return; }
  firebase.initializeApp(FIREBASE_CONFIG);
  D = withLoading(fsDB());
  await new Promise(res => {
    firebase.auth().onAuthStateChanged(async u => {
      A.user = u; A.isAdmin = false;
      if (u && !u.isAnonymous) { try { await D.get('private/adminProbe'); A.isAdmin = true; } catch (e) { A.isAdmin = false; } }
      if (!u && TOKEN) { try { await firebase.auth().signInAnonymously(); return; } catch (e) { A.err = 'เปิดการเข้าสู่ระบบแบบไม่ระบุตัวตน (Anonymous) ใน Firebase ก่อน'; } }
      A.ready = true; res(); if (typeof render === 'function' && window._rendered) render();
    });
  });
}
async function adminLogin() {
  if (DEMO) { LS.set('rz_demo_admin', '1'); A.isAdmin = true; await boot(); return; }
  try {
    const r = await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()); A.user = r.user; A.isAdmin = false;
    try { await D.get('private/adminProbe'); A.isAdmin = true; } catch (e) { toast('บัญชีนี้ยังไม่ได้รับสิทธิ์แอดมิน'); }
    await load(); render();
  } catch (e) { toast('เข้าสู่ระบบไม่สำเร็จ: ' + (e.code || e.message)); }
}
async function adminLogout() {
  if (DEMO) { LS.del('rz_demo_admin'); A.isAdmin = false; render(); return; }
  await firebase.auth().signOut(); location.href = location.pathname;
}

/* ---------- สถานะข้อมูล ---------- */
const S = { cfg: Object.assign({}, DEF), fy: DEF.fy, students: [], classes: [], links: [], ratings: {}, cohort: {}, logs: {}, obs: [], subj: [], tab: 'home', sub: '', asUser: false, loaded: false };
const P = c => 'fy/' + S.fy + '/' + c;

async function loadSettings() {
  const s = await D.get('settings/main');
  S.cfg = Object.assign({}, DEF, s || {}, { cut: Object.assign({}, DEF.cut, (s || {}).cut), owners: Object.assign({}, DEF.owners, (s || {}).owners) });
  const fy = +FY_URL || +LS.get('rz_fy') || S.cfg.fy;
  S.fy = fy;
  if (!S.cfg.years.includes(fy)) S.cfg.years = [...S.cfg.years, fy].sort();
}
async function loadAll() {
  const [st, cl, li, ra, co, lo, ob] = await Promise.all(['students', 'classes', 'links', 'ratings', 'cohort', 'logs', 'obs'].map(c => D.list(P(c))));
  try { S.subj = await D.list(P('subj')); } catch (e) { S.subj = []; }
  S.students = st.sort((a, b) => a.classId.localeCompare(b.classId) || (a.no - b.no));
  S.classes = cl.sort((a, b) => a.name.localeCompare(b.name, 'th', { numeric: true }));
  S.links = li.sort((a, b) => (b.at || 0) - (a.at || 0));
  S.ratings = Object.fromEntries(ra.map(r => [r.id, r]));
  S.cohort = Object.fromEntries(co.map(r => [r.id, r]));
  S.logs = Object.fromEntries(lo.map(r => [r.id, r]));
  S.obs = ob.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  S.loaded = true;
}

/* ---------- สูตรวิเคราะห์ ---------- */
function sums(r) {
  if (!r || !r.items) return null; const o = {};
  for (const I of ISSUES) { const v = I.items.map(it => r.items[it.id]); if (v.some(x => x == null)) return null; o[I.k] = v.reduce((a, b) => a + b, 0); }
  return o;
}
const zoneOf = (sum, cut) => sum <= cut.red ? 'r' : sum <= cut.yellow ? 'y' : 'g';
function assignIssue(sc, concern, cut) {
  const reds = IK.filter(k => zoneOf(sc[k], cut) === 'r');
  if (!reds.length) return { reds, issue: null, why: '' };
  if (reds.length === 1) return { reds, issue: reds[0], why: 'แดงประเด็นเดียว' };
  if (concern && reds.includes(concern)) return { reds, issue: concern, why: 'ตามที่ครูห่วงที่สุด' };
  const m = Math.min(...reds.map(k => sc[k]));
  return { reds, issue: reds.find(k => sc[k] === m), why: 'คะแนนต่ำสุด' };
}
function analyzeRound(round) {
  const cut = S.cfg.cut;
  return S.students.map(st => {
    const r = S.ratings[round + '_' + st.id], sc = sums(r);
    const z = sc ? Object.fromEntries(IK.map(k => [k, zoneOf(sc[k], cut)])) : null;
    const as = sc ? assignIssue(sc, r.concern, cut) : null;
    return { st, r, sc, z, reds: as ? as.reds : [], issue: as ? as.issue : null, why: as ? as.why : '', concern: r ? r.concern : '' };
  });
}
function kpiOf(sid) {   // ต่อ KPI ใช้ผลล่าสุดที่มีของนักเรียน (เดือน 'final' มาก่อน ถ้าไม่มีใช้เดือนล่าสุดที่มีผล) · k = [1 ผ่าน / 0 ไม่ผ่าน / null ยังไม่มีผล]
  const mine = Object.values(S.logs).filter(l => l.sid === sid && Array.isArray(l.k)).sort((a, b) => a.month.localeCompare(b.month));   // 'final' เรียงท้ายสุดเอง
  if (!mine.length) return null;
  const n = Math.max(...mine.map(l => l.k.length)), k = [];
  for (let i = 0; i < n; i++) { let x = null; for (let j = mine.length - 1; j >= 0; j--) { const y = mine[j].k[i]; if (y === 0 || y === 1) { x = y; break; } } k.push(x); }
  if (k.every(x => x == null)) return null;
  const p = k.filter(x => x === 1).length;
  return { p, n, k, have: k.filter(x => x != null).length, ok: n > 0 && 100 * p / n >= (S.cfg.need == null ? 50 : S.cfg.need), month: mine[mine.length - 1].month };
}
const kpiCell = kp => kp ? `<span class="chip ${kp.ok ? 'g' : 'r'}">${kp.ok ? '✓' : '✗'} ผ่าน ${kp.p}/${kp.n}</span>` : '-';
function judge() {
  const cfg = S.cfg, cut = cfg.cut;
  return Object.values(S.cohort).map(c => {
    const st = S.students.find(s => s.id === c.sid || s.id === c.id) || { id: c.id, name: c.name, classId: c.classId, no: c.no };
    const k = c.issue, pre = c.pre ? c.pre[k] : null;
    const post = sums(S.ratings['post_' + st.id]); const po = post ? post[k] : null;
    const kp = kpiOf(st.id);
    const zPre = pre == null ? null : zoneOf(pre, cut), zPost = po == null ? null : zoneOf(po, cut);
    const moved = zPre && zPost ? ZR[zPost] > ZR[zPre] : null;   // ขยับ = โซนดีขึ้นอย่างน้อย 1 ขั้น (เลิกเงื่อนไขคะแนนเพิ่มแล้ว)
    const declined = zPre && zPost ? ZR[zPost] < ZR[zPre] : null;
    const confirmed = moved && kp ? kp.ok : null;
    let status = 'wait';
    if (po != null) status = moved ? (kp ? (confirmed ? 'ok' : 'review') : 'nokpi') : (declined ? 'down' : 'same');
    return { c, st, k, pre, po, kp, zPre, zPost, zF: zPost, moved, declined, confirmed, status, gain: po != null && pre != null ? po - pre : null };
  });
}
// ร้อยละนักเรียน Red Zone ที่ผ่านแต่ละ KPI (ใช้หลักฐานล่าสุดของแต่ละคน)
function kpiGroup() {
  return ISSUES.map(I => { const cs = Object.values(S.cohort).filter(c => c.issue === I.k), ks = cs.map(c => kpiOf(c.sid));
    return { I, n: cs.length, rows: I.kpis.map((q, i) => { const have = ks.filter(x => x && x.k[i] != null); return { q, m: have.length, p: have.filter(x => x.k[i] === 1).length }; }), ok: ks.filter(x => x && x.ok).length }; });
}
const STATUS = { ok: ['สำเร็จ', 'g'], review: ['รอทบทวน (โซนดีขึ้น แต่ KPI ไม่ถึง)', 'y'], nokpi: ['โซนดีขึ้น รอหลักฐาน KPI', 'b'], same: ['คงที่', 'r'], down: ['ลดลง', 'r'], wait: ['รอประเมินหลัง', 'n'] };

/* ---------- แบรนด์ (โลโก้/ไอคอน) ---------- */
function applyBrand() {
  const c = S.cfg;
  document.title = c.appTitle + ' · ' + c.schoolName;
  const set = (sel, href) => { document.querySelectorAll(sel).forEach(l => l.setAttribute('href', href)); };
  if (c.fav) { set('link[rel=icon]', c.fav); }
  if (c.touch || c.logo) set('link[rel=apple-touch-icon]', c.touch || c.logo);
}
const logoSrc = () => S.cfg.logo || 'logo.png';
function imgToDataURL(file, max) {
  return new Promise((res, rej) => {
    const fr = new FileReader(); fr.onerror = rej;
    fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => {
      const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); };
      im.src = fr.result; };
    fr.readAsDataURL(file);
  });
}
function resizeDataURL(src, size) {
  return new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); const r = Math.min(size / im.width, size / im.height); x.drawImage(im, (size - im.width * r) / 2, (size - im.height * r) / 2, im.width * r, im.height * r); res(c.toDataURL('image/png')); }; im.src = src; });
}
