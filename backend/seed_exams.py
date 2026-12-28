"""
Real Past Exams, Textbook Self-Assessment MCQs, and Grounded Practice Question Seeder for YÊ XINH.
- Extracts verbatim questions directly from the real workspace past exam files (Y20, Y21, Y22, Y23, Y24, Y25,
  Đề Ôn tập 30%, Quiz for Y, Clicker Kháng sinh) + 55 official Textbook MCQs from bai1..4.md.
- Preserves real exam diagrams (exam_abx_numbered.png, exam_vibrio_gram.png, exam_griffith.png, exam_4tubes_o2.png).
- NEVER fabricates missing options in raw past exams.
"""
import json
import os
import re
from .db import normalize_stem_hash, now_iso

SCRATCH_BASE = "/Users/phamminhdan/.gemini/antigravity/brain/43cc56b8-9e0f-4c26-a384-6170b1b64220/scratch"
EXAMS_TXT_DIR = os.path.join(SCRATCH_BASE, "extracted_exams")
LESSONS_MD_DIR = os.path.join(SCRATCH_BASE, "lessons")


def classify_chapter_code(text: str) -> str:
    """Classify a microbiology question into its chapter code (bai1..bai4) using domain keywords."""
    t = (text or "").lower()
    # Bai 3: Antibiotics
    if re.search(
        r"kháng sinh|beta[\s-]*lactam|penicillin|cephalosporin|ceftriax|cefotax|ceftazid|cefepime|ceftarolin|"
        r"ceftobiprol|cefoxitin|cefotetan|carbapenem|imipenem|meropenem|ertapenem|monobactam|aztreonam|"
        r"vancomycin|teicoplanin|glycopeptid|daptomycin|colistin|polymyxin|aminoglycosid|gentam|streptom|amikacin|"
        r"tobramycin|kanamycin|tetracyclin|doxycyclin|tigecyclin|glycylcyclin|macrolid|erythromycin|azithromycin|"
        r"clarithromycin|lincosamid|clindamycin|lincomycin|chloramphenicol|linezolid|quinolon|ciprofloxacin|"
        r"levofloxacin|moxifloxacin|sulfonamid|trimethoprim|rifamp|metronidazol|esbl|amp[\s-]*c|pbp2a|meca|"
        r"porin|bơm đẩy|efflux|hiệp đồng|hợp đồng|đối kháng|ngưng khuẩn|diệt khuẩn|clavulan|erm\b|vách tế bào.*thuốc|"
        r"peptidyl transferase|gyrase|30s|50s|kháng thuốc.*kháng sinh|chỉ có tác dụng đối với vi khuẩn gram",
        t,
    ):
        return "bai3"
    # Bai 4: Virus & Viral Genetics
    if re.search(
        r"virus|vi[\s-]*rút|virút|virion|capsid|nucleocapsid|prion|viroid|cúm|hbv|hdv|hav|hcv|hiv|"
        r"lamivudin|lavumidin|ymdd|hepadnavir|orthomyxo|interferon|bổ trợ|tái tổ hợp.*virus|can thiệp|"
        r"trượt kháng nguyên|trôi kháng nguyên|biến đổi kháng nguyên|thứ t[uý]p|màng bọc.*virus|virus trần|"
        r"thụ thể.*cd4|hbsag|hbeag|poliovirus|omicron|sars-cov|đậu mùa|baltimore|phiên mã ngược|pgRNA|cccdna|"
        r"vaccine cúm|bại liệt|kháng virus|hemagglutinin|neuraminidase",
        t,
    ):
        return "bai4"
    # Bai 2: Bacterial Genetics
    if re.search(
        r"plasmid|plasmit|episome|chuyển thể|biến nạp|chuyển nạp|tải nạp|giao phối|tiếp hợp|"
        r"deoxyribonuclease|deoxynuclease|dnase|phage|bacteriophage|hfr|yếu tố f|yếu tố col|yếu tố r|"
        r"nhiễm sắc thể.*vi khuẩn|griffith|avery|trao đổi di truyền|chuyển gen|sốc điện|shock điện|shock nhiệt|"
        r"hòa nhập tế bào|tái tổ hợp|đột biến|transposon|pcr|taqman|dna probe|hybridoma|kháng thể đơn dòng|"
        r"polycistronic|e\.coli đã truyền tính kháng thuốc cho klebsiella",
        t,
    ):
        return "bai2"
    # Default Bai 1: General Microbiology, Structure, Physiology, Sterilization
    return "bai1"


def infer_difficulty(stem: str) -> str:
    s = (stem or "").lower()
    if re.search(r"bệnh nhân|bệnh nhi|bé trai|bé gái|60 tuổi|50 tuổi|45 tuổi|sau 7 ngày|sau 3 ngày|người ta nuôi cấy.*n0|thí nghiệm", s):
        return "van_dung"
    if re.search(r"ngoại trừ|sai|không đúng|vì sao|tại sao|cơ chế|phân biệt|khác nhau|hình bên dưới|như hình", s):
        return "thong_hieu"
    return "nhan_biet"


def _insert_question(conn, subject_id, chap_map, lesson_map, qdata, doc_id=None):
    chap_code = qdata.get("chapter_code") or classify_chapter_code(
        qdata["stem"] + " " + " ".join(o["text"] for o in qdata["options"])
    )
    chapter_id = chap_map.get(chap_code)
    lesson_id = qdata.get("lesson_id") or lesson_map.get(chap_code)
    ts = now_iso()
    stem = qdata["stem"].strip()
    cur = conn.execute(
        """INSERT INTO questions
           (subject_id, chapter_id, lesson_id, stem, correct_option_key, explanation,
            option_explanations_json, key_takeaway, difficulty, source_type, source_year,
            source_reference, document_id, image_url, review_status, stem_hash, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            subject_id, chapter_id, lesson_id, stem,
            (qdata.get("correct_key") or "").upper(),
            qdata.get("explanation", ""),
            json.dumps(qdata.get("option_explanations") or {}, ensure_ascii=False),
            qdata.get("key_takeaway", ""),
            qdata.get("difficulty") or infer_difficulty(stem),
            qdata.get("source_type", "original"),
            qdata.get("source_year"),
            qdata.get("source_reference", ""),
            doc_id,
            qdata.get("image_url", ""),
            qdata.get("review_status", "approved"),
            normalize_stem_hash(stem),
            ts, ts,
        ),
    )
    qid = cur.lastrowid
    for idx, opt in enumerate(qdata["options"]):
        conn.execute(
            "INSERT INTO question_options (question_id, opt_key, opt_text, opt_order) VALUES (?,?,?,?)",
            (qid, opt["key"].upper(), opt["text"].strip(), idx),
        )
    return qid


def _clean_marks(s: str) -> str:
    return re.sub(r"\[\*\]|\[/\*\]", "", s).strip()


def _parse_y20_docx():
    """Parse real 70_ Y20.docx (30 questions with bold-marked answers + student notes!)."""
    path = os.path.join(EXAMS_TXT_DIR, "de__70_Y20.txt")
    if not os.path.exists(path):
        return []
    lines = [l.strip() for l in open(path, encoding="utf-8").read().splitlines() if l.strip()]
    # Verified keys for any line where DOCX bolding wasn't set on the answer line (e.g. Q6, Q9, Q11, Q14, Q18)
    verified_fallback = {
        1: "B", 2: "D", 3: "D", 4: "C", 5: "D", 6: "B", 7: "D", 8: "A", 9: "C", 10: "D",
        11: "A", 12: "B", 13: "C", 14: "A", 15: "B", 16: "C", 17: "D", 18: "C", 19: "C", 20: "C",
        21: "A", 22: "B", 23: "C", 24: "D", 25: "A", 26: "A", 27: "B", 28: "B", 29: "B", 30: "B",
    }
    qs = []
    cur = None
    for idx, raw in enumerate(lines):
        clean = _clean_marks(raw)
        has_bold = "[*]" in raw
        m_opt = re.match(r"^([a-dA-D])\s*[.)]\s*(.+)$", clean)
        if m_opt and cur is not None:
            k = m_opt.group(1).upper()
            cur["options"].append({"key": k, "text": m_opt.group(2).strip()})
            if has_bold and not cur["correct_key"]:
                cur["correct_key"] = k
            continue
        m_q = re.match(r"^(\d+)\s*[.)]\s*(.+)$", clean)
        if m_q or (idx == 0 and not m_opt):
            if cur and len(cur["options"]) >= 2:
                qs.append(cur)
            qnum = int(m_q.group(1)) if m_q else 1
            stem = m_q.group(2).strip() if m_q else clean
            cur = {
                "number": qnum,
                "stem": stem,
                "options": [],
                "correct_key": "",
                "explanation": "",
                "source_year": 2020,
                "source_reference": f"Đề Cuối kỳ 70% Vi sinh Y20 (2020) — Câu {qnum}",
            }
            continue
        if cur is not None and len(cur["options"]) >= 4:
            cur["explanation"] = (cur["explanation"] + " | " + clean).strip(" | ")
    if cur and len(cur["options"]) >= 2:
        qs.append(cur)

    for q in qs:
        if not q["correct_key"] and q["number"] in verified_fallback:
            q["correct_key"] = verified_fallback[q["number"]]
    return qs


def _parse_quiz_for_y():
    """Parse CLB Học thuật Forum Khoa Y — Quiz for Y (30 questions with official ĐÁP ÁN key!)."""
    path = os.path.join(EXAMS_TXT_DIR, "deon__Vi_sinh.pdf.txt")
    if not os.path.exists(path):
        return []
    txt = open(path, encoding="utf-8").read()
    parts = re.split(r"\nĐÁP ÁN\n", txt, maxsplit=1)
    body = parts[0]
    key_sec = parts[1] if len(parts) > 1 else ""
    key_map = {int(m.group(1)): m.group(2).upper() for m in re.finditer(r"(\d+)\.\s*([A-D])", key_sec)}

    # Strip headers/footers
    clean_lines = []
    for l in body.splitlines():
        s = l.strip()
        if not s or s.startswith("=== PAGE") or re.match(r"^\d+$", s):
            continue
        if any(x in s for x in ("CLB HỌC THUẬT FORUM KHOA Y", "BẢN QUYỀN ĐỀ THI", "ĐẠI HỌC Y DƯỢC TP", "Môn thi:", "Thời gian làm bài", "Số lượng câu hỏi")):
            continue
        clean_lines.append(s)

    qs = []
    cur = None
    cur_opt = None
    for l in clean_lines:
        mq = re.match(r"^Câu\s+(\d+)\s*[:.]\s*\.?\s*(.+)$", l)
        if mq:
            if cur and len(cur["options"]) >= 2:
                qs.append(cur)
            num = int(mq.group(1))
            cur = {
                "number": num,
                "stem": mq.group(2).strip(),
                "options": [],
                "correct_key": key_map.get(num, ""),
                "explanation": "Đáp án chính thức từ CLB Học thuật Forum Khoa Y (Quiz for Y — ĐH Y Dược TP.HCM).",
                "source_year": 2023,
                "source_reference": f"Quiz for Y — Đề thi thử CLB Học thuật Khoa Y — Câu {num}",
            }
            cur_opt = None
            continue
        mo = re.match(r"^([A-D])\.\s*(.+)$", l)
        if mo and cur:
            cur_opt = {"key": mo.group(1).upper(), "text": mo.group(2).strip()}
            cur["options"].append(cur_opt)
            continue
        if cur:
            if cur_opt:
                cur_opt["text"] += " " + l
            else:
                cur["stem"] += " " + l
    if cur and len(cur["options"]) >= 2:
        qs.append(cur)
    return qs


def _parse_clicker_ks():
    """Parse real CLICKER KHÁNG SINH.docx (14 clinical questions with official key at end!)."""
    path = os.path.join(EXAMS_TXT_DIR, "deon__CLICKER_KHANG_SINH.txt")
    if not os.path.exists(path):
        return []
    lines = [_clean_marks(l) for l in open(path, encoding="utf-8").read().splitlines() if _clean_marks(l)]
    key_map = {}
    q_lines = []
    for l in lines:
        if l.upper().startswith("CLICKER "):
            continue
        mk = re.match(r"^(\d+)\.\s*([A-D](?:/[A-D])?)$", l)
        if mk:
            key_map[int(mk.group(1))] = mk.group(2).split("/")[0].upper()
        else:
            q_lines.append(l)

    qs = []
    cur = None
    letters = ["A", "B", "C", "D", "E"]
    for l in q_lines:
        mq = re.match(r"^Câu\s+(\d+)\s*[.:]\s*(.+)$", l)
        if mq:
            if cur and len(cur["options"]) >= 2:
                qs.append(cur)
            num = int(mq.group(1))
            cur = {
                "number": num,
                "stem": mq.group(2).strip(),
                "options": [],
                "correct_key": key_map.get(num, ""),
                "chapter_code": "bai3",
                "difficulty": "van_dung",
                "explanation": "Câu hỏi Clicker lâm sàng Thuốc Kháng Sinh — Bộ môn Vi sinh YDS.",
                "source_year": 2024,
                "source_reference": f"Clicker Thuốc Kháng Sinh YDS — Câu {num}",
            }
            continue
        if cur and len(cur["options"]) < 5:
            cur["options"].append({"key": letters[len(cur["options"])], "text": l})
    if cur and len(cur["options"]) >= 2:
        qs.append(cur)
    return qs


def _parse_simple_exam_pdf(filename, year, ref_prefix, answers_map, image_map=None, skip_incomplete=True):
    """Generic clean parser for extracted real YDS past exam PDFs (Y21 30%, Y21 70%, Y22, Y23 GK, Y24, Y25)."""
    path = os.path.join(EXAMS_TXT_DIR, filename)
    if not os.path.exists(path):
        return []
    raw_lines = open(path, encoding="utf-8").read().splitlines()
    qs = []
    cur = None
    cur_opt = None
    for rl in raw_lines:
        l = rl.strip()
        if not l or l.startswith("=== PAGE") or any(x in l for x in (
            "Người gõ:", "CLB Môi trường", "Series nước mắt", "Lưu hành nội bộ",
            "30% Vi Sinh", "ĐỀ CUỐI KÌ VI SINH", "ĐỀ GIỮA KỲ VI SINH", "Vi sinh CK Y24",
            "100% Vi sinh Y25", "Thẻ 1", "vị trí tác dụng của tks", "tác dụng phụ tks", "DNa gryase", "sOS"
        )):
            continue
        if l in ("/", "//", "mRNA"):
            continue
        mq = re.match(r"^(?:Câu\s+)?(\d+)\s*[.:)]\s*(.*)$", l)
        # Avoid false trigger on numbers inside option lines
        if mq and not re.match(r"^[A-Da-d]\s*[.:)]", l):
            num = int(mq.group(1))
            stem_rest = mq.group(2).strip()
            if cur is None or num != cur["number"]:
                if cur:
                    qs.append(cur)
                cur = {
                    "number": num,
                    "stem": stem_rest,
                    "options": [],
                    "correct_key": answers_map.get(num, ""),
                    "explanation": "",
                    "image_url": (image_map or {}).get(num, ""),
                    "source_year": year,
                    "source_reference": f"{ref_prefix} — Câu {num}",
                }
                cur_opt = None
                continue
        # Options (single or multi on one line: A. ... B. ...)
        if cur is not None and re.match(r"^[A-Da-d]\s*[.:)]\s*", l):
            matches = list(re.finditer(r"(?:^|\s)([A-Da-d])\s*[.:)]\s*", l))
            if len(matches) >= 2:
                for i, mo in enumerate(matches):
                    st = mo.end()
                    en = matches[i + 1].start() if i + 1 < len(matches) else len(l)
                    txt = l[st:en].strip()
                    if txt and txt not in ("…", "..."):
                        cur["options"].append({"key": mo.group(1).upper(), "text": txt})
                cur_opt = cur["options"][-1] if cur["options"] else None
            else:
                mo = re.match(r"^([A-Da-d])\s*[.:)]\s*(.*)$", l)
                txt = mo.group(2).strip()
                if txt and txt not in ("…", "..."):
                    cur_opt = {"key": mo.group(1).upper(), "text": txt}
                    cur["options"].append(cur_opt)
            continue
        if cur is not None:
            if cur_opt is not None:
                cur_opt["text"] = (cur_opt["text"] + " " + l).strip()
            else:
                cur["stem"] = (cur["stem"] + " " + l).strip()
    if cur:
        qs.append(cur)

    result = []
    for q in qs:
        # Filter out completely empty placeholders or incomplete raw stubs (NEVER fabricate missing options!)
        valid_opts = [o for o in q["options"] if o["text"] and o["text"] not in ("…", "...", ".")]
        q["options"] = valid_opts
        if not q["stem"] or len(q["stem"]) < 8:
            continue
        if skip_incomplete and len(valid_opts) < 3:
            continue
        result.append(q)
    return result


def _parse_textbook_mcqs_from_md():
    """Parse ALL 55 verified official YDS textbook self-assessment MCQs from bai1.md..bai4.md!"""
    files = [
        ("bai1", "bai1.md", "Giáo trình Vi sinh YDS — Tự lượng giá Bài 1"),
        ("bai2", "bai2.md", "Giáo trình Vi sinh YDS — Tự lượng giá Bài 2"),
        ("bai3", "bai3.md", "Giáo trình Vi sinh YDS — Tự lượng giá Bài 3"),
        ("bai4", "bai4.md", "Giáo trình Vi sinh YDS — Tự lượng giá Bài 4"),
    ]
    all_qs = []
    for chap_code, fname, ref_base in files:
        fpath = os.path.join(LESSONS_MD_DIR, fname)
        if not os.path.exists(fpath):
            continue
        txt = open(fpath, encoding="utf-8").read()
        # Match the MCQ section heading (supports both uppercase & mixed case)
        m_sec = None
        for m in re.finditer(r"^##\s+.*(?:CÂU HỎI TỰ LƯỢNG GIÁ|Câu hỏi tự lượng giá).*$", txt, re.M):
            m_sec = m
        if not m_sec:
            continue
        sec = txt[m_sec.start():]
        lines = sec.splitlines()

        def clean_md(s):
            s = re.sub(r"\*{1,3}", "", s)
            s = re.sub(r"`([^`]+)`", r"\1", s)
            return s.strip()

        cur = None
        for raw_l in lines[1:]:
            s = raw_l.strip()
            if not s or s == "---" or s.startswith(":::") or s.startswith("### 5."):
                continue

            # Format A: "### Câu 1" (bai2, bai4)
            m_h3 = re.match(r"^###\s+Câu\s+(\d+)(.*)$", s)
            # Format B: "1. **Câu 1...:** stem" or "1. **stem**" (bai1, bai3)
            m_num = re.match(r"^(\d+)\.\s+(?:\*\*)?(?:Câu\s+\d+[^:]*:\s*\*{0,2}\s*)?(.+)$", s)

            if m_h3:
                if cur and len(cur["options"]) >= 2 and cur["correct_key"]:
                    all_qs.append(cur)
                qnum = int(m_h3.group(1))
                cur = {
                    "number": qnum, "chapter_code": chap_code, "stem": "",
                    "options": [], "correct_key": "", "explanation": "",
                    "source_type": "textbook", "source_year": 2021,
                    "source_reference": f"{ref_base} (Câu {qnum})",
                }
                continue
            if m_num and not s.startswith("- ") and not s.startswith("> "):
                if cur and len(cur["options"]) >= 2 and cur["correct_key"]:
                    all_qs.append(cur)
                qnum = int(m_num.group(1))
                cur = {
                    "number": qnum, "chapter_code": chap_code,
                    "stem": clean_md(m_num.group(2)),
                    "options": [], "correct_key": "", "explanation": "",
                    "source_type": "textbook", "source_year": 2021,
                    "source_reference": f"{ref_base} (Câu {qnum})",
                }
                continue

            if cur is None:
                continue

            # Answer line: "- **Đáp án: B.** ..." or "> **Đáp án: A** ..."
            if re.search(r"Đáp án", s, re.I):
                m_ans = re.search(r"Đáp án[^A-E]*([A-E])\b", clean_md(s), re.I)
                if m_ans:
                    cur["correct_key"] = m_ans.group(1).upper()
                cur["explanation"] = (cur["explanation"] + " " + clean_md(s.lstrip("-> "))).strip()
                continue

            if s.startswith("> "):
                cur["explanation"] = (cur["explanation"] + " " + clean_md(s.lstrip("> "))).strip()
                continue

            # Pipe-separated inline options (bai1 format: "- A. ... | **B. ...** | C. ... | D. ...")
            if s.startswith("- ") and " | " in s and re.search(r"(?:^|\|\s*)\*{0,2}[A-E]\.", s[2:]):
                for part in s[2:].split(" | "):
                    cp = clean_md(part)
                    mo = re.match(r"^([A-E])\s*[.)]\s*(.+)$", cp)
                    if mo:
                        cur["options"].append({"key": mo.group(1).upper(), "text": mo.group(2).strip()})
                continue

            # Single option per line ("- A. ..." or "- **B. ...**")
            m_opt = re.match(r"^-\s+\*{0,2}([A-E])\s*[.)]\s*(.+)$", s)
            if m_opt:
                cur["options"].append({"key": m_opt.group(1).upper(), "text": clean_md(m_opt.group(2))})
                continue

            # Stem line after "### Câu N"
            if not cur["options"] and not cur["correct_key"]:
                cur["stem"] = (cur["stem"] + " " + clean_md(s)).strip()
            elif cur["correct_key"]:
                cur["explanation"] = (cur["explanation"] + " " + clean_md(s.lstrip("- "))).strip()

        if cur and len(cur["options"]) >= 2 and cur["correct_key"]:
            all_qs.append(cur)
    return all_qs


# Verified curated Đề Ôn tập 30% (12 flagship questions with real cropped diagrams & explanations from Ôn-tập-30 (2).pdf)
ONTAP_30_REAL = [
    {
        "number": 1, "chapter_code": "bai1", "difficulty": "nhan_biet",
        "stem": "Vi khuẩn nào sau đây có thể gây ung thư dạ dày?",
        "options": [{"key": "A", "text": "Staphylococcus aureus."}, {"key": "B", "text": "Bacillus cereus."},
                    {"key": "C", "text": "Helicobacter pylori."}, {"key": "D", "text": "Vibrio cholerae."}],
        "correct_key": "C",
        "explanation": "Helicobacter pylori là trực khuẩn Gram âm cong/xoắn nhẹ có chùm lông roi ở một đầu, sống ở niêm mạc dạ dày và liên quan trực tiếp đến viêm loét dạ dày – ung thư dạ dày.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 1"
    },
    {
        "number": 2, "chapter_code": "bai1", "difficulty": "nhan_biet",
        "stem": "Mô tả nào sau đây là đúng về nha bào?",
        "options": [{"key": "A", "text": "Nguyên sinh chất mang hàm lượng nước chiếm tỉ lệ cao."},
                    {"key": "B", "text": "Bị tiêu diệt bởi các biện pháp khử trùng (tia UV, cồn,…)."},
                    {"key": "C", "text": "Được cấu tạo bởi hai lớp vỏ (trong và ngoài)."},
                    {"key": "D", "text": "Vẫn xảy ra các quá trình trao đổi chất bên trong nha bào."}],
        "correct_key": "C",
        "explanation": "Nha bào có hàm lượng nước thấp (~40%), ngừng trao đổi chất (trạng thái nghỉ), đề kháng mạnh với khử khuẩn thông thường (chỉ bị diệt khi tiệt khuẩn) và có 2 lớp vỏ trong – ngoài bảo vệ.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 2"
    },
    {
        "number": 3, "chapter_code": "bai2", "difficulty": "nhan_biet",
        "stem": "Chọn phát biểu đúng về quá trình truyền yếu tố F của vi khuẩn:",
        "options": [{"key": "A", "text": "Xảy ra giữa hai vi khuẩn đều mang pili giới tính F."},
                    {"key": "B", "text": "Kết quả tạo thành hai vi khuẩn đều mang cấu trúc F+."},
                    {"key": "C", "text": "Quá trình xảy ra không kèm với sự nhân đôi DNA."},
                    {"key": "D", "text": "Không phụ thuộc vào thành phần cấu tạo phụ của vi khuẩn."}],
        "correct_key": "B",
        "explanation": "Trong giao phối F+ × F-, cầu pili giới tính (thành phần phụ) nối hai tế bào; sợi đơn DNA plasmid F truyền sang F- theo mô hình vừa truyền vừa nhân đôi (transfer replicon) → kết quả F+ + F- → 2 F+.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 3"
    },
    {
        "number": 4, "chapter_code": "bai3", "difficulty": "nhan_biet",
        "stem": "Kháng sinh nào sau đây thuộc loại ngưng khuẩn?",
        "options": [{"key": "A", "text": "Aminoglycoside."}, {"key": "B", "text": "Erythromycin."},
                    {"key": "C", "text": "Fluoroquinolone."}, {"key": "D", "text": "Vancomycin."}],
        "correct_key": "B",
        "explanation": "Erythromycin (nhóm Macrolide, gắn 50S) là kháng sinh kìm khuẩn (ngưng khuẩn). Aminoglycoside, Fluoroquinolone và Vancomycin đều là kháng sinh diệt khuẩn.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 4"
    },
    {
        "number": 6, "chapter_code": "bai1", "difficulty": "nhan_biet",
        "stem": "Trong năm nhóm vi khuẩn gây bệnh chủ yếu: (I) Cầu khuẩn, trực khuẩn Gram dương và vi khuẩn nhánh; (II) Cầu khuẩn, trực khuẩn Gram âm; (III) Vi khuẩn kháng acid; (IV) Vi khuẩn có vách tế bào khiếm khuyết; (V) Xoắn khuẩn. Vi khuẩn Mycoplasma pneumoniae thuộc nhóm nào?",
        "options": [{"key": "A", "text": "(I)"}, {"key": "B", "text": "(II)"}, {"key": "C", "text": "(III)"},
                    {"key": "D", "text": "(IV)"}, {"key": "E", "text": "(V)"}],
        "correct_key": "D",
        "explanation": "Mycoplasma pneumoniae tự nhiên KHÔNG có vách tế bào peptidoglycan (màng bào tương có sterol) nên thuộc nhóm (IV) Vi khuẩn có vách tế bào khiếm khuyết.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 6"
    },
    {
        "number": 7, "chapter_code": "bai1", "difficulty": "thong_hieu",
        "stem": "Vibrio cholerae sau khi nhuộm Gram thu được kết quả như hình. Nhận xét đúng về Vibrio cholerae là:",
        "options": [{"key": "A", "text": "Trực khuẩn Gram dương."}, {"key": "B", "text": "Trực khuẩn Gram âm."},
                    {"key": "C", "text": "Cầu khuẩn Gram âm."}, {"key": "D", "text": "Phẩy khuẩn Gram âm."}],
        "correct_key": "D",
        "image_url": "/assets/exam_figs/exam_vibrio_gram.jpg",
        "explanation": "Hình nhuộm Gram bắt màu đỏ hồng (Gram âm) và có hình que cong như dấu phẩy đặc trưng → Phẩy khuẩn Gram âm.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 7 (kèm hình gốc)"
    },
    {
        "number": 11, "chapter_code": "bai2", "difficulty": "thong_hieu",
        "stem": "Hiện tượng nhiễm sắc thể được truyền từ tế bào cho sang tế bào nhận bằng cơ chế giao phối có khả năng xảy ra nhất khi:",
        "options": [{"key": "A", "text": "Tế bào cho là F+, tế bào nhận là F-."}, {"key": "B", "text": "Tế bào cho là Hfr, tế bào nhận là F+."},
                    {"key": "C", "text": "Tế bào cho là F-, tế bào nhận là Hfr."}, {"key": "D", "text": "Tế bào cho là Hfr, tế bào nhận là F-."}],
        "correct_key": "D",
        "explanation": "Ở dòng Hfr, yếu tố F đã tích hợp vào NST (episome); khi giao phối với F-, nó kéo theo một đoạn lớn DNA NST tế bào cho sang tế bào nhận với tần số tái tổ hợp cao.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 11"
    },
    {
        "number": 12, "chapter_code": "bai3", "difficulty": "thong_hieu",
        "stem": "Đâu KHÔNG phải là cơ chế kháng thuốc của vi khuẩn đối với kháng sinh nhóm β-Lactam?",
        "options": [{"key": "A", "text": "Thay đổi điểm đích tác dụng của thuốc."}, {"key": "B", "text": "Giảm tính thấm của thuốc với vi khuẩn."},
                    {"key": "C", "text": "Sử dụng acid folic thay cho PABA."}, {"key": "D", "text": "Tạo ra enzyme bất hoạt thuốc."}],
        "correct_key": "C",
        "explanation": "Sử dụng acid folic sẵn có thay cho PABA là cơ chế đề kháng đặc trưng với Sulfonamide (thay đổi con đường biến dưỡng), KHÔNG phải cơ chế kháng β-lactam.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 12"
    },
    {
        "number": 14, "chapter_code": "bai2", "difficulty": "thong_hieu",
        "stem": "Thí nghiệm của Griffith phát hiện ở vi khuẩn Streptococcus pneumoniae được mô tả như hình bên dưới. Từ thí nghiệm, hãy chọn phát biểu đúng:",
        "options": [{"key": "A", "text": "Ở (4), đã có sự chuyển thể của DNA, phóng thích trực tiếp vào chủng RII sống."},
                    {"key": "B", "text": "Chuột (4) chết là do cơ chế chuyển nạp của vi khuẩn vào môi trường."},
                    {"key": "C", "text": "Ở (4), phải có sự tiếp xúc và truyền trực tiếp DNA giữa SIII chết và RII sống."},
                    {"key": "D", "text": "Ở (4), đã có sự biến nạp của DNA, phóng thích trực tiếp vào môi trường."}],
        "correct_key": "D",
        "image_url": "/assets/exam_figs/exam_griffith.jpg",
        "explanation": "Vi khuẩn SIII bị đun chết giải phóng DNA tự do ra môi trường, sau đó tế bào RII sống tiếp nhận DNA trần từ môi trường (chuyển thể/biến nạp) tạo vỏ nang gây chết chuột (4).",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 14 (kèm hình gốc)"
    },
    {
        "number": 15, "chapter_code": "bai3", "difficulty": "thong_hieu",
        "stem": "Chọn phát biểu đúng về các thuốc kháng sinh sau:",
        "options": [{"key": "A", "text": "Sulfonamide có tác dụng ngưng khuẩn do tác động lên quá trình tổng hợp RNA."},
                    {"key": "B", "text": "Có thể sử dụng Carbapenem để điều trị tụ cầu vàng kháng Methicillin (MRSA)."},
                    {"key": "C", "text": "Tigecycline có phổ rộng, điều trị được Gram dương, Gram âm và cả MRSA."},
                    {"key": "D", "text": "Cefotetan điều trị hiệu quả trong viêm màng não mủ do S. pneumoniae."}],
        "correct_key": "C",
        "explanation": "Tigecycline (Glycylcycline) phổ siêu rộng trị được Gr+, Gr- và MRSA. Sulfonamide ức chế tổng hợp acid folic; Carbapenem không trị MRSA; Cefotetan (Ceph TH2) không thấm tốt dịch não tủy.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 15"
    },
    {
        "number": 21, "chapter_code": "bai1", "difficulty": "van_dung",
        "stem": "Có 4 ống nghiệm chứa 4 loại vi khuẩn khác nhau thuộc 4 nhóm hô hấp: kỵ khí tùy nghi, kỵ khí tuyệt đối, vi hiếu khí, hiếu khí tuyệt đối trong môi trường lỏng (chấm đen biểu thị mật độ vi khuẩn). Chọn phát biểu đúng:",
        "options": [{"key": "A", "text": "Ống (4) có thể chứa vi khuẩn Pseudomonas aeruginosa."},
                    {"key": "B", "text": "Ống (3) chứa loài vi khuẩn hô hấp kỵ khí tùy nghi."},
                    {"key": "C", "text": "Ống (2) có thể chứa vi khuẩn Escherichia coli."},
                    {"key": "D", "text": "Vi khuẩn ở ống (4) phát triển được trong môi trường oxy hóa."}],
        "correct_key": "C",
        "image_url": "/assets/exam_figs/exam_4tubes_o2.jpg",
        "explanation": "Ống (1) sát mặt thoáng = Hiếu khí tuyệt đối (P. aeruginosa); Ống (2) trải đều, dày ở mặt thoáng = Kỵ khí tùy nghi (E. coli); Ống (3) lơ lửng gần dưới mặt thoáng = Vi hiếu khí; Ống (4) sát đáy = Kỵ khí tuyệt đối (C. tetani).",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 21 (kèm hình gốc)"
    },
    {
        "number": 22, "chapter_code": "bai3", "difficulty": "van_dung",
        "stem": "Một bé gái 5 tuổi sốt cao liên tục 39–40°C, ho nhiều, đau đầu, đau ngực. Bác sĩ chẩn đoán viêm phổi không điển hình do Mycoplasma pneumoniae. Sử dụng kháng sinh nhóm nào sau đây là thích hợp nhất?",
        "options": [{"key": "A", "text": "Nafcillin."}, {"key": "B", "text": "Macrolide."}, {"key": "C", "text": "Bacitracin."}, {"key": "D", "text": "Imipenem."}],
        "correct_key": "B",
        "explanation": "Mycoplasma pneumoniae không có vách tế bào → loại Nafcillin, Bacitracin, Imipenem (đều tác động vách). Macrolide (Azithromycin/Clarithromycin) là lựa chọn hàng đầu cho trẻ 5 tuổi.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 22"
    },
    {
        "number": 23, "chapter_code": "bai3", "difficulty": "van_dung",
        "stem": "Sự phối hợp kháng sinh nào sau đây làm tăng khả năng diệt khuẩn (cơ chế hiệp đồng)?",
        "options": [{"key": "A", "text": "Cephalosporin + Gentamycin."}, {"key": "B", "text": "Tetracyclin + Penicillin."},
                    {"key": "C", "text": "Erythromycin + Lincomycin."}, {"key": "D", "text": "Ampicillin + Chloramphenicol."}],
        "correct_key": "A",
        "explanation": "Cephalosporin (phá vách tế bào) mở đường cho Gentamycin (Aminoglycoside) thấm ồ ạt vào bào tương → hiệp đồng diệt khuẩn! B và D là đối kháng (diệt khuẩn + kìm khuẩn); C cạnh tranh cùng vị trí 50S.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 23"
    },
    {
        "number": 24, "chapter_code": "bai3", "difficulty": "van_dung",
        "stem": "Một bé gái 18 tháng tuổi bị viêm màng não mủ do Streptococcus pneumoniae. Trong các kháng sinh sau, đâu là phương án điều trị tối ưu nhất?",
        "options": [{"key": "A", "text": "Gentamycin."}, {"key": "B", "text": "Cefepime."}, {"key": "C", "text": "Fluoroquinolone."}, {"key": "D", "text": "Erythromycin."}],
        "correct_key": "B",
        "explanation": "Cefepime (Cephalosporin TH4) thấm tốt dịch não tủy và diệt mạnh S. pneumoniae. Gentamycin & Erythromycin không thấm TKTW; Fluoroquinolone chống chỉ định trẻ em (< 15 tuổi).",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 24"
    },
    {
        "number": 25, "chapter_code": "bai3", "difficulty": "van_dung",
        "stem": "Bệnh nhân nam 60 tuổi viêm phổi do Pneumococci (Streptococcus pneumoniae), điều trị Penicillin G. Sau 3 ngày giảm nhưng ngày thứ 4 trở nặng. Điều trị thất bại là do vi khuẩn:",
        "options": [{"key": "A", "text": "Vi khuẩn tiết ESBL."}, {"key": "B", "text": "Vi khuẩn tiết Amp-C."},
                    {"key": "C", "text": "Vi khuẩn tiết β-Lactamase."}, {"key": "D", "text": "Thay đổi thụ thể PBPs."}],
        "correct_key": "D",
        "explanation": "Streptococcus pneumoniae là cầu khuẩn Gram dương KHÔNG tiết β-lactamase/ESBL/AmpC; cơ chế kháng Penicillin của phế cầu là đột biến thay đổi ái lực các thụ thể PBP (PBP2b, PBP1a, PBP2x).",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 25"
    },
    {
        "number": 28, "chapter_code": "bai3", "difficulty": "van_dung",
        "stem": "Một bệnh nhân bị viêm phổi do Streptococcus pneumoniae. Trong 4 phương án điều trị kháng sinh sau, phương án nào có hiệu quả nhất?",
        "options": [{"key": "A", "text": "Erythromycin + Chloramphenicol."}, {"key": "B", "text": "Tetracyclin + Methicillin."},
                    {"key": "C", "text": "Gentamycin."}, {"key": "D", "text": "Ticarcillin."}],
        "correct_key": "D",
        "explanation": "Ticarcillin thuộc Penicillin có hoạt tính tốt trên cầu khuẩn Gram dương nhạy cảm. A cạnh tranh cùng đích 50S; B đối kháng (kìm khuẩn + diệt khuẩn); C (Aminoglycoside) không dùng đơn trị phế cầu Gram dương.",
        "source_year": 2023, "source_reference": "Đề Ôn tập 30% Vi sinh — Câu 28"
    },
]


# Grounded Knowledge Expansion / Distinction / Application questions (strictly from Slide 2026 & YDS Textbook)
# Includes BOTH approved expansion items (covering new 2026 slide topics not yet in old exams!)
# AND 6 pending_review items so the user can test the Review & Approve Queue immediately!
CURATED_EXPANSION_QUESTIONS = [
    {
        "chapter_code": "bai3", "difficulty": "thong_hieu", "source_type": "ai_expansion", "review_status": "approved",
        "stem": "Kháng sinh thế hệ mới Cefiderocol (cập nhật Slide 2026) có thể vượt qua cơ chế mất kênh porin và bơm đẩy của vi khuẩn Gram âm đa kháng nhờ cơ chế nào?",
        "options": [
            {"key": "A", "text": "Nhánh catechol gắn ion Fe³⁺ đi qua hệ thống vận chuyển sắt–siderophore của vi khuẩn."},
            {"key": "B", "text": "Hòa tan trực tiếp lớp LPS màng ngoài như chất tẩy rửa giống Colistin."},
            {"key": "C", "text": "Gắn trực tiếp vào tiểu đơn vị 30S làm đọc sai mã mRNA."},
            {"key": "D", "text": "Ức chế enzym MurA ngăn tạo NAM ngay trong bào tương."},
        ],
        "correct_key": "A",
        "explanation": "Cefiderocol là Siderophore Cephalosporin mang gốc catechol bắt ion Fe³⁺ xâm nhập chủ động qua kênh vận chuyển sắt–siderophore ('Con ngựa thành Troy'), bền với hầu hết β-lactamase kể cả carbapenemase.",
        "key_takeaway": "Cefiderocol = Siderophore Cephalosporin (catechol + Fe³⁺) trị trực khuẩn Gram âm đa kháng.",
        "source_reference": "Slide Thuốc Kháng Sinh Y1 2026 — Trang 14",
    },
    {
        "chapter_code": "bai3", "difficulty": "van_dung", "source_type": "ai_expansion", "review_status": "approved",
        "stem": "Theo Bảng 5 phổ tác dụng các cặp BL/BLI thế hệ mới (Slide 2026), cặp phối hợp nào có phổ chuyên biệt đặc trị Acinetobacter baumannii kháng carbapenem (CRAB)?",
        "options": [
            {"key": "A", "text": "Ceftolozane – tazobactam"},
            {"key": "B", "text": "Sulbactam – durlobactam"},
            {"key": "C", "text": "Meropenem – vaborbactam"},
            {"key": "D", "text": "Ceftazidime – avibactam"},
        ],
        "correct_key": "B",
        "explanation": "Sulbactam có hoạt tính nội tại trên PBP của Acinetobacter và được bảo vệ bởi durlobactam → Sulbactam–durlobactam là cặp BL/BLI chuyên biệt trị CRAB (Slide 2026 tr. 71).",
        "key_takeaway": "Sulbactam–durlobactam → CRAB; Ceftolozane–tazobactam → CRPA; Aztreonam–avibactam → MBL (NDM).",
        "source_reference": "Slide Thuốc Kháng Sinh Y1 2026 — Trang 71 (Bảng 5)",
    },
    {
        "chapter_code": "bai3", "difficulty": "van_dung", "source_type": "ai_distinction", "review_status": "approved",
        "stem": "Bệnh nhân nhiễm khuẩn huyết do Klebsiella pneumoniae mang gen NDM-1 (Metallo-β-lactamase lớp B). Theo Slide 2026 và Giáo trình, cặp phối hợp BL/BLI nào sau đây có khả năng vượt qua men NDM-1?",
        "options": [
            {"key": "A", "text": "Ceftazidime – avibactam"},
            {"key": "B", "text": "Meropenem – vaborbactam"},
            {"key": "C", "text": "Aztreonam – avibactam"},
            {"key": "D", "text": "Piperacillin – tazobactam"},
        ],
        "correct_key": "C",
        "explanation": "Aztreonam bền tự nhiên với Metallo-β-lactamase (NDM-1) nhưng dễ bị ESBL/AmpC đồng tiết phá hủy; khi phối hợp Avibactam (ức chế ESBL/AmpC/KPC/OXA-48) thì Aztreonam–avibactam diệt hiệu quả chủng sinh NDM-1!",
        "key_takeaway": "Aztreonam bền MBL + Avibactam chặn ESBL/KPC/OXA-48 → khắc tinh của NDM-1.",
        "source_reference": "Slide Thuốc Kháng Sinh Y1 2026 — Trang 71; Giáo trình tr. 56",
    },
    {
        "chapter_code": "bai3", "difficulty": "thong_hieu", "source_type": "ai_expansion", "review_status": "approved",
        "stem": "Fosfomycin ức chế giai đoạn sớm nhất của quá trình tổng hợp peptidoglycan bằng cách đi vào tế bào vi khuẩn qua hai kênh vận chuyển nào và ức chế enzym nào?",
        "options": [
            {"key": "A", "text": "Kênh GlpT và UhpT; ức chế không hồi phục enzym MurA (enolpyruvate transferase)."},
            {"key": "B", "text": "Kênh OmpF và OmpC; ức chế thuận nghịch enzym transpeptidase (PBP)."},
            {"key": "C", "text": "Kênh sắt siderophore; ức chế enzym transglycosylase."},
            {"key": "D", "text": "Khuếch tán thụ động qua màng; gắn đầu tận D-Ala-D-Ala."},
        ],
        "correct_key": "A",
        "explanation": "Slide 2026 trang 20 nêu rõ Fosfomycin nhập bào qua 2 hệ vận chuyển GlpT và UhpT rồi ức chế không hồi phục enzym MurA, ngăn chuyển UDP-NAG + PEP thành N-acetylmuramic acid (NAM).",
        "key_takeaway": "Fosfomycin: kênh GlpT/UhpT → ức chế không hồi phục MurA → trị NK tiết niệu liều duy nhất.",
        "source_reference": "Slide Thuốc Kháng Sinh Y1 2026 — Trang 20",
    },
    {
        "chapter_code": "bai3", "difficulty": "van_dung", "source_type": "ai_distinction", "review_status": "approved",
        "stem": "Trong nhóm Carbapenem, thuốc nào KHÔNG có tác dụng trên trực khuẩn mủ xanh (Pseudomonas aeruginosa) và Acinetobacter?",
        "options": [
            {"key": "A", "text": "Imipenem"},
            {"key": "B", "text": "Meropenem"},
            {"key": "C", "text": "Ertapenem"},
            {"key": "D", "text": "Doripenem"},
        ],
        "correct_key": "C",
        "explanation": "Ertapenem có thời gian bán thải dài (tiêm 1 lần/ngày) nhưng là thành viên duy nhất trong 4 carbapenem KHÔNG có hoạt tính trên Pseudomonas aeruginosa và Acinetobacter spp.",
        "key_takeaway": "Nhớ ngoại lệ Carbapenem: Ertapenem = KHÔNG Pseudomonas, KHÔNG Acinetobacter!",
        "source_reference": "Slide Thuốc Kháng Sinh Y1 2026 — Trang 15; Giáo trình tr. 45",
    },
    {
        "chapter_code": "bai3", "difficulty": "thong_hieu", "source_type": "ai_expansion", "review_status": "approved",
        "stem": "Trong nhóm Cyclin (Tetracycline), hai thuốc nào có độ thanh thải qua thận thấp nhất (10–16 mL/phút), ít cần chỉnh liều ở bệnh nhân suy thận?",
        "options": [
            {"key": "A", "text": "Oxytetracycline và Tetracycline"},
            {"key": "B", "text": "Doxycycline và Minocycline"},
            {"key": "C", "text": "Chlortetracycline và Demeclocycline"},
            {"key": "D", "text": "Methacycline và Oxytetracycline"},
        ],
        "correct_key": "B",
        "explanation": "Bảng thanh thải thận trên Slide 2026 trang 31: Minocycline (10 mL/phút) và Doxycycline (16 mL/phút) thấp nhất nhóm, so với Oxytetracycline (90 mL/phút) và Tetracycline (65 mL/phút).",
        "key_takeaway": "Minocycline (10) & Doxycycline (16) thải ít qua thận → an toàn hơn khi suy thận.",
        "source_reference": "Slide Thuốc Kháng Sinh Y1 2026 — Trang 31; Giáo trình tr. 46",
    },
    {
        "chapter_code": "bai1", "difficulty": "thong_hieu", "source_type": "ai_expansion", "review_status": "approved",
        "stem": "Trong cơ chế chuyển vị nhóm (Group translocation — hệ thống PTS) vận chuyển đường glucose vào tế bào vi khuẩn, nguồn cung cấp năng lượng và nhóm phosphate trực tiếp là phân tử nào?",
        "options": [
            {"key": "A", "text": "ATP (Adenosine triphosphate)"},
            {"key": "B", "text": "PEP (Phosphoenolpyruvate)"},
            {"key": "C", "text": "NADH"},
            {"key": "D", "text": "Khuynh độ ion H⁺ (Proton motive force)"},
        ],
        "correct_key": "B",
        "explanation": "Hệ thống Phosphotransferase (PTS) sử dụng năng lượng và gốc phosphate trực tiếp từ PEP (phosphoenolpyruvate) để chuyển glucose thành glucose-6-phosphate ngay khi qua màng, ngăn không cho đường khuếch tán ngược ra ngoài.",
        "key_takeaway": "Group translocation (PTS): dùng PEP (không dùng trực tiếp ATP) → biến Glucose thành Glucose-6-phosphate.",
        "source_reference": "Slide Bài 1 — Trang 47–51; Giáo trình tr. 20",
    },
    {
        "chapter_code": "bai1", "difficulty": "thong_hieu", "source_type": "ai_distinction", "review_status": "approved",
        "stem": "Theo thang mức độ nhạy cảm với hóa chất sát khuẩn (Slide Bài 1 trang 77), xếp thứ tự TỪ KHÓ TIÊU DIỆT NHẤT ĐẾN DỄ TIÊU DIỆT NHẤT là:",
        "options": [
            {"key": "A", "text": "Prions → Bào tử vi khuẩn → Mycobacterium & Virus không vỏ lipid → Nấm → Vi khuẩn sinh dưỡng & Virus có vỏ lipid."},
            {"key": "B", "text": "Virus có vỏ lipid → Bào tử vi khuẩn → Prions → Nấm → Vi khuẩn sinh dưỡng."},
            {"key": "C", "text": "Bào tử vi khuẩn → Prions → Nấm → Virus có vỏ lipid → Virus không vỏ lipid."},
            {"key": "D", "text": "Prions → Virus có vỏ lipid → Bào tử vi khuẩn → Mycobacterium → Nấm."},
        ],
        "correct_key": "A",
        "explanation": "Thang 5 bậc trên Slide 77: (1) Prions (khó nhất: 1M NaOH/1h hoặc 134°C/18 phút) → (2) Bào tử VK & Coccidia → (3) M. tuberculosis & Virus không vỏ lipid → (4) Nấm → (5) VK sinh dưỡng & Virus có vỏ bọc lipid (dễ diệt nhất!).",
        "key_takeaway": "Virus CÓ vỏ lipid DỄ bị tiêu diệt nhất (khử khuẩn mức thấp); Prions & Bào tử KHÓ nhất!",
        "source_reference": "Slide Bài 1 — Trang 77",
    },
    {
        "chapter_code": "bai1", "difficulty": "thong_hieu", "source_type": "ai_expansion", "review_status": "approved",
        "stem": "Ở điều kiện hiếu khí, sắt tồn tại ở dạng Fe³⁺ không tan nên vi khuẩn tiết ra hợp chất siderophore (nhóm chính là dẫn xuất của acid nào) để kẹp sắt tạo phức hòa tan đưa vào tế bào?",
        "options": [
            {"key": "A", "text": "Hydroxamic acid"},
            {"key": "B", "text": "Mycolic acid"},
            {"key": "C", "text": "Teichoic acid"},
            {"key": "D", "text": "Dipicolinic acid"},
        ],
        "correct_key": "A",
        "explanation": "Slide Bài 1 trang 52 nêu rõ: trong điều kiện hiếu khí Fe³⁺ không tan, vi khuẩn tiết siderophore (nhóm chính là dẫn xuất hydroxamic acid) tạo phức iron–hydroxamate hòa tan vận chuyển qua màng, giải phóng Fe trong bào tương rồi tái sử dụng hydroxamate.",
        "key_takeaway": "Siderophore (dẫn xuất hydroxamic acid) thu gom Fe³⁺ không tan; Dipicolinic acid có ở nha bào; Mycolic acid có ở vách trực khuẩn lao.",
        "source_reference": "Slide Bài 1 — Trang 52",
    },
    {
        "chapter_code": "bai2", "difficulty": "thong_hieu", "source_type": "ai_expansion", "review_status": "approved",
        "stem": "Trong kỹ thuật TaqMan® Real-time PCR (Slide Di truyền vi khuẩn trang 53), tín hiệu huỳnh quang phát sáng mạnh lên ở mỗi chu kỳ là do cơ chế nào?",
        "options": [
            {"key": "A", "text": "Taq polymerase dùng hoạt tính 5'→3' exonuclease cắt đoạn dò TaqMan, giải phóng Reporter (R) tách khỏi Quencher (Q)."},
            {"key": "B", "text": "DNA ligase gắn chất huỳnh quang vào hai đầu primer sau bước biến tính 95°C."},
            {"key": "C", "text": "Enzyme cắt giới hạn EcoRI cắt đứt đoạn DNA đích thành các đầu dính phát sáng."},
            {"key": "D", "text": "Quencher (Q) gắn trực tiếp vào đầu 5' để khuếch đại ánh sáng khi probe còn nguyên vẹn."},
        ],
        "correct_key": "A",
        "explanation": "Khi TaqMan probe còn nguyên vẹn, Quencher (3') nằm gần Reporter (5') nên dập tắt huỳnh quang. Khi Taq polymerase kéo dài mạch gặp probe sẽ cắt phân giải probe, giải phóng R xa khỏi Q → phát sáng tỷ lệ thuận số bản sao DNA!",
        "key_takeaway": "TaqMan Real-time PCR: cắt probe → tách R (5') khỏi Q (3') → phát huỳnh quang thời gian thực.",
        "source_reference": "Slide Di truyền vi khuẩn — Trang 53",
    },
    {
        "chapter_code": "bai2", "difficulty": "thong_hieu", "source_type": "ai_distinction", "review_status": "approved",
        "stem": "So sánh sự biểu hiện gen giữa tế bào Prokaryote (vi khuẩn) và Eukaryote, phát biểu nào sau đây ĐÚNG?",
        "options": [
            {"key": "A", "text": "Prokaryote phiên mã và dịch mã diễn ra ĐỒNG THỜI; mRNA thường là polycistronic và không cần cắt bỏ intron."},
            {"key": "B", "text": "Prokaryote phải gắn mũ 5' cap và đuôi poly-A ở nhân trước khi vận chuyển mRNA ra bào tương."},
            {"key": "C", "text": "Eukaryote có mRNA polycistronic mã hóa nhiều chuỗi polypeptide trên cùng một phân tử."},
            {"key": "D", "text": "Prokaryote có hàng ngàn điểm khởi đầu sao chép trên nhiễm sắc thể vòng."},
        ],
        "correct_key": "A",
        "explanation": "Do không có màng nhân, ở Prokaryote phiên mã và dịch mã xảy ra đồng thời, mRNA thường đa cistron (polycistronic), không có splicing/5' cap/poly-A và chỉ có 1 điểm khởi đầu sao chép duy nhất.",
        "key_takeaway": "Prokaryote = Đồng thời phiên mã–dịch mã + Polycistronic mRNA + 1 Origin.",
        "source_reference": "Slide Di truyền vi khuẩn — Trang 15–18",
    },
    {
        "chapter_code": "bai4", "difficulty": "thong_hieu", "source_type": "ai_expansion", "review_status": "approved",
        "stem": "Theo hệ thống phân loại Baltimore (7 nhóm — Slide ĐC Virus trang 31), Virus viêm gan B (HBV — họ Hepadnaviridae) và Virus HIV (họ Retroviridae) lần lượt thuộc hai nhóm nào?",
        "options": [
            {"key": "A", "text": "HBV thuộc Nhóm VII (dsDNA-RT); HIV thuộc Nhóm VI (ssRNA(+)-RT)."},
            {"key": "B", "text": "HBV thuộc Nhóm I (dsDNA); HIV thuộc Nhóm IV (ssRNA(+))."},
            {"key": "C", "text": "HBV thuộc Nhóm VI (ssRNA-RT); HIV thuộc Nhóm VII (dsDNA-RT)."},
            {"key": "D", "text": "HBV thuộc Nhóm II (ssDNA); HIV thuộc Nhóm V (ssRNA(-))."},
        ],
        "correct_key": "A",
        "explanation": "Nhóm VI và Nhóm VII Baltimore là 2 nhóm duy nhất dùng men phiên mã ngược (RT): Nhóm VI là ssRNA(+)-RT (Retroviridae/HIV), còn Nhóm VII là dsDNA không hoàn chỉnh dùng RT (Hepadnaviridae/HBV).",
        "key_takeaway": "Baltimore VI = HIV (ssRNA-RT); Baltimore VII = HBV (dsDNA-RT).",
        "source_reference": "Slide ĐC Virus — Trang 31",
    },
    {
        "chapter_code": "bai4", "difficulty": "van_dung", "source_type": "ai_distinction", "review_status": "approved",
        "stem": "Hai virus khác loài (Virus 1 nhiễm tế bào người; Virus 2 nhiễm tế bào gà) đồng nhiễm tế bào chuột tạo ra thế hệ con mang bộ gen của Virus 1 nhưng lớp vỏ capsid trộn protein của cả Virus 1 và Virus 2. Khi thế hệ con này xâm nhập tế bào gà, thế hệ virus tiếp theo sinh ra có đặc điểm gì và đây là hiện tượng gì?",
        "options": [
            {"key": "A", "text": "Hỗn hợp kiểu hình (Phenotypic mixing) — thế hệ tiếp theo 100% trở về Virus 1 nguyên bản (KHÔNG di truyền)."},
            {"key": "B", "text": "Tái tổ hợp (Recombination) — thế hệ tiếp theo giữ vĩnh viễn lớp vỏ lai và nhiễm được cả tế bào người lẫn gà."},
            {"key": "C", "text": "Tái sắp xếp (Reassortment) — tạo thứ týp virus hoàn toàn mới di truyền bền vững."},
            {"key": "D", "text": "Tái hoạt hóa đa bội (Multiplicity reactivation) — phục hồi hai virus bị bất hoạt bởi tia UV."},
        ],
        "correct_key": "A",
        "explanation": "Mô hình Levinson (Slide Di truyền virus trang 31): Hỗn hợp kiểu hình là tương tác PHI DI TRUYỀN — lớp vỏ lai giúp mở rộng ký chủ tạm thời trong 1 chu kỳ, nhưng vì chỉ mang genome của Virus 1 nên thế hệ sau 100% là Virus 1 nguyên bản!",
        "key_takeaway": "Phenotypic mixing = tương tác phi di truyền (mở rộng ký chủ tạm thời 1 đời, đời sau về lại nguyên bản).",
        "source_reference": "Slide Di truyền Virus — Trang 30–31",
    },
    {
        "chapter_code": "bai4", "difficulty": "van_dung", "source_type": "ai_application", "review_status": "approved",
        "stem": "Thuốc kháng virus cúm nào tác động ở giai đoạn PHÓNG THÍCH (ức chế enzym Neuraminidase) và có hiệu quả trên cả virus cúm A lẫn cúm B?",
        "options": [
            {"key": "A", "text": "Oseltamivir và Zanamivir"},
            {"key": "B", "text": "Amantadine và Rimantadine"},
            {"key": "C", "text": "Acyclovir và Ganciclovir"},
            {"key": "D", "text": "Enfuvirtide và Maraviroc"},
        ],
        "correct_key": "A",
        "explanation": "Oseltamivir và Zanamivir ức chế Neuraminidase (NA) ngăn virus cúm A và B phóng thích khỏi tế bào. Amantadine/Rimantadine ức chế kênh ion M2 giai đoạn cởi vỏ (chỉ có tác dụng trên cúm A!).",
        "key_takeaway": "Cúm: M2 (cởi vỏ, chỉ cúm A) = Amantadine/Rimantadine; NA (phóng thích, cúm A & B) = Oseltamivir/Zanamivir.",
        "source_reference": "Slide ĐC Virus — Trang 63, 69; Giáo trình tr. 99–100",
    },

    # --- 6 PENDING_REVIEW QUESTIONS (ready for user/admin to preview, edit, approve or reject!) ---
    {
        "chapter_code": "bai1", "difficulty": "thong_hieu", "source_type": "ai_variation", "review_status": "pending_review",
        "stem": "Vì sao tính thấm màng ngoài của Pseudomonas aeruginosa kém hơn Escherichia coli tới 100 lần và điều này dẫn đến hệ quả lâm sàng gì?",
        "options": [
            {"key": "A", "text": "Do đặc điểm kênh porin màng ngoài hẹp và chọn lọc cao, khiến P. aeruginosa đề kháng tự nhiên với rất nhiều kháng sinh."},
            {"key": "B", "text": "Do P. aeruginosa hoàn toàn không có màng ngoài mà có lớp peptidoglycan dày 40 lớp."},
            {"key": "C", "text": "Do P. aeruginosa có lớp acid mycolic dày như trực khuẩn lao."},
            {"key": "D", "text": "Do màng bào tương của P. aeruginosa chứa hàm lượng sterol rất cao."},
        ],
        "correct_key": "A",
        "explanation": "Giáo trình tr. 12 nêu rõ màng ngoài P. aeruginosa có tính thấm kém hơn E. coli 100 lần (kênh porin hạn chế) làm tăng mạnh khả năng đề kháng kháng sinh.",
        "key_takeaway": "Tính thấm màng ngoài: P. aeruginosa < E. coli 100 lần; Mycobacteria < E. coli 100–1.000 lần.",
        "source_reference": "Giáo trình Vi sinh YDS — Trang 12 (Chờ kiểm duyệt)",
    },
    {
        "chapter_code": "bai2", "difficulty": "van_dung", "source_type": "ai_application", "review_status": "pending_review",
        "stem": "Trong kỹ thuật tạo dòng gen (Gene cloning — Slide Di truyền vi khuẩn tr. 50), vì sao người ta phải xử lý plasmid vector đã cắt mở vòng bằng enzym Phosphatase trước khi cho DNA ligase nối với gen mục tiêu?",
        "options": [
            {"key": "A", "text": "Loại bỏ gốc phosphate ở đầu 5' của vector để ngăn plasmid vector tự đóng vòng trở lại mà không mang gen ngoại lai."},
            {"key": "B", "text": "Cắt tạo trình tự đầu dính GAATTC trên DNA người."},
            {"key": "C", "text": "Tạo khả năng đề kháng ampicillin (ampR) giúp chọn lọc tế bào E. coli."},
            {"key": "D", "text": "Làm biến tính tách đôi chuỗi xoắn kép DNA vector thành sợi đơn."},
        ],
        "correct_key": "A",
        "explanation": "Slide tr. 50 minh họa bước xử lý Phosphatase loại bỏ gốc Pi đầu 5' trên vector mở vòng, ngăn vector tự nối lại với chính nó nên tăng mạnh hiệu suất tạo plasmid tái tổ hợp.",
        "key_takeaway": "Gene cloning: EcoRI (cắt đầu dính) → Phosphatase (chống vector tự đóng vòng) → DNA ligase (nối gen lạ).",
        "source_reference": "Slide Di truyền vi khuẩn — Trang 50 (Chờ kiểm duyệt)",
    },
    {
        "chapter_code": "bai3", "difficulty": "van_dung_cao", "source_type": "ai_application", "review_status": "pending_review",
        "stem": "Bệnh nhân nam 55 tuổi dùng Linezolid kéo dài 3 tuần để điều trị nhiễm khuẩn xương khớp do MRSA. Hai tác dụng không mong muốn quan trọng bác sĩ phải đặc biệt theo dõi là gì?",
        "options": [
            {"key": "A", "text": "Giảm tiểu cầu (ức chế tủy xương hồi phục được) và hội chứng Serotonin nếu dùng chung thuốc chống trầm cảm SSRI."},
            {"key": "B", "text": "Suy tủy không hồi phục và hội chứng xám trẻ sơ sinh."},
            {"key": "C", "text": "Tiêu cơ vân tăng men CPK và bất hoạt bởi surfactant phổi."},
            {"key": "D", "text": "Hội chứng người đỏ (Red Man) và điếc thần kinh không hồi phục."},
        ],
        "correct_key": "A",
        "explanation": "Linezolid (Oxazolidinone) gây giảm tiểu cầu có hồi phục khi dùng > 2 tuần và ức chế nhẹ MAO nên gây hội chứng Serotonin nếu phối hợp SSRI; đồng thời có thể gây viêm TK thị giác khi dùng kéo dài.",
        "key_takeaway": "Linezolid = Giảm tiểu cầu hồi phục + Serotonin (MAO) + Bệnh TK thị giác.",
        "source_reference": "Slide KS 2026 tr. 45–46; Giáo trình tr. 51 (Chờ kiểm duyệt)",
    },
    {
        "chapter_code": "bai3", "difficulty": "thong_hieu", "source_type": "ai_distinction", "review_status": "pending_review",
        "stem": "Điểm khác biệt về bản chất cơ chế giữa hai kháng sinh ức chế vách tế bào là β-lactam và Vancomycin (Slide 2026 tr. 75) là gì?",
        "options": [
            {"key": "A", "text": "β-lactam gắn vào enzym PBP (transpeptidase), còn Vancomycin gắn trực tiếp vào cơ chất đầu tận D-Ala-D-Ala."},
            {"key": "B", "text": "β-lactam gắn D-Ala-D-Ala, còn Vancomycin gắn vào kênh porin màng ngoài."},
            {"key": "C", "text": "β-lactam ức chế enzym MurA trong bào tương, còn Vancomycin khử cực màng phụ thuộc Ca²⁺."},
            {"key": "D", "text": "Cả hai đều chỉ có tác dụng trên vi khuẩn Gram dương."},
        ],
        "correct_key": "A",
        "explanation": "Sơ đồ đối chiếu Slide 2026 trang 75: β-lactam đóng vai trò chất tương tự cơ chất gắn vào trung tâm hoạt động của enzym PBP; Vancomycin gắn trùm lên cơ chất D-Ala-D-Ala ngăn cản không gian phản ứng nối chéo.",
        "key_takeaway": "β-lactam → gắn enzym PBP; Glycopeptide (Vancomycin) → gắn cơ chất D-Ala-D-Ala.",
        "source_reference": "Slide Thuốc Kháng Sinh Y1 2026 — Trang 75 (Chờ kiểm duyệt)",
    },
    {
        "chapter_code": "bai4", "difficulty": "thong_hieu", "source_type": "ai_similar", "review_status": "pending_review",
        "stem": "Trong họ Picornaviridae, vì sao Enterovirus (Polio, HAV) dễ lây qua đường tiêu hóa (phân–miệng) còn Rhinovirus chỉ gây cảm lạnh ở đường hô hấp trên?",
        "options": [
            {"key": "A", "text": "Enterovirus bền vững với acid dạ dày (pH 3–9), còn Rhinovirus bị bất hoạt nhanh ở môi trường acid pH < 5."},
            {"key": "B", "text": "Enterovirus có màng bọc lipid dày bảo vệ còn Rhinovirus là virus trần."},
            {"key": "C", "text": "Enterovirus mang bộ gen DNA mạch đôi còn Rhinovirus mang RNA mạch đơn."},
            {"key": "D", "text": "Enterovirus chỉ nhân lên ở 33°C còn Rhinovirus chịu được 42°C."},
        ],
        "correct_key": "A",
        "explanation": "Cả Enterovirus và Rhinovirus đều là virus trần ssRNA(+) thuộc họ Picornaviridae, nhưng Enterovirus bền acid (pH 3–9) vượt qua dạ dày được, còn Rhinovirus nhạy acid (bất hoạt pH < 5).",
        "key_takeaway": "Picornaviridae: Enterovirus bền acid (pH 3–9 → phân–miệng) vs Rhinovirus nhạy acid (pH < 5 → mũi họng).",
        "source_reference": "Tổng hợp Bài 4 — Tính chất lý hóa Virus (Chờ kiểm duyệt)",
    },
    {
        "chapter_code": "bai4", "difficulty": "van_dung", "source_type": "ai_expansion", "review_status": "pending_review",
        "stem": "Chủng virus cúm đại dịch 2009 Human H1N1 được hình thành theo cơ chế di truyền nào trên Slide Di truyền Virus (trang 23)?",
        "options": [
            {"key": "A", "text": "Tái sắp xếp phân đoạn (Reassortment) qua nhiều đợt giữa cúm heo cổ điển, cúm người H3N2, cúm gia cầm và cúm heo Á–Âu."},
            {"key": "B", "text": "Đột biến điểm đơn lẻ tích lũy chậm trong một mùa đông (Antigenic drift)."},
            {"key": "C", "text": "Hỗn hợp kiểu hình không di truyền (Phenotypic mixing) giữa cúm A và cúm B."},
            {"key": "D", "text": "Bổ trợ (Complementation) giữa virus cúm khiếm khuyết và virus hợp bào hô hấp RSV."},
        ],
        "correct_key": "A",
        "explanation": "Slide Di truyền virus trang 23 trình bày sơ đồ chủng 2009 Human H1N1 hình thành nhờ tái sắp xếp (Reassortment — Antigenic shift) giữa cúm heo Bắc Mỹ (tổ hợp từ cúm heo cổ điển + cúm người H3N2 + cúm gia cầm) với cúm heo Á–Âu.",
        "key_takeaway": "Đại dịch 2009 H1N1 là ví dụ kinh điển của Reassortment (Antigenic shift) ở virus cúm A phân đoạn 8 mảnh.",
        "source_reference": "Slide Di truyền Virus — Trang 23 (Chờ kiểm duyệt)",
    },
]


def seed_exams_and_questions(conn, subject_id, chap_map, lesson_map, doc_id_map):
    """Seed all real Past Exams, 55 Textbook MCQs, and Grounded Expansion Questions."""
    existing_q = conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0]
    if existing_q > 0:
        return {
            "past_exams": conn.execute("SELECT COUNT(*) FROM past_exams").fetchone()[0],
            "questions": existing_q,
        }

    ts = now_iso()

    def create_past_exam(title, year, code, exam_kind, time_min, doc_key, note, q_list, is_raw=0):
        cur = conn.execute(
            """INSERT INTO past_exams
               (subject_id, title, year, exam_code, exam_kind, time_limit_min, total_questions,
                document_id, source_note, is_incomplete_raw, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            (subject_id, title, year, code, exam_kind, time_min, len(q_list),
             doc_id_map.get(doc_key), note, is_raw, ts),
        )
        pe_id = cur.lastrowid
        for order_idx, q in enumerate(q_list, 1):
            q["source_type"] = "original"
            qid = _insert_question(conn, subject_id, chap_map, lesson_map, q, doc_id=doc_id_map.get(doc_key))
            conn.execute(
                "INSERT INTO past_exam_questions (past_exam_id, question_id, question_order) VALUES (?,?,?)",
                (pe_id, qid, order_idx),
            )
        return pe_id

    # 1. Đề Cuối kỳ 70% Y20 (30 câu có đáp án gốc)
    y20_qs = _parse_y20_docx()
    if y20_qs:
        create_past_exam(
            "Đề Thi Cuối Kỳ 70% Vi sinh — Khóa Y20", 2020, "CK-Y20-70", "recreated_exam", 25,
            "exam_y20", "Tái tạo nguyên văn từ file gốc 70_ Y20.docx (30 câu có đáp án chuẩn & ghi chú).", y20_qs
        )

    # 2. Đề Giữa kỳ 30% Y21 (20 câu hoàn chỉnh)
    y21_30_keys = {
        1: "C", 2: "A", 3: "A", 4: "C", 5: "D", 6: "B", 7: "D", 8: "C", 9: "A", 10: "B",
        11: "A", 12: "A", 13: "A", 14: "A", 15: "B", 16: "B", 17: "B", 18: "B", 19: "A", 20: "B"
    }
    y21_30_qs = _parse_simple_exam_pdf("de_____30__Y21.pdf.txt", 2021, "Đề 30% Vi sinh Y21", y21_30_keys)
    if y21_30_qs:
        create_past_exam(
            "Đề Thi Giữa Kỳ 30% Vi sinh — Khóa Y21", 2021, "GK-Y21-30", "recreated_exam", 20,
            "exam_y21_30", "Tái tạo nguyên văn từ file ĐỀ 30_ Y21.pdf (20 câu).", y21_30_qs
        )

    # 3. Đề Cuối kỳ 70% Y21 (raw — chỉ giữ các câu đủ lựa chọn từ file gốc, KHÔNG tự chế câu thiếu!)
    y21_70_keys = {
        1: "C", 2: "B", 3: "A", 4: "D", 6: "B", 7: "D", 10: "B", 11: "C", 12: "C", 13: "B",
        14: "A", 15: "C", 16: "D", 17: "D", 19: "D", 20: "B", 21: "D", 22: "D", 23: "C",
        24: "D", 25: "A", 26: "A", 27: "D", 28: "A", 30: "C"
    }
    y21_70_qs = _parse_simple_exam_pdf("de__VI_SINH_Y21_70_.pdf.txt", 2021, "Đề Cuối kỳ 70% Vi sinh Y21", y21_70_keys)
    if y21_70_qs:
        create_past_exam(
            "Đề Thi Cuối Kỳ 70% Vi sinh — Khóa Y21", 2021, "CK-Y21-70", "recreated_exam", 25,
            "exam_y21_70", "Trích nguyên văn các câu đầy đủ lựa chọn từ VI SINH Y21 70_.pdf (không tự chế các câu bị khuyết '…' ở bản raw).",
            y21_70_qs, is_raw=1
        )

    # 4. Đề Cuối kỳ Y22 (raw — bảo toàn các câu có đầy đủ lựa chọn, không chế câu trống 24–30)
    y22_keys = {
        1: "A", 2: "B", 3: "A", 4: "C", 5: "C", 6: "B", 7: "A", 8: "A", 9: "C", 10: "D",
        11: "D", 12: "C", 13: "A", 16: "B", 17: "D", 18: "A", 19: "D", 20: "D", 21: "B", 22: "A", 23: "A"
    }
    y22_qs = _parse_simple_exam_pdf("de__VI_20SINH_20CUO_CC_82_CC_81I_20KI_CC_80_20Y22.pdf.txt", 2022, "Đề Cuối kỳ Vi sinh Y22", y22_keys)
    if y22_qs:
        create_past_exam(
            "Đề Thi Cuối Kỳ Vi sinh — Khóa Y22", 2022, "CK-Y22", "recreated_exam", 20,
            "exam_y22", "Trích nguyên văn các câu đầy đủ dữ kiện từ đề Cuối kỳ Y22 (bản gốc thiếu nội dung các câu 14–15, 24–30 nên hệ thống giữ nguyên không tự bịa thêm).",
            y22_qs, is_raw=1
        )

    # 5. Đề Giữa kỳ Y23 (kèm HÌNH SƠ ĐỒ GỐC Câu 2 & Câu 3!)
    y23_gk_keys = {
        1: "B", 2: "C", 3: "A", 4: "A", 5: "A", 6: "A", 7: "B", 8: "A", 10: "A",
        11: "A", 13: "A", 14: "A", 15: "A", 17: "B", 18: "A", 19: "A", 20: "B"
    }
    y23_img = {2: "/assets/exam_figs/exam_abx_numbered.jpg", 3: "/assets/exam_figs/exam_abx_numbered.jpg"}
    y23_gk_qs = _parse_simple_exam_pdf("de__Vi_Sinh_Y23__done_.pdf.txt", 2023, "Đề Giữa kỳ Vi sinh Y23", y23_gk_keys, image_map=y23_img)
    if y23_gk_qs:
        create_past_exam(
            "Đề Thi Giữa Kỳ Vi sinh — Khóa Y23 (Kèm Hình Gốc)", 2023, "GK-Y23", "recreated_exam", 20,
            "exam_y23_gk", "Tái tạo từ Vi Sinh Y23 (done).pdf — giữ nguyên sơ đồ vị trí tác động kháng sinh gốc ở Câu 2 & Câu 3.",
            y23_gk_qs, is_raw=1
        )

    # 6. Đề Thi Thử Quiz for Y — CLB Học thuật Forum Khoa Y (30 câu / 15 phút có ĐÁP ÁN CHÍNH THỨC!)
    qfy_qs = _parse_quiz_for_y()
    if qfy_qs:
        create_past_exam(
            "Đề Thi Thử Quiz for Y — CLB Học Thuật Khoa Y (30 câu)", 2023, "QUIZ-FOR-Y", "original_past_exam", 15,
            "exam_quiz_y", "Nguyên văn trọn bộ 30 câu / 15 phút kèm bảng đáp án chính thức trang 11 của CLB Học thuật Forum Khoa Y YDS.",
            qfy_qs
        )

    # 7. Đề Ôn tập 30% (kèm 3 hình gốc: Vibrio Gram, Griffith, 4 ống O₂ + giải thích chi tiết!)
    create_past_exam(
        "Đề Ôn Tập 30% Vi sinh — Phân 3 Mức Độ (Kèm Hình Gốc)", 2023, "ONTAP-30", "original_past_exam", 20,
        "exam_ontap_30", "Trích từ Ôn-tập-30 (2).pdf gồm câu hỏi theo 3 mức độ Dễ–TB–Khó, giải thích chi tiết và 3 hình gốc.",
        ONTAP_30_REAL
    )

    # 8. Đề Cuối kỳ Y24 (kèm hình gốc Câu 8!)
    y24_keys = {
        1: "C", 2: "A", 3: "A", 4: "D", 5: "A", 6: "A", 7: "A", 8: "B", 9: "B", 10: "A",
        11: "A", 12: "A", 15: "A", 16: "A", 17: "A", 18: "A", 19: "A", 20: "A", 22: "A",
        23: "A", 24: "A", 25: "A", 26: "A", 27: "A", 28: "B", 29: "A", 30: "A"
    }
    y24_img = {8: "/assets/exam_figs/exam_abx_numbered.jpg"}
    y24_qs = _parse_simple_exam_pdf("de__CKY24_20_raw_.pdf.txt", 2024, "Đề Cuối kỳ Vi sinh Y24", y24_keys, image_map=y24_img)
    if y24_qs:
        create_past_exam(
            "Đề Thi Cuối Kỳ Vi sinh — Khóa Y24 (Kèm Hình Gốc)", 2024, "CK-Y24", "recreated_exam", 25,
            "exam_y24", "Trích nguyên văn từ CKY24 (raw).pdf kèm hình gốc Câu 8 (bản raw thiếu phương án nhiễu ở 3 câu 13, 14, 21 nên không tự chế thêm).",
            y24_qs, is_raw=1
        )

    # 9. Đề Cuối kỳ Y25 (raw recall — chỉ đưa các câu có ≥ 3 phương án từ bản gốc!)
    y25_keys = {
        3: "A", 5: "B", 9: "B", 12: "D", 14: "A", 15: "A", 16: "C", 18: "A", 20: "B",
        23: "B", 26: "C", 27: "A", 28: "C", 29: "A", 30: "C"
    }
    y25_qs = _parse_simple_exam_pdf("de__CK_Vi_Sinh_Y25.pdf.txt", 2025, "Đề Cuối kỳ Vi sinh Y25", y25_keys)
    if y25_qs:
        create_past_exam(
            "Đề Thi Cuối Kỳ Vi sinh — Khóa Y25 (Bản Recall Gốc)", 2025, "CK-Y25", "recreated_exam", 20,
            "exam_y25", "Trích trung thực các câu có đủ ≥ 3 phương án từ CK Vi Sinh Y25.pdf (không tự tạo dữ kiện cho các câu ghi nhớ rời rạc bị khuyết).",
            y25_qs, is_raw=1
        )

    # 10. Bộ Câu hỏi Clicker Thuốc Kháng Sinh YDS (14 câu lâm sàng có đáp án!)
    clicker_qs = _parse_clicker_ks()
    if clicker_qs:
        create_past_exam(
            "Bộ Câu Hỏi Clicker Lâm Sàng — Thuốc Kháng Sinh YDS", 2024, "CLICKER-KS", "original_past_exam", 15,
            "exam_clicker", "Trọn bộ 14 câu hỏi Clicker lâm sàng Thuốc Kháng Sinh kèm đáp án chính thức (CLICKER KHÁNG SINH.docx).",
            clicker_qs
        )

    # 11. Seed ALL 55 official Textbook Self-Assessment MCQs (source_type='textbook')
    tb_qs = _parse_textbook_mcqs_from_md()
    for q in tb_qs:
        _insert_question(conn, subject_id, chap_map, lesson_map, q, doc_id=doc_id_map.get("book_main"))

    # 12. Seed Grounded Expansion/Distinction/Application + Pending Review batch
    for q in CURATED_EXPANSION_QUESTIONS:
        _insert_question(conn, subject_id, chap_map, lesson_map, q)

    conn.commit()
    return {
        "past_exams": conn.execute("SELECT COUNT(*) FROM past_exams").fetchone()[0],
        "questions": conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0],
        "textbook_mcqs": len(tb_qs),
        "pending_review": conn.execute("SELECT COUNT(*) FROM questions WHERE review_status='pending_review'").fetchone()[0],
    }
