"""ส่งออกข้อมูลจำลองชุดเดียวกับ seed_demo.sql เป็น JSON (day = วันนับจากวันนี้, ติดลบ = ย้อนหลัง)"""
import json, random, sys
import generate_seed as g

seed = int(sys.argv[1]) if len(sys.argv) > 1 else 798
out = sys.argv[2] if len(sys.argv) > 2 else "seed.json"
reps, sites, reports, media, contacts = g.generate(random.Random(seed))
allreps = g.REPS + g.EXTRA_REPS
data = {
    "reps": [dict(id=r["id"], nickname=r["nick"] or None, displayName=r["display"], areas=[a for a in r["area"].split(", ") if a],
                  status=r["status"], joinedDay=-r["joined"]) for r in reps],
    "sites": [dict(id=s["id"], repId=s["rep"], customerName=s["cust"], customerType=s["ctype"], contractorName=s["ctr"],
                   decisionMaker=s["dm"], phone=s["phone"], lat=s["lat"], lng=s["lng"], address=s["addr"], amphoe=s["amphoe"],
                   tambon=s["tambon"], stage=s["stage"], status=s["status"], lostReason=s["lost_reason"] or None,
                   competitor=s["competitor"] or None, expectedDay=s["expected"], nextDay=s["next"],
                   createdDay=s["c"]["day"], createdTime=f'{s["c"]["hh"]:02d}:{s["c"]["mi"]:02d}') for s in sites],
    "reports": [dict(id=r["id"], siteId=r["site"], repId=r["rep"], type=r["type"], day=r["day"], time=f'{r["hh"]:02d}:{r["mi"]:02d}',
                     stage=r["stage"], status=r["status"], note=r["note"], nextDay=r["next"], decisionMaker=r["dm"],
                     lostReason=r["lost_reason"] or None, competitor=r["competitor"] or None, photos=r["photos"]) for r in reports],
}
with open(out, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(out, len(data["sites"]), len(data["reports"]))
