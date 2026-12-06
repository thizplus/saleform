-- ย้ายงานของเซลล์จำลอง "ต้น" มาเป็นของบัญชี LINE ของคุณ
-- เพื่อให้เปิด LIFF แล้วเห็นหน้าแรก / รายละเอียด / ผลงานของฉัน มีข้อมูล
--
-- 1) หา id ของคุณก่อน:
--      SELECT id, display_name, nickname FROM sales_reps WHERE id::text NOT LIKE '5eed%';
-- 2) แก้ค่า my_rep ด้านล่างเป็น id ของคุณ แล้วรันไฟล์นี้
-- (รัน reset_demo.sql ภายหลังได้ตามปกติ — งานชุดนี้จะถูกลบด้วย)

BEGIN;
CREATE TEMP TABLE me ON COMMIT DROP AS
  SELECT 'ใส่-id-ของคุณ-ตรงนี้'::uuid AS my_rep;

UPDATE sites        SET owner_rep_id = (SELECT my_rep FROM me) WHERE owner_rep_id = '5eed0000-0000-4000-8000-000000000005';
UPDATE site_reports SET rep_id       = (SELECT my_rep FROM me) WHERE rep_id       = '5eed0000-0000-4000-8000-000000000005';
UPDATE media_files  SET rep_id       = (SELECT my_rep FROM me) WHERE rep_id       = '5eed0000-0000-4000-8000-000000000005';
COMMIT;
