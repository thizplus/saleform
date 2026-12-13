--
-- PostgreSQL database dump
--

\restrict 887I9t0vKYFoSWE5fpfirQNfojm4GgRyGZMnRmakmHIWeB7a3I2Sew1ohxykOge

-- Dumped from database version 16.15
-- Dumped by pg_dump version 16.15

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: admin_users; Type: TABLE DATA; Schema: public; Owner: linesales
--

INSERT INTO public.admin_users VALUES ('bfec5782-809e-42e9-8a80-dca80d0f621c', '2026-10-17 11:36:30.003771+00', '2026-10-17 11:36:30.003771+00', NULL, 'admin@puekk.com', '$2a$10$75yDxhpw2x7R3c4UkH6yXuPHq5yKEF2iDkBW5qyWZuHsRNS/1UxZq', 'Admin', 'admin', true);
INSERT INTO public.admin_users VALUES ('9fe902bf-d051-4d2a-808a-14fb69eaa261', '2026-11-30 08:50:07.428144+00', '2026-11-30 08:56:26.994912+00', NULL, 'umarorn@gmail.com', '$2a$10$r.eWfeVHNIBXHWb7RS.J2OJOjkM36/QUwv0VFsDcONU5577QtdYJ2', 'Orn-umar', 'admin', true);
INSERT INTO public.admin_users VALUES ('c3c1b4c8-37ae-4ba9-855d-5615f82cfbce', '2026-11-30 08:52:55.780484+00', '2026-11-30 08:56:31.04388+00', NULL, 'nitikorn5531@gmail.com', '$2a$10$plND0HKUEqdQAalUPHjore0l.lqf96AcN3q1L.4jyKV1M1C828zw6', 'Nitikorn', 'admin', true);


--
-- Data for Name: app_configs; Type: TABLE DATA; Schema: public; Owner: linesales
--

INSERT INTO public.app_configs VALUES ('daily_summary_config', '{"time": "18:00", "enabled": true, "groupId": "C75766bcc2c176957b12213fdc218b179"}');
INSERT INTO public.app_configs VALUES ('dropdown_options', '{"stages": ["เริ่มก่อสร้าง", "กำลังสร้าง", "ใกล้เสร็จ", "เสร็จแล้ว (พร้อมใช้)", "อื่นๆ"], "amphoes": ["เมืองนครราชสีมา", "ขามทะเลสอ", "สีคิ้ว", "สูงเนิน", "ด่านขุนทด", "ปากช่อง", "ปักธงชัย", "วังน้ำเขียว", "ครบุรี", "โชคชัย", "หนองบุญมาก", "เสิงสาง", "เฉลิมพระเกียรติ", "โนนสูง", "โนนไทย", "พระทองคำ", "ขามสะแกแสง", "เทพารักษ์", "จักราช", "ห้วยแถลง", "พิมาย", "ชุมพวง", "ลำทะเมนชัย", "เมืองยาง", "โนนแดง", "คง", "ประทาย", "บ้านเหลื่อม", "บัวใหญ่", "สีดา", "บัวลาย", "แก้งสนามนาง"], "jobTypes": ["สำรวจหน้างาน", "วัดปริมาณงาน", "เสนอราคาแล้ว (บิลมือ/ใบเสนอราคา)", "รอตัดสินใจ (เสนอราคาเกิน3วันแล้ว)", "จบงาน (เปิดบิล/สั่งผลิต)", "ส่งของให้ลูกค้า/ช่วยขนส่งลงสินค้า", "รับสินค้า/ส่งของ ส่งเอกสาร", "อื่นๆ"], "products": ["แผ่นตรง ลอน760 (5สันลอน)", "แผ่นตรง ลอน760 (3สันลอน)/ลอน 750", "แผ่นสแนปล็อค (300)", "แผ่นลอนผนัง (840)", "แผ่นลอนรั้ว", "แผ่นแซนวิซ", "แผ่นสเปน/ลอนซากุระ/ลอนอื่นๆ", "แผ่นเรียบ/ครอบ (G914, Gxxx)", "ฉนวน PE 10 มิล.", "ฉนวน PU Foam 1 นิ้ว (25มม.)", "ฉนวน PU Foam 2 นิ้ว (50มม.)", "ฉนวน PU Foam 3-4 นิ้ว (75-100มม.)", "ฉนวน EPS/XPS Foam 2 นิ้ว (50 มิล.)", "ฉนวน EPS/XPS Foam 3 นิ้ว (75 มิล.)", "ฉนวน EPS/XPS Foam 4 นิ้ว (100 มิล.)", "เหล็ก/แป", "แผ่นใส", "ซิลิโคน, สกรู", "สินค้าอื่นๆ"], "competitors": ["กระทิง", "ทีวัน", "สิงห์ทอง", "มากระโทก", "พีเอส", "แสงไทย", "อาทิตย์", "ราชสีมา", "รถถัง", "อื่นๆ"], "lostReasons": ["ราคาสูง", "ส่งช้า", "ใช้คู่แข่ง", "เปลี่ยนใจ", "อื่นๆ"], "closeReasons": ["มาช้าไปสั่งแผ่นไปแล้ว", "ราคาสู้คู่แข่งไม่ได้", "ใช้เจ้าเดิม/เจ้าประจำ", "ไม่พบผู้มีอำนาจตัดสินใจ", "คิวผลิต/ขนส่งไม่ทัน", "ใช้แผ่นเก่า/กระเบื้อง/อื่นๆ", "หน้าร้านร้าง", "อื่นๆ"], "customerTypes": ["ใหม่", "เก่า"], "vehiclePlates": ["กก 1234", "ขข 7412", "คค 5214", "กต 7651 นม.", "กษ 6057 นม.", "ขจ 142 นม.", "งจ 1475 นม.", "งว 8903 นม.", "อื่นๆ"]}');


--
-- Data for Name: line_groups; Type: TABLE DATA; Schema: public; Owner: linesales
--

INSERT INTO public.line_groups VALUES ('4c7add05-7ab6-44d2-bacc-da254ee3e38c', '2026-11-12 14:15:05.233518+00', '2026-11-12 14:15:05.233518+00', NULL, 'C75766bcc2c176957b12213fdc218b179', 'saleform_group', true, NULL, 0);


--
-- PostgreSQL database dump complete
--

\unrestrict 887I9t0vKYFoSWE5fpfirQNfojm4GgRyGZMnRmakmHIWeB7a3I2Sew1ohxykOge

