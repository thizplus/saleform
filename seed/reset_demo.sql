-- ลบข้อมูลจำลองทั้งหมด (ไม่แตะข้อมูลจริง)
BEGIN;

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
SET seq = COALESCE((SELECT max(NULLIF(regexp_replace(split_part(x.site_code, '-', 2), '\D', '', 'g'), '')::int)
                    FROM sites x WHERE x.site_code LIKE c.date || '-%'), 0)
WHERE c.date IN (SELECT p FROM seed_old_prefix);

COMMIT;
