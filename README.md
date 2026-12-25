# ระบบวิเคราะห์และติดตาม Redzone โรงเรียนกระดุมทองวิทยา

เว็บแอปไฟล์สถิตบน GitHub Pages ใช้ Firebase (Authentication + Firestore) เป็นฐานข้อมูล

- **โหมดแอดมิน**: เปิดหน้าแรก เข้าสู่ระบบด้วย Google (เฉพาะอีเมลที่อยู่ใน `private/admins`)
  - ขั้นวิเคราะห์เรดโซน: ออกลิงก์ให้ครูประเมิน, แดชบอร์ดสรุป, เลือกกลุ่ม Red Zone (1 คน 1 ประเด็น)
  - ขั้นติดตามเรดโซน: ลิงก์บันทึกหลักฐาน KPI รายเดือน, ตรวจกลางทาง
  - ขั้นประเมินตัดสินเรดโซน: ประเมินหลัง + หลักฐาน KPI, สรุปร้อยละที่ขยับ
  - ตั้งค่า: ชื่อ โลโก้ favicon ปีงบประมาณ เกณฑ์ ทะเบียนนักเรียน ส่งออก/นำเข้า JSON ล้างข้อมูล
- **โหมดผู้ใช้งาน (ครู)**: เปิดลิงก์ `?t=<token>&fy=<ปี>` ที่แอดมินออกให้ ไม่ต้องล็อกอิน
- ครูเลือกได้ในลิงก์: ประเมินบนเว็บ (กดตาม Rubric) หรือแบบกระดาษ (พิมพ์ A4 แล้วกรอกตาราง) ใช้สูตรเดียวกัน (`forms.js`)
- ไฟล์เครื่องมือ KPI: `files/redzone-kpi-tools.docx` (ข้อความ Rubric บนเว็บอยู่ใน `tools.js`)
- ทดลองโดยไม่ต้องมี Firebase: เปิด `index.html?demo=1` (ข้อมูลอยู่ในเบราว์เซอร์)

## ตั้งค่า Firebase
1. สร้างโปรเจกต์ Firebase แล้วเปิด Firestore (asia-southeast1) และ Authentication (Google + Anonymous)
2. เพิ่มโดเมน `<user>.github.io` ใน Authentication → Settings → Authorized domains
3. วาง `firestore.rules` ที่แท็บ Rules แล้ว Publish
4. สร้างเอกสาร `private/admins` ใน Console ฟิลด์ `emails` (array) ใส่อีเมลแอดมิน และเอกสารว่าง `private/adminProbe`
5. ใส่ `firebaseConfig` ที่ตัวแปร `FIREBASE_CONFIG` ใน `core.js`
