#!/usr/bin/env python3
"""
สร้างข้อมูลจำลอง (demo seed) สำหรับระบบรายงานหน้างาน UP Steel

ผลลัพธ์: seed_demo.sql  (รันซ้ำได้ — ลบข้อมูลจำลองชุดเดิมก่อนทุกครั้ง)

ข้อมูลทั้งหมด "อิงวันที่ตอนโหลด" — วันที่ใน SQL เขียนเป็น "วันนี้ - N วัน"
ไม่ว่าจะโหลดวันไหน ข้อมูลจะเป็น 2 เดือนย้อนหลังจากวันนั้นเสมอ

รัน:  python3 generate_seed.py            → seed_demo.sql
      python3 generate_seed.py --seed 7   → สุ่มชุดอื่น
"""
import argparse
import json
import random
import uuid

# ---------------------------------------------------------------------------
# ตัวระบุข้อมูลจำลอง: UUID ทุกตัวขึ้นต้นด้วย 5eed000X- (ใช้ลบทิ้งภายหลัง)
#   5eed0000 = sales_reps   5eed0001 = sites      5eed0002 = site_reports
#   5eed0003 = media_files  5eed0004 = contacts
# ---------------------------------------------------------------------------
PFX = {"rep": "5eed0000", "site": "5eed0001", "report": "5eed0002", "media": "5eed0003", "contact": "5eed0004"}
_counters = {k: 0 for k in PFX}


def new_id(kind: str) -> str:
    _counters[kind] += 1
    n = _counters[kind]
    return f"{PFX[kind]}-0000-4000-8000-{n:012d}"


DAYS_BACK = 61  # ~2 เดือน

STAGES = ["เริ่มก่อสร้าง", "กำลังสร้าง", "ใกล้เสร็จ", "รอตัดสินใจ", "เสนอราคาแล้ว"]
DECISION_MAKERS = ["เจ้าของ", "ผู้รับเหมา", "วิศวกร", "สถาปนิก", "อื่นๆ"]
DM_WEIGHTS = [50, 30, 10, 5, 5]
LOST_REASONS = ["ราคาสูง", "ส่งช้า", "ใช้คู่แข่ง", "เปลี่ยนใจ", "อื่นๆ"]
LOST_WEIGHTS = [35, 15, 28, 12, 10]
# ชื่อร้านคู่แข่ง — ชื่อสมมติทั้งหมด
COMPETITORS = ["ร้านเจริญชัยค้าเหล็ก", "หจก.ทวีวัสดุ", "ร้านเฮงเฮงสตีล", "ห้างวัสดุก่อสร้างในเมือง", "ร้านโชคดีวัสดุ"]
COMP_WEIGHTS = [30, 25, 20, 15, 10]

# อำเภอ → ตำบล (พิกัดกลางโดยประมาณ) — จ.นครราชสีมา
AREAS = {
    "เมืองนครราชสีมา": [("ในเมือง", 14.9736, 102.0978), ("โพธิ์กลาง", 14.9500, 102.1300), ("หนองไผ่ล้อม", 14.9550, 102.0800),
                       ("หัวทะเล", 14.9600, 102.1250), ("บ้านเกาะ", 15.0100, 102.1200), ("จอหอ", 15.0400, 102.1400),
                       ("สุรนารี", 14.9050, 102.0600), ("หมื่นไวย", 15.0000, 102.0750), ("ปรุใหญ่", 15.0000, 102.0400),
                       ("โคกกรวด", 14.9450, 101.9900), ("มะเริง", 14.9400, 102.1700), ("หนองระเวียง", 14.8900, 102.1500)],
    "ขามทะเลสอ": [("ขามทะเลสอ", 14.9580, 101.9500), ("พันดุง", 14.9300, 101.9300), ("โป่งแดง", 14.9900, 101.9600)],
    "โนนสูง": [("โนนสูง", 15.1830, 102.2560), ("ใหม่", 15.1500, 102.2300), ("ธารปราสาท", 15.2300, 102.2600), ("ด่านคล้า", 15.1200, 102.2900)],
    "จักราช": [("จักราช", 15.0640, 102.4570), ("ทองหลาง", 15.0300, 102.4200)],
    "ปักธงชัย": [("เมืองปัก", 14.7220, 102.0200), ("ตะคุ", 14.7600, 102.0500), ("ธงชัยเหนือ", 14.7000, 102.0000)],
    "โชคชัย": [("โชคชัย", 14.7310, 102.1660), ("ท่าอ่าง", 14.7600, 102.2000), ("ด่านเกวียน", 14.8570, 102.1800)],
    "สูงเนิน": [("สูงเนิน", 14.8960, 101.8200), ("กุดจิก", 14.8800, 101.8700), ("มะเกลือเก่า", 14.9200, 101.8400)],
    "สีคิ้ว": [("สีคิ้ว", 14.9000, 101.7200), ("ลาดบัวขาว", 14.8800, 101.6800)],
    "ปากช่อง": [("ปากช่อง", 14.7080, 101.4180), ("กลางดง", 14.6400, 101.3300), ("หนองสาหร่าย", 14.7400, 101.4800)],
    "เฉลิมพระเกียรติ": [("พระพุทธ", 14.9000, 102.2300), ("หนองงูเหลือม", 14.9400, 102.2700)],
}

# เซลล์ 5 คน + 1 คนรออนุมัติ (ไว้ทดสอบหน้า A7)
#   sites    = จำนวนหน้างานใหม่ใน 2 เดือน
#   win      = โอกาสจบได้ (เมื่องานจบ)
#   lazy     = โอกาสตามช้ากว่านัด, late = เลยได้สูงสุดกี่วัน
#   joined   = เริ่มงานกี่วันก่อน
REPS = [
    dict(nick="บอม", display="Bom Thanakorn", areas=["เมืองนครราชสีมา", "ขามทะเลสอ"], sites=85, win=0.48, lazy=0.06, late=2, joined=90),
    dict(nick="พัช", display="Patcharee 🌷", areas=["โนนสูง", "จักราช"], sites=70, win=0.34, lazy=0.12, late=3, joined=90),
    dict(nick="เติ้ล", display="Tle.K", areas=["ปักธงชัย", "โชคชัย"], sites=60, win=0.36, lazy=0.35, late=6, joined=90),
    dict(nick="แนน", display="Nan Supaporn", areas=["สูงเนิน", "สีคิ้ว", "ปากช่อง"], sites=55, win=0.62, lazy=0.05, late=2, joined=90),
    dict(nick="ต้น", display="Ton Sales", areas=["เมืองนครราชสีมา", "เฉลิมพระเกียรติ"], sites=30, win=0.30, lazy=0.18, late=4, joined=36),
]
EXTRA_REPS = [  # ไว้ทดสอบหน้าเซลล์ (A7): รออนุมัติ 1, ปิดใช้งาน 1 — ไม่มีงาน
    dict(nick="", display="Fah Wanida", areas=[], joined=1, status="pending"),
    dict(nick="บี", display="Bee Nattapong", areas=["โนนสูง"], joined=200, status="inactive"),
]

FIRST_NAMES = ["สมชาย", "สมศักดิ์", "วิชัย", "ประเสริฐ", "สุรชัย", "บุญมี", "ณรงค์", "อนันต์", "ชาญ", "ไพโรจน์", "สมพงษ์", "เกรียงไกร",
               "ธนพล", "อภิชาติ", "ศักดิ์ชัย", "มานพ", "จำลอง", "สุเทพ", "วีระ", "ประยูร", "สุนทร", "ทองใบ", "บุญเลิศ", "ชัยวัฒน์",
               "สุดารัตน์", "มาลี", "จันทร์เพ็ญ", "วันเพ็ญ", "รัชนี", "อรอุมา", "สมใจ", "นงลักษณ์", "พิมพ์ใจ", "ศิริพร", "กาญจนา", "ละเอียด"]
SURNAMES = ["ใจดี", "ศรีสุข", "ทองดี", "แก้วมณี", "บุญมา", "พรหมมา", "สุขสวัสดิ์", "จันทร์หอม", "ชัยมงคล", "ศรีวงศ์", "นาคสุข", "มีทรัพย์"]
COMPANIES = ["หจก.รุ่งเรืองก่อสร้าง", "หจก.ทรัพย์ทวีการช่าง", "บจก.โคราชบิลด์", "หจก.มั่นคงวิศวกรรม", "หจก.ศิลาทองก่อสร้าง",
             "บจก.ไทยพัฒนาโฮม", "หจก.สองพี่น้องรับเหมา", "หจก.เพชรสยามคอนสตรัคชั่น"]
CONTRACTORS = ["ณรงค์", "แดง", "ดำ", "เล็ก", "หนุ่ม", "สมบัติ", "ป้อม", "ต้อม", "เอก", "บุญส่ง", "ชาติ", "จ่อย", "เสือ", "ไก่"]

# (ลักษณะงาน, สินค้าที่สนใจ)
PROJECTS = [
    ("บ้านเดี่ยว 2 ชั้น", "เหล็กเส้น DB12, DB16"),
    ("บ้านชั้นเดียว", "เหล็กเส้น RB9, DB12"),
    ("ต่อเติมครัวหลังบ้าน", "เหล็กกล่อง 2x4, ตะแกรงไวร์เมช"),
    ("โกดังเก็บสินค้า 20x40 ม.", "เหล็ก H-beam, เหล็กตัวซี"),
    ("อาคารพาณิชย์ 3 ชั้น 2 คูหา", "เหล็กเส้น DB16, DB20"),
    ("โรงจอดรถ", "เหล็กกล่อง, แผ่นเมทัลชีท"),
    ("หอพัก 4 ชั้น", "เหล็กเส้น DB12–DB20, ไวร์เมช"),
    ("รั้วรอบบ้าน", "เหล็กกล่อง, เหล็กแบน"),
    ("โรงงานขนาดเล็ก", "เหล็กรูปพรรณ H-beam, I-beam"),
    ("ร้านกาแฟ / คาเฟ่", "เหล็กกล่อง, เหล็กฉาก"),
    ("หลังคาโรงเรือนเกษตร", "เหล็กตัวซี, แผ่นเมทัลชีท"),
    ("ทาวน์โฮม 2 ชั้น (โครงการเล็ก 6 หลัง)", "เหล็กเส้น DB12, DB16, ไวร์เมช"),
]

NEW_NOTES = [
    "{proj} {stage_txt} สนใจ{prod} ประมาณ {qty} ตัน",
    "เจอหน้างาน{proj} ช่าง{ctr}คุมงาน กำลัง{stage_txt} ต้องการ{prod}",
    "{proj} เพิ่งเริ่มงาน ให้นามบัตรไว้ ลูกค้าขอราคา{prod}",
    "ผ่านหน้างาน{proj} แวะคุยกับเจ้าของ สนใจ{prod} ขอใบเสนอราคา",
]
STAGE_TXT = {0: "ลงเสาเข็ม", 1: "ขึ้นโครง", 2: "ใกล้มุงหลังคา", 3: "รอตัดสินใจ", 4: "รอเทียบราคา"}
FOLLOW_NOTES = [
    "โทรตาม ลูกค้ายังเทียบราคาอยู่ นัดคุยอีกรอบ",
    "เข้าหน้างาน งานคืบหน้า ช่างบอกจะใช้ของอีกล็อตปลายเดือน",
    "ส่งใบเสนอราคาให้แล้ว รอเจ้าของตัดสินใจ",
    "ลูกค้าขอส่วนลดเพิ่ม แจ้งหัวหน้าแล้ว",
    "ช่างไม่อยู่หน้างาน ฝากเบอร์ไว้กับลูกน้อง",
    "เจ้าของไปต่างจังหวัด ให้โทรกลับสัปดาห์หน้า",
    "ลูกค้าขอดูตัวอย่างสินค้า นัดเอาไปให้ดู",
    "ปรับใบเสนอราคาตามแบบใหม่ ส่งให้ทางไลน์แล้ว",
    "งานหยุดชั่วคราวช่วงฝนตก",
    "คุยกับผู้รับเหมาแล้ว รอเคาะจำนวนกับเจ้าของ",
]
WON_NOTES = [
    "ลูกค้าสั่ง{prod} {qty} ตัน นัดส่งของ{ddays}",
    "ปิดได้ สั่งล็อตแรก {qty} ตัน ชำระเงินสดหน้างาน",
    "ได้งาน! ลูกค้าโอนมัดจำแล้ว ส่ง{prod}",
]
LOST_NOTES = {
    "ราคาสูง": "ลูกค้าซื้อร้านอื่น ราคาถูกกว่าตันละ ~{diff} บาท",
    "ส่งช้า": "ลูกค้าต้องการของด่วนพรุ่งนี้ เราส่งไม่ทัน",
    "ใช้คู่แข่ง": "ผู้รับเหมามีร้านประจำอยู่แล้ว",
    "เปลี่ยนใจ": "เจ้าของชะลอโครงการ ยังไม่สร้างปีนี้",
    "อื่นๆ": "ลูกค้าเปลี่ยนแบบเป็นโครงสร้างไม้/คอนกรีตล้วน",
}
CANCEL_NOTE = "ยกเลิก — ข้อมูลซ้ำกับงานเดิม / ลูกค้าแจ้งยกเลิก"

N_PHOTOS = 12  # รูปตัวอย่างใน R2: photos/seed/sample-01.jpg .. sample-12.jpg


def q(v):
    """SQL literal"""
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def ts(day, hh, mi):
    return f"pg_temp.ts({day},{hh},{mi})"


def fd(day):
    return "NULL" if day is None else f"pg_temp.fd({day})"


def generate(rng: random.Random):
    reps_sql, sites, reports, media, contacts = [], [], [], [], []
    used_phones = set()
    photo_cursor = [0]
    rng_today = random.Random(rng.random())

    def phone():
        while True:
            p = rng.choice(["08", "08", "09", "06"]) + "".join(str(rng.randint(0, 9)) for _ in range(8))
            if p not in used_phones:
                used_phones.add(p)
                return p

    def rand_time(early=8, late=17):
        return rng.randint(early, late), rng.choice([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55])

    def add_photos(report_id, rep_id, day, hh, mi, n):
        for _ in range(n):
            photo_cursor[0] = photo_cursor[0] % N_PHOTOS + 1
            k = photo_cursor[0]
            media.append(dict(id=new_id("media"), report_id=report_id, rep_id=rep_id,
                              storage_key=f"photos/seed/sample-{k:02d}.jpg", thumb_key=f"photos/seed/thumb-{k:02d}.jpg",
                              size=rng.randint(180_000, 420_000), day=day, hh=hh, mi=mi))

    rep_rows = []
    for i, r in enumerate(REPS + EXTRA_REPS):
        rid = new_id("rep")
        rep_rows.append(dict(r, id=rid))
        reps_sql.append(dict(id=rid, line_user_id=f"U5eed{i + 1:028d}", display=r["display"], nick=r["nick"],
                             area=", ".join(r["areas"]), status=r.get("status", "active"), joined=r["joined"]))

    for r in rep_rows[:len(REPS)]:
        rid = r["id"]
        first_day = -min(DAYS_BACK, r["joined"] - 2)
        # วันที่เปิดงานใหม่: กระจาย ถ่วงให้ช่วงหลังมากขึ้นเล็กน้อย
        days = sorted(rng.choice(range(first_day, 0)) if rng.random() < 0.55 else rng.choice(range(first_day // 2, 0))
                      for _ in range(r["sites"]))
        for c in days:
            sid = new_id("site")
            amphoe = rng.choice(r["areas"])
            tambon, lat0, lng0 = rng.choice(AREAS[amphoe])
            lat = round(lat0 + rng.uniform(-0.012, 0.012), 6)
            lng = round(lng0 + rng.uniform(-0.012, 0.012), 6)
            proj, prod = rng.choice(PROJECTS)
            kind = rng.random()
            if kind < 0.15:
                cust = rng.choice(COMPANIES)
            else:
                cust = "คุณ" + rng.choice(FIRST_NAMES) + (" " + rng.choice(SURNAMES) if rng.random() < 0.35 else "")
            ctr = rng.choice(CONTRACTORS) if rng.random() < 0.7 else ""
            dm = rng.choices(DECISION_MAKERS, DM_WEIGHTS)[0]
            ctype = "เก่า" if rng.random() < 0.25 else "ใหม่"
            ph = phone()
            stage = rng.choice([0, 0, 1, 1, 2])
            qty = rng.choice([1, 1.5, 2, 2, 3, 4, 5, 8, 10])
            addr = f"{rng.randint(1, 250)}" + (f"/{rng.randint(1, 30)}" if rng.random() < 0.4 else "") + f" หมู่ {rng.randint(1, 15)}"
            expected = c + rng.choice([14, 21, 30, 45, 60]) if rng.random() < 0.45 else None

            site_reports = []
            hh, mi = rand_time()
            interval = rng.choice([2, 3, 3, 4, 5, 6, 7, 10])
            sched = c + interval
            note = rng.choice(NEW_NOTES).format(proj=proj, prod=prod, qty=qty, ctr=ctr or "ประจำ",
                                                 stage_txt=STAGE_TXT[stage])
            site_reports.append(dict(type="new", day=c, hh=hh, mi=mi, stage="อื่นๆ" if rng_today.random() < 0.06 else STAGES[stage], status="following",
                                     note=note, next=sched, dm=dm, lost_reason="", competitor="",
                                     photos=rng.choice([1, 2, 2, 3, 3]) if rng.random() < 0.85 else 0))
            status, next_fu, lost_reason, competitor = "following", sched, "", ""
            k = 0
            while True:
                if sched > 0:
                    next_fu = sched
                    break
                late = rng.randint(1, r["late"]) if rng.random() < r["lazy"] else (0 if rng.random() < 0.85 else -1)
                actual = sched + late
                forgot = sched < 0 and rng.random() < r["lazy"] * 0.35  # ลืมตาม → ค้างเลยกำหนดยาว
                if actual > 0 or forgot:  # ยังไม่ได้ตาม → วันนี้ (sched=0) หรือเลยกำหนด (sched<0)
                    next_fu = sched
                    break
                k += 1
                hh, mi = rand_time()
                p_close = min(0.10 + 0.09 * k + (0.12 if stage >= 3 else 0), 0.75)
                if rng.random() < p_close:
                    roll = rng.random()
                    if roll < 0.07:
                        status, note = "cancelled", CANCEL_NOTE
                    elif roll < 0.07 + r["win"] * 0.93:
                        status = "won"
                        stage = max(stage, 3)
                        note = rng.choice(WON_NOTES).format(prod=prod, qty=qty, ddays=rng.choice(["พรุ่งนี้", "ภายใน 2 วัน", "ภายใน 3 วัน"]))
                    else:
                        status = "lost"
                        lost_reason = rng.choices(LOST_REASONS, LOST_WEIGHTS)[0]
                        competitor = rng.choices(COMPETITORS, COMP_WEIGHTS)[0] if lost_reason in ("ราคาสูง", "ใช้คู่แข่ง", "ส่งช้า") else ""
                        note = LOST_NOTES[lost_reason].format(diff=rng.choice([150, 200, 300, 500]))
                    site_reports.append(dict(type="follow_up", day=actual, hh=hh, mi=mi, stage=STAGES[stage], status=status,
                                             note=note, next=None, dm=dm, lost_reason=lost_reason, competitor=competitor,
                                             photos=1 if (status == "won" and rng.random() < 0.6) else 0))
                    next_fu = None
                    break
                if rng.random() < 0.45 and stage < 4:
                    stage += 1
                if rng.random() < 0.08:
                    dm = rng.choices(DECISION_MAKERS, DM_WEIGHTS)[0]
                interval = rng.choice([2, 3, 3, 4, 5, 7, 7, 10])
                sched = actual + interval
                site_reports.append(dict(type="follow_up", day=actual, hh=hh, mi=mi, stage=STAGES[stage], status="following",
                                         note=rng.choice(FOLLOW_NOTES), next=sched, dm=dm, lost_reason="", competitor="",
                                         photos=rng.choice([1, 1, 2]) if rng.random() < 0.35 else 0))

            # ให้มีงาน "ต้องตามวันนี้" พอให้หน้าแรกมีข้อมูล (ใช้ rng แยก ไม่กระทบลำดับสุ่มหลัก)
            if status == "following" and 1 <= next_fu <= 4 and site_reports[-1]["day"] <= -1 and rng_today.random() < 0.45:
                next_fu = 0
                site_reports[-1]["next"] = 0

            last = site_reports[-1]
            sites.append(dict(id=sid, rep=rid, cust=cust, ctype=ctype, ctr=ctr, dm=dm, phone=ph, lat=lat, lng=lng,
                              addr=addr, amphoe=amphoe, tambon=tambon, stage=STAGES[stage], status=status,
                              lost_reason=lost_reason, competitor=competitor, expected=expected, next=next_fu,
                              count=len(site_reports), c=site_reports[0], last=last))
            contacts.append(dict(id=new_id("contact"), site=sid, phone=ph, day=c, hh=site_reports[0]["hh"], mi=site_reports[0]["mi"]))
            for rp in site_reports:
                rp_id = new_id("report")
                reports.append(dict(rp, id=rp_id, site=sid, rep=rid))
                if rp["photos"]:
                    add_photos(rp_id, rid, rp["day"], rp["hh"], rp["mi"], rp["photos"])

    return reps_sql, sites, reports, media, contacts


HEADER = """-- =====================================================================
-- ข้อมูลจำลอง (DEMO SEED) — ระบบรายงานหน้างาน UP Steel
-- สร้างโดย generate_seed.py (random seed = {seed})
--
--   เซลล์ {n_reps} คน (+ รออนุมัติ 1, ปิดใช้งาน 1) · หน้างาน {n_sites} · รายงาน {n_reports}
--   รูป {n_media} · เบอร์ติดต่อ {n_contacts}
--
-- * วันที่ทั้งหมดอิง "วันที่โหลด" (Asia/Bangkok) ย้อนหลัง {days} วัน
-- * รันซ้ำได้: ลบข้อมูลจำลองชุดเดิม (UUID ขึ้นต้น 5eed000) ก่อนทุกครั้ง
-- * ไม่แตะข้อมูลจริง · รหัสหน้างานต่อจากเลขล่าสุดของแต่ละวัน
-- * ต้องรัน migrate (AutoMigrate) ให้มีตารางก่อน
-- =====================================================================
SET client_encoding = 'UTF8';
BEGIN;

SET LOCAL TIME ZONE 'Asia/Bangkok';

-- เวลาของรายงาน: วันนี้(กทม.) + day วัน เวลา hh:mi (ไม่เกินเวลาปัจจุบัน)
CREATE FUNCTION pg_temp.ts(d int, hh int, mi int) RETURNS timestamptz LANGUAGE sql AS $$
  SELECT LEAST(
    (((now() AT TIME ZONE 'Asia/Bangkok')::date + d) + make_time(hh, mi, 0)) AT TIME ZONE 'Asia/Bangkok',
    now() - interval '10 minutes')
$$;
-- วันที่นัด (เก็บแบบเดียวกับ backend: เที่ยงคืน UTC ของวันนั้น)
CREATE FUNCTION pg_temp.fd(d int) RETURNS timestamptz LANGUAGE sql AS $$
  SELECT (((now() AT TIME ZONE 'Asia/Bangkok')::date + d)::timestamp) AT TIME ZONE 'UTC'
$$;

"""

# ลบข้อมูลจำลอง + คืนเลขรันรหัสหน้างานของวันที่เคยใช้ (ใช้ทั้งใน seed และ reset)
CLEANUP = """
-- ---------- 0) ลบข้อมูลจำลองชุดเดิม ----------
CREATE TEMP TABLE seed_old_prefix ON COMMIT DROP AS
  SELECT DISTINCT split_part(site_code, '-', 1) AS p FROM sites WHERE id::text LIKE '5eed0001-%';
DELETE FROM media_files  WHERE id::text LIKE '5eed0003-%';
DELETE FROM contacts     WHERE id::text LIKE '5eed0004-%';
DELETE FROM site_reports WHERE id::text LIKE '5eed0002-%';
DELETE FROM sites        WHERE id::text LIKE '5eed0001-%';
DELETE FROM sales_reps   WHERE id::text LIKE '5eed0000-%';
-- เลขรันของวันนั้น = เลขสูงสุดของหน้างานจริงที่เหลืออยู่ (ไม่ให้เลขกระโดดเมื่อรันซ้ำ)
UPDATE site_code_counters c
SET seq = COALESCE((SELECT max(NULLIF(regexp_replace(split_part(x.site_code, '-', 2), '\\D', '', 'g'), '')::int)
                    FROM sites x WHERE x.site_code LIKE c.date || '-%'), 0)
WHERE c.date IN (SELECT p FROM seed_old_prefix);
"""

RESET_SQL = """-- ลบข้อมูลจำลองทั้งหมด (ไม่แตะข้อมูลจริง)
BEGIN;
""" + CLEANUP + """
COMMIT;
"""

FOOTER = """
-- ---------- 6) ออกรหัสหน้างานจริง YYMMDD-NN (พ.ศ.) ต่อจากเลขล่าสุดของวันนั้น ----------
CREATE TEMP TABLE seed_codes ON COMMIT DROP AS
WITH s AS (
  SELECT id, created_at,
         lpad(((extract(year FROM created_at AT TIME ZONE 'Asia/Bangkok')::int + 543) % 100)::text, 2, '0')
           || to_char(created_at AT TIME ZONE 'Asia/Bangkok', 'MMDD') AS prefix
  FROM sites WHERE id::text LIKE '5eed0001-%'
), base AS (
  SELECT p.prefix,
         GREATEST(
           COALESCE((SELECT seq FROM site_code_counters c WHERE c.date = p.prefix), 0),
           COALESCE((SELECT max(NULLIF(regexp_replace(split_part(x.site_code, '-', 2), '\\D', '', 'g'), '')::int)
                     FROM sites x WHERE x.site_code LIKE p.prefix || '-%' AND x.id::text NOT LIKE '5eed0001-%'), 0)
         ) AS base
  FROM (SELECT DISTINCT prefix FROM s) p
)
SELECT s.id, s.prefix, b.base + row_number() OVER (PARTITION BY s.prefix ORDER BY s.created_at, s.id) AS seq
FROM s JOIN base b USING (prefix);

UPDATE sites t SET site_code = c.prefix || '-' || lpad(c.seq::text, 2, '0')
FROM seed_codes c WHERE t.id = c.id;

INSERT INTO site_code_counters (date, seq)
SELECT prefix, max(seq) FROM seed_codes GROUP BY prefix
ON CONFLICT (date) DO UPDATE SET seq = GREATEST(site_code_counters.seq, EXCLUDED.seq);

-- ---------- 7) ตัวเลือก dropdown (ใส่เฉพาะเมื่อยังไม่เคยตั้งค่า) ----------
INSERT INTO app_configs (key, value) VALUES ('dropdown_options', {options})
ON CONFLICT (key) DO NOTHING;

COMMIT;

-- สรุปหลังโหลด
SELECT r.nickname AS "เซลล์",
       count(DISTINCT s.id) AS "หน้างาน",
       count(DISTINCT s.id) FILTER (WHERE s.status = 'won')  AS "จบได้",
       count(DISTINCT s.id) FILTER (WHERE s.status = 'lost') AS "จบที่อื่น",
       count(DISTINCT s.id) FILTER (WHERE s.status = 'cancelled') AS "ยกเลิก",
       count(DISTINCT s.id) FILTER (WHERE s.status = 'following') AS "ตามต่อ",
       count(DISTINCT s.id) FILTER (WHERE s.status = 'following'
             AND s.next_follow_up_date = ((now() AT TIME ZONE 'Asia/Bangkok')::date::timestamp AT TIME ZONE 'UTC')) AS "ต้องตามวันนี้",
       count(DISTINCT s.id) FILTER (WHERE s.status = 'following'
             AND s.next_follow_up_date < ((now() AT TIME ZONE 'Asia/Bangkok')::date::timestamp AT TIME ZONE 'UTC')) AS "เลยกำหนด"
FROM sales_reps r LEFT JOIN sites s ON s.owner_rep_id = r.id
WHERE r.id::text LIKE '5eed0000-%' AND r.status = 'active'
GROUP BY r.nickname ORDER BY 2 DESC;
"""


def build_sql(seed: int) -> str:
    rng = random.Random(seed)
    reps, sites, reports, media, contacts = generate(rng)
    out = [HEADER.format(seed=seed, n_reps=len(REPS), n_sites=len(sites), n_reports=len(reports),
                         n_media=len(media), n_contacts=len(contacts), days=DAYS_BACK) + CLEANUP]

    out.append("\n-- ---------- 1) เซลล์ ----------")
    out.append("INSERT INTO sales_reps (id, created_at, updated_at, line_user_id, display_name, picture_url, nickname, area, status) VALUES")
    out.append(",\n".join(
        f"({q(r['id'])}, {ts(-r['joined'], 9, 0)}, {ts(-r['joined'], 9, 0)}, {q(r['line_user_id'])}, {q(r['display'])}, '', "
        f"{q(r['nick'])}, {q(r['area'])}, {q(r['status'])})" for r in reps) + ";")

    out.append("\n-- ---------- 2) หน้างาน (รหัสชั่วคราว → ออกรหัสจริงในข้อ 6) ----------")
    out.append("INSERT INTO sites (id, created_at, updated_at, site_code, customer_name, customer_type, contractor_name, decision_maker,"
               " phone, latitude, longitude, address, amphoe, tambon, province, stage, status, lost_reason, competitor,"
               " expected_order_date, next_follow_up_date, owner_rep_id, group_id, report_count, last_report_at) VALUES")
    rows = []
    for s in sites:
        c, l = s["c"], s["last"]
        rows.append(
            f"({q(s['id'])}, {ts(c['day'], c['hh'], c['mi'])}, {ts(l['day'], l['hh'], l['mi'])}, {q('TMP-' + s['id'][-6:])}, "
            f"{q(s['cust'])}, {q(s['ctype'])}, {q(s['ctr'])}, {q(s['dm'])}, {q(s['phone'])}, {s['lat']}, {s['lng']}, "
            f"{q(s['addr'])}, {q(s['amphoe'])}, {q(s['tambon'])}, 'นครราชสีมา', {q(s['stage'])}, {q(s['status'])}, "
            f"{q(s['lost_reason'])}, {q(s['competitor'])}, {fd(s['expected'])}, {fd(s['next'])}, {q(s['rep'])}, '', "
            f"{s['count']}, {ts(l['day'], l['hh'], l['mi'])})")
    out.append(",\n".join(rows) + ";")

    out.append("\n-- ---------- 3) เบอร์ติดต่อ ----------")
    out.append("INSERT INTO contacts (id, created_at, updated_at, phone, site_id, is_primary) VALUES")
    out.append(",\n".join(f"({q(c['id'])}, {ts(c['day'], c['hh'], c['mi'])}, {ts(c['day'], c['hh'], c['mi'])}, "
                          f"{q(c['phone'])}, {q(c['site'])}, true)" for c in contacts) + ";")

    out.append("\n-- ---------- 4) รายงาน (งานใหม่ + ติดตาม) ----------")
    out.append("INSERT INTO site_reports (id, created_at, updated_at, site_id, rep_id, report_type, note, stage, status,"
               " lost_reason, competitor, decision_maker, next_follow_up_date, report_date, source) VALUES")
    out.append(",\n".join(
        f"({q(r['id'])}, {ts(r['day'], r['hh'], r['mi'])}, {ts(r['day'], r['hh'], r['mi'])}, {q(r['site'])}, {q(r['rep'])}, "
        f"{q(r['type'])}, {q(r['note'])}, {q(r['stage'])}, {q(r['status'])}, {q(r['lost_reason'])}, {q(r['competitor'])}, "
        f"{q(r['dm'])}, {fd(r['next'])}, {ts(r['day'], r['hh'], r['mi'])}, 'liff')" for r in reports) + ";")

    out.append("\n-- ---------- 5) รูป (ไฟล์ตัวอย่างใน R2: photos/seed/) ----------")
    out.append("INSERT INTO media_files (id, created_at, updated_at, report_id, rep_id, storage_key, thumb_key, mime_type,"
               " file_size, width, height, source) VALUES")
    out.append(",\n".join(
        f"({q(m['id'])}, {ts(m['day'], m['hh'], m['mi'])}, {ts(m['day'], m['hh'], m['mi'])}, {q(m['report_id'])}, {q(m['rep_id'])}, "
        f"{q(m['storage_key'])}, {q(m['thumb_key'])}, 'image/jpeg', {m['size']}, 1280, 960, 'liff')" for m in media) + ";")

    options = {
        "customerTypes": ["ใหม่", "เก่า"],
        "decisionMakers": DECISION_MAKERS,
        "stages": STAGES + ["อื่นๆ"],
        "lostReasons": LOST_REASONS,
        "competitors": COMPETITORS,
    }
    out.append(FOOTER.replace("{options}", q(json.dumps(options, ensure_ascii=False))))
    return "\n".join(out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=798)
    ap.add_argument("--out", default="seed_demo.sql")
    a = ap.parse_args()
    sql = build_sql(a.seed)
    with open(a.out, "w", encoding="utf-8") as f:
        f.write(sql)
    with open("reset_demo.sql", "w", encoding="utf-8") as f:
        f.write(RESET_SQL)
    print(f"wrote {a.out}, reset_demo.sql")
