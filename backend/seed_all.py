"""Master idempotent database initializer & real workspace data seeder for YÊ XINH."""
import os
import shutil
from .config import BUNDLED_SEED_DB, DB_PATH, WORKSPACE_8_VISINH, WORKSPACE_VI_SINH
from .db import get_conn, hash_password, init_db, now_iso, today_str
from .parsers import extract_document_content
from .seed_advanced_300 import seed_advanced_300
from .seed_antibiotics import seed_antibiotics
from .seed_exams import seed_exams_and_questions

SCRATCH_BASE = "/Users/phamminhdan/.gemini/antigravity/brain/43cc56b8-9e0f-4c26-a384-6170b1b64220/scratch"


def seed_all(verbose: bool = True):
    # Cloud persistent-volume bootstrap: if DB_PATH doesn't exist yet (e.g. fresh Render/Fly volume),
    # copy the pre-seeded portable SQLite bundle so all real questions, 10 past exams & 105 antibiotics work immediately!
    if not os.path.exists(DB_PATH) and os.path.exists(BUNDLED_SEED_DB):
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        shutil.copy2(BUNDLED_SEED_DB, DB_PATH)
        if verbose:
            print(f"=== Bootstrapped persistent DB from bundled seed: {DB_PATH} ===")

    init_db()
    conn = get_conn()

    # Fast-path: if DB is already fully seeded (both local and cloud), still sync any newly shipped curated question packs
    existing_q = conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0]
    existing_abx = conn.execute("SELECT COUNT(*) FROM antibiotic_groups").fetchone()[0]
    if existing_q >= 200 and existing_abx >= 20:
        adv_res = seed_advanced_300(conn, verbose=verbose)
        total_q = conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0]
        conn.close()
        if verbose:
            print(f"=== YÊ XINH DATABASE READY ({total_q} questions, {existing_abx} antibiotic groups) ===")
        return {"already_seeded": True, "questions": total_q, "antibiotic_groups": existing_abx, "advanced_300": adv_res}

    ts = now_iso()
    td = today_str()

    # 1. Seed default accounts (Student & Admin — password hashed with PBKDF2!)
    if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        conn.execute(
            """INSERT INTO users (username, display_name, password_hash, role, avatar_goat, streak_days, last_active_date, daily_goal, abx_daily_goal, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            ("y1student", "Sinh viên Y1 Yê Xinh", hash_password("yexinh2027"), "student", "welcome", 1, td, 50, 20, ts),
        )
        conn.execute(
            """INSERT INTO users (username, display_name, password_hash, role, avatar_goat, streak_days, last_active_date, daily_goal, abx_daily_goal, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            ("admin", "Quản trị viên Vi Sinh", hash_password("admin2027"), "admin", "magnifying", 1, td, 50, 20, ts),
        )

    # 2. Seed Subject -> Chapters -> Lessons -> Topics hierarchy
    subj = conn.execute("SELECT id FROM subjects WHERE code='VISINH_Y1'").fetchone()
    if not subj:
        scur = conn.execute(
            "INSERT INTO subjects (code, name, description, icon, sort_order, created_at) VALUES (?,?,?,?,?,?)",
            ("VISINH_Y1", "Vi sinh vật học đại cương (Y1)",
             "Module Từ phân tử đến tế bào — ĐH Y Dược TP.HCM (Đại cương & Cấu tạo – Sinh lý vi khuẩn, Di truyền vi khuẩn, Thuốc kháng sinh, Đại cương & Di truyền Virus).",
             "bacillus", 1, ts),
        )
        subject_id = scur.lastrowid
    else:
        subject_id = subj["id"]

    hierarchy = [
        ("bai1", "Bài 1: Đại cương Vi sinh Y học — Cấu tạo & Sinh lý Vi khuẩn",
         "Lịch sử vi sinh, danh pháp–phân loại, cấu tạo vách Gram+/Gram-, vận chuyển màng, hô hấp, tăng trưởng & khử–tiệt khuẩn.", "coccus",
         [
             ("1.1. Đại cương về Vi sinh y học", "coccus", ["Lịch sử & 4 định đề Koch", "Danh pháp & 5 nhóm vi khuẩn gây bệnh", "Vi sinh truyền thống vs hiện đại (MALDI-TOF)"]),
             ("1.2. Cấu tạo tế bào & Hóa học vi khuẩn", "bacillus", ["Vách Gram dương vs Gram âm & Nhuộm Gram", "Màng bào tương, Ribosome 70S & Thành phần phụ", "Nha bào, Nang, Lông roi, Pili & Mycoplasma"]),
             ("1.3. Sinh lý vi khuẩn & Khử khuẩn – Tiệt khuẩn", "vibrio", ["4 cơ chế vận chuyển màng (PTS, ABC, Siderophore)", "Nhu cầu O₂/CO₂, Đường cong 4 pha & Môi trường nuôi cấy", "Khử khuẩn vs Tiệt khuẩn & Thang 5 mức nhạy cảm"]),
         ]),
        ("bai2", "Bài 2: Di truyền Vi khuẩn",
         "Cấu trúc bộ gen NST/Plasmid/Transposon, phiên mã–dịch mã đồng thời, đột biến, chuyển thể–chuyển nạp–giao phối & công nghệ sinh học.", "spirochete",
         [
             ("2.1. Đại cương Bộ gen & Biểu hiện gen Vi khuẩn", "spirochete", ["Cấu trúc DNA, NST, Plasmid & Transposon", "Sao chép DNA & Polycistronic mRNA (Prokaryote vs Eukaryote)"]),
             ("2.2. Sự biến đổi di truyền (Đột biến & Trao đổi gen ngang)", "cell", ["Đột biến điểm, đột biến đoạn & Tác nhân gây đột biến", "Chuyển thể (Griffith/Avery), Chuyển nạp (Phage) & Giao phối (F+/Hfr/F'/R)"]),
             ("2.3. Ứng dụng Di truyền vi khuẩn trong Y học", "yeast", ["Tạo dòng gen (EcoRI, Phosphatase, Ligase)", "DNA probe, PCR, TaqMan® Real-time PCR & Kháng thể đơn dòng"]),
         ]),
        ("bai3", "Bài 3: Thuốc Kháng Sinh (Cập nhật Slide 2026)",
         "5 đích tác động, phân loại đầy đủ 16+ nhóm kháng sinh (gồm Cefiderocol & 8 cặp BL/BLI 2026), cơ chế đề kháng & nguyên tắc phối hợp.", "mold",
         [
             ("3.1. Đại cương & 5 Đích tác động của Kháng sinh", "mold", ["Khái niệm diệt khuẩn vs kìm khuẩn, MIC/MBC", "Tổng quan 5 đích tác động trên tế bào vi khuẩn"]),
             ("3.2. Phân loại chi tiết các nhóm Kháng sinh", "cell", ["Nhóm ức chế vách (β-lactam, Glycopeptide, Fosfomycin, Cefiderocol)", "Nhóm tác động màng (Colistin, Daptomycin)", "Nhóm ức chế Protein 30S & 50S", "Nhóm Acid Nucleic (Quinolone, Metronidazole, Rifampin) & Acid Folic"]),
             ("3.3. Cơ chế đề kháng & Nguyên tắc sử dụng Kháng sinh", "coccus", ["β-lactamase (Ambler/Bush–Jacoby, ESBL, AmpC, Carbapenemase)", "Giảm thấm porin, Efflux pump & Đổi đích (PBP2a, VRE, gyrA)", "7 nguyên tắc dùng kháng sinh, Phối hợp hiệp đồng/đối kháng & Lạm dụng"]),
         ]),
        ("bai4", "Bài 4: Đại cương về Virus & Di truyền Virus",
         "Cấu trúc virion, Virus có màng bọc vs Virus trần, Phân loại Baltimore 7 nhóm, các họ DNA/RNA, chu kỳ nhân lên, thuốc kháng virus & Di truyền Virus.", "virus",
         [
             ("4.1. Đại cương, Cấu trúc & Phân loại Virus", "virus", ["So sánh Virus vs Vi khuẩn, Viroid & Prion", "Virus có màng bọc vs Virus trần & 3 kiểu đối xứng", "Phân loại ICTV, Phân loại Baltimore (7 nhóm) & Các họ DNA/RNA"]),
             ("4.2. Chu kỳ nhân lên, Hậu quả tương tác & Thuốc kháng Virus", "cell", ["Nuôi cấy virus & 6 giai đoạn chu kỳ nhân lên", "Hậu quả tương tác tế bào – virus & Interferon", "Thuốc kháng virus theo 6 giai đoạn & So sánh với Kháng sinh"]),
             ("4.3. Di truyền Virus (Đột biến & Tương tác đồng nhiễm)", "virus", ["Đột biến virus & Trôi dạt kháng nguyên (Antigenic drift)", "Tương tác di truyền (Recombination, Reassortment/Shift 2009 H1N1, Reactivation)", "Tương tác phi di truyền (Complementation HBV–HDV, Phenotypic mixing, Interference)"]),
         ]),
    ]

    chap_map = {}
    lesson_map = {}
    for c_idx, (ccode, cname, cdesc, cicon, lessons) in enumerate(hierarchy, 1):
        crow = conn.execute("SELECT id FROM chapters WHERE subject_id=? AND code=?", (subject_id, ccode)).fetchone()
        if not crow:
            ccur = conn.execute(
                "INSERT INTO chapters (subject_id, code, name, description, icon, sort_order) VALUES (?,?,?,?,?,?)",
                (subject_id, ccode, cname, cdesc, cicon, c_idx),
            )
            cid = ccur.lastrowid
            for l_idx, (lname, licon, topics) in enumerate(lessons, 1):
                lcur = conn.execute(
                    "INSERT INTO lessons (chapter_id, name, icon, sort_order) VALUES (?,?,?,?)",
                    (cid, lname, licon, l_idx),
                )
                lid = lcur.lastrowid
                if l_idx == 1:
                    lesson_map[ccode] = lid
                for t_idx, tname in enumerate(topics, 1):
                    conn.execute(
                        "INSERT INTO topics (lesson_id, name, sort_order) VALUES (?,?,?)",
                        (lid, tname, t_idx),
                    )
        else:
            cid = crow["id"]
            lrow = conn.execute("SELECT id FROM lessons WHERE chapter_id=? ORDER BY sort_order LIMIT 1", (cid,)).fetchone()
            lesson_map[ccode] = lrow["id"] if lrow else None
        chap_map[ccode] = cid

    # 3. Pre-index real workspace documents (Slides, Textbook, Antibiotic files, Past Exams!)
    doc_id_map = {}
    if conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0] == 0:
        real_docs = [
            # Slides
            ("slide_bai1", "Slide Bài 1: Đại cương Vi sinh, Cấu trúc & Sinh lý Vi khuẩn (TS.BS. Huỳnh Minh Tuấn)",
             os.path.join(WORKSPACE_VI_SINH, "Đại cương về sinh học. Cấu trúc và sinh lý học vi khuẩn.pdf"),
             "slide", "bai1", 2025, os.path.join(SCRATCH_BASE, "extracted_slides/slide_bai1.txt")),
            ("slide_bai2", "Slide Bài 2: Di truyền Vi khuẩn (ThS.BS. Nguyễn Ngọc Lân)",
             os.path.join(WORKSPACE_VI_SINH, "Di truyền vi khuẩn.pdf"),
             "slide", "bai2", 2025, os.path.join(SCRATCH_BASE, "extracted_slides/slide_bai2.txt")),
            ("slide_ks_2026", "Slide Bài 3: Thuốc Kháng Sinh Y1 — Bản Cập Nhật 2026 (GS.TS. Nguyễn Thanh Bảo & ThS. Lê Thị Ánh Phúc Nhi)",
             os.path.join(WORKSPACE_VI_SINH, "THUỐC KHÁNG SINH Y1 2026.pdf"),
             "antibiotic", "bai3", 2026, os.path.join(SCRATCH_BASE, "extracted_slides/slide_bai3_2026.txt")),
            ("slide_bai4_dc", "Slide Bài 4A: Đại cương về Virus (ThS. Lê Kim Ngọc Giao)",
             os.path.join(WORKSPACE_VI_SINH, "ĐC VIRUS - Y1.pdf"),
             "slide", "bai4", 2025, os.path.join(SCRATCH_BASE, "extracted_slides/slide_bai4_dc.txt")),
            ("slide_bai4_dt", "Slide Bài 4B: Di truyền Virus (ThS. Nguyễn Ngọc Lân)",
             os.path.join(WORKSPACE_VI_SINH, "Di truyền virus.pdf"),
             "slide", "bai4", 2025, os.path.join(SCRATCH_BASE, "extracted_slides/slide_bai4_dt.txt")),
            # Textbook & Antibiotic summary
            ("book_main", "Giáo trình Vi sinh đại cương YDS (Full — Chủ biên TS.BS. Huỳnh Minh Tuấn)",
             os.path.join(WORKSPACE_VI_SINH, "Vi Sinh.pdf"),
             "textbook", None, 2021, os.path.join(SCRATCH_BASE, "lessons/bai1.md")),
            ("book_ks", "Giáo trình Vi sinh đại cương YDS — Chương Thuốc Kháng Sinh (tr. 31–67, đã tổng hợp toàn văn)",
             os.path.join(WORKSPACE_VI_SINH, "Vi Sinh.pdf"),
             "antibiotic", "bai3", 2021, os.path.join(SCRATCH_BASE, "lessons/bai3.md")),
            ("ks_simson", "Bảng tổng hợp đối chiếu Thuốc Kháng Sinh Y1 (SIMSON)",
             os.path.join(WORKSPACE_8_VISINH, "THUỐC-KHÁNG-SINH-_-SIMSON.pdf"),
             "antibiotic", "bai3", 2024, os.path.join(SCRATCH_BASE, "extracted_slides/ks_simson.txt")),
            ("study_pdf", "Tài liệu Ôn tập tổng hợp Vi sinh đại cương Y1 (Bài 1–4, 133 trang)",
             os.path.join(WORKSPACE_VI_SINH, "Ôn tập tổng hợp Vi sinh đại cương Y1 (Bài 1–4).pdf"),
             "topic_note", None, 2026, os.path.join(SCRATCH_BASE, "lessons/bai4.md")),
            # Past Exam Files
            ("exam_y20", "Đề Cuối kỳ 70% Vi sinh — Y20 (70_ Y20.docx)",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ/70_ Y20.docx"), "past_exam", None, 2020, None),
            ("exam_y21_30", "Đề Giữa kỳ 30% Vi sinh — Y21 (ĐỀ 30_ Y21.pdf)",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ/ĐỀ 30_ Y21.pdf"), "past_exam", None, 2021, None),
            ("exam_y21_70", "Đề Cuối kỳ 70% Vi sinh — Y21 (VI SINH Y21 70_.pdf)",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ/VI SINH Y21 70_.pdf"), "past_exam", None, 2021, None),
            ("exam_y22", "Đề Cuối kỳ Vi sinh — Y22",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ/VI_20SINH_20CUO_CC_82_CC_81I_20KI_CC_80_20Y22.pdf"), "past_exam", None, 2022, None),
            ("exam_y23_gk", "Đề Giữa kỳ Vi sinh — Y23 (Vi Sinh Y23 done.pdf)",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ/Vi Sinh Y23 (done).pdf"), "past_exam", None, 2023, None),
            ("exam_ontap_30", "Đề Ôn tập 30% Vi sinh (3 mức độ & lời giải)",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ/Ôn-tập-30 (2).pdf"), "past_exam", None, 2023, None),
            ("exam_quiz_y", "Đề Thi Thử Quiz for Y — CLB Học thuật Khoa Y (30 câu)",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ ÔN/Vi sinh.pdf"), "past_exam", None, 2023, None),
            ("exam_y24", "Đề Cuối kỳ Vi sinh — Y24 (CKY24 raw.pdf)",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ/CKY24_20(raw).pdf"), "past_exam", None, 2024, None),
            ("exam_y25", "Đề Cuối kỳ Vi sinh — Y25 (CK Vi Sinh Y25.pdf)",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ/CK Vi Sinh Y25.pdf"), "past_exam", None, 2025, None),
            ("exam_clicker", "Bộ Câu hỏi Clicker Thuốc Kháng Sinh YDS",
             os.path.join(WORKSPACE_8_VISINH, "ĐỀ ÔN/CLICKER KHÁNG SINH.docx"), "past_exam", "bai3", 2024, None),
        ]

        for dkey, title, fpath, dtype, ccode, yr, pre_txt in real_docs:
            if not os.path.exists(fpath):
                continue
            ext = os.path.splitext(fpath)[1].lower().lstrip(".")
            fsize = os.path.getsize(fpath)
            # Use pre-extracted high-accuracy text for huge scanned textbook/slides, live parse for exams!
            if pre_txt and os.path.exists(pre_txt):
                txt = open(pre_txt, encoding="utf-8").read()
                pcount = max(1, txt.count("=== PAGE ") or len(txt) // 2500)
                pstatus = "success"
                pmsg = f"Đã trích xuất và đồng bộ thành công ({len(txt):,} ký tự từ tài liệu gốc)."
                has_tbl, has_img = 1, 1
            else:
                info = extract_document_content(fpath)
                txt = info["text"]
                pcount = info["page_count"]
                pstatus = info["parse_status"]
                pmsg = info["parse_message"]
                has_tbl = 1 if info["has_tables"] else 0
                has_img = 1 if info["has_images"] else 0

            dcur = conn.execute(
                """INSERT INTO documents
                   (title, original_filename, file_ext, file_path, file_size, doc_type,
                    subject_id, chapter_id, lesson_id, exam_year, page_count, parse_status,
                    parse_message, extracted_text, has_tables, has_images, uploaded_by, created_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)""",
                (title, os.path.basename(fpath), ext, fpath, fsize, dtype,
                 subject_id, chap_map.get(ccode) if ccode else None,
                 lesson_map.get(ccode) if ccode else None,
                 yr, pcount, pstatus, pmsg, txt, has_tbl, has_img, ts),
            )
            doc_id_map[dkey] = dcur.lastrowid
        conn.commit()
    else:
        for row in conn.execute("SELECT id, original_filename FROM documents").fetchall():
            if "2026" in row["original_filename"]:
                doc_id_map["slide_ks_2026"] = row["id"]
            elif "SIMSON" in row["original_filename"]:
                doc_id_map["ks_simson"] = row["id"]
            elif row["original_filename"] == "Vi Sinh.pdf":
                doc_id_map["book_ks"] = row["id"]

    # 4. Seed Past Exams + Question Bank + Textbook MCQs + Grounded Expansion/Pending Review
    exam_stats = seed_exams_and_questions(conn, subject_id, chap_map, lesson_map, doc_id_map)

    # 5. Seed Complete Antibiotic Study Module
    abx_stats = seed_antibiotics(conn, doc_id_map)

    # 6. Sync Curated Advanced 300 Questions (Vận dụng & Vận dụng cao)
    adv_stats = seed_advanced_300(conn, verbose=verbose)

    conn.close()
    if verbose:
        print("=== YÊ XINH DATABASE READY ===")
        print("Documents:", len(doc_id_map))
        print("Exams & Questions:", exam_stats)
        print("Antibiotics:", abx_stats)
        print("Advanced 300:", adv_stats)
    return {"exams": exam_stats, "antibiotics": abx_stats, "advanced_300": adv_stats}


if __name__ == "__main__":
    seed_all(verbose=True)
