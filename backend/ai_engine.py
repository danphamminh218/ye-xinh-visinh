"""
Real AI Integration Engine for YÊ XINH (Gemini & OpenAI via server-side env/.env).
- NEVER exposes API keys to the frontend.
- NEVER fakes AI reading or generation when no API key is configured.
- Analyzes real past-exam style from SQLite and grounds prompts in real uploaded documents.
- Performs duplicate detection and puts every AI-generated question into `pending_review`.
"""
import json
import re
import urllib.error
import urllib.request
from .config import get_secret
from .db import normalize_stem_hash, now_iso


METHOD_META = {
    "ai_similar": {
        "name": "Câu hỏi tương tự (Similar Questions)",
        "instruction": "Tạo câu hỏi có CÙNG mục tiêu kiến thức với câu hỏi đề cũ, nhưng đổi hoàn toàn cách diễn đạt, ngữ cảnh hoặc tình huống."
    },
    "ai_variation": {
        "name": "Câu hỏi biến thể (Question Variations)",
        "instruction": "Tạo biến thể từ câu hỏi gốc bằng cách đảo cách đặt vấn đề, hỏi nguyên nhân thay vì đặc điểm, hỏi kết quả thay vì cơ chế, hoặc nhấn vào trường hợp ngoại lệ."
    },
    "ai_expansion": {
        "name": "Câu hỏi mở rộng kiến thức (Knowledge Expansion)",
        "instruction": "Khai thác sâu các kiến thức quan trọng trong Slide bài giảng & Giáo trình CHƯA xuất hiện trong đề thi cũ (chi tiết bảng biểu, cơ chế, số liệu, ngoại lệ dễ bỏ sót)."
    },
    "ai_application": {
        "name": "Câu hỏi vận dụng lâm sàng (Application Questions)",
        "instruction": "Xây dựng tình huống lâm sàng / xét nghiệm Y khoa thực tế phù hợp sinh viên Y1 (phân tích bệnh cảnh, kết quả nhuộm Gram, kháng sinh đồ, cơ chế đề kháng, chẩn đoán virus)."
    },
    "ai_distinction": {
        "name": "Câu hỏi phân biệt kiến thức dễ nhầm (Distinction Questions)",
        "instruction": "Tập trung phân biệt các cặp khái niệm, cơ chế, nhóm vi khuẩn, nhóm virus hoặc nhóm thuốc kháng sinh rất dễ nhầm lẫn trên đề thi."
    },
}

DIFF_LABELS = {
    "nhan_biet": "Nhận biết",
    "thong_hieu": "Thông hiểu",
    "van_dung": "Vận dụng",
    "van_dung_cao": "Vận dụng cao",
}


def get_ai_status():
    """Return safe, non-secret status of server-side AI provider configuration."""
    gemini_key = get_secret("GEMINI_API_KEY") or get_secret("GOOGLE_API_KEY")
    openai_key = get_secret("OPENAI_API_KEY")
    preferred = get_secret("AI_PROVIDER", "")
    provider = None
    model = None
    if preferred == "openai" and openai_key:
        provider = "openai"
        model = get_secret("OPENAI_MODEL", "gpt-4o-mini")
    elif preferred == "gemini" and gemini_key:
        provider = "gemini"
        model = get_secret("GEMINI_MODEL", "gemini-2.5-flash")
    elif gemini_key:
        provider = "gemini"
        model = get_secret("GEMINI_MODEL", "gemini-2.5-flash")
    elif openai_key:
        provider = "openai"
        model = get_secret("OPENAI_MODEL", "gpt-4o-mini")

    return {
        "configured": provider is not None,
        "provider": provider or "none",
        "model": model or "",
        "has_gemini": bool(gemini_key),
        "has_openai": bool(openai_key),
        "env_instructions": (
            "Để bật AI tạo câu hỏi trực tiếp, hãy nhập GEMINI_API_KEY hoặc OPENAI_API_KEY "
            "trong mục Quản trị → Cấu hình AI (lưu an toàn tại file .env phía server) "
            "hoặc đặt biến môi trường trước khi chạy server.py."
        ),
    }


def analyze_past_exam_style(conn, subject_id: int = None, chapter_id: int = None):
    """Analyze real original past exam questions in SQLite to extract YDS exam style profile."""
    params = []
    where = ["source_type IN ('original', 'textbook')", "review_status='approved'"]
    if subject_id:
        where.append("subject_id=?")
        params.append(subject_id)
    if chapter_id:
        where.append("chapter_id=?")
        params.append(chapter_id)

    rows = conn.execute(
        f"SELECT stem, difficulty, source_year FROM questions WHERE {' AND '.join(where)} ORDER BY id DESC LIMIT 120",
        params,
    ).fetchall()

    if not rows:
        return {
            "sample_count": 0,
            "avg_stem_len": 0,
            "clinical_ratio": 0,
            "negation_ratio": 0,
            "difficulty_dist": {},
            "sample_stems": [],
        }

    stems = [r["stem"] for r in rows]
    avg_len = round(sum(len(s) for s in stems) / len(stems), 1)
    clinical = sum(1 for s in stems if re.search(r"bệnh nhân|bệnh nhi|bé trai|bé gái|nhập viện|kháng sinh đồ|điều trị|xét nghiệm", s, re.I))
    negation = sum(1 for s in stems if re.search(r"ngoại trừ|không đúng|sai|không có|không hiệu quả|không phải", s, re.I))
    diff_dist = {}
    for r in rows:
        d = r["difficulty"] or "thong_hieu"
        diff_dist[d] = diff_dist.get(d, 0) + 1

    return {
        "sample_count": len(rows),
        "avg_stem_len": avg_len,
        "clinical_ratio": round(100.0 * clinical / len(rows), 1),
        "negation_ratio": round(100.0 * negation / len(rows), 1),
        "difficulty_dist": diff_dist,
        "sample_stems": stems[:6],
    }


def _token_set(text: str):
    cleaned = re.sub(r"[^\w\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]", " ", (text or "").lower())
    return set(w for w in cleaned.split() if len(w) > 1)


def is_near_duplicate(conn, stem: str, threshold: float = 0.78):
    """Detect exact hash or high Jaccard token overlap against existing questions."""
    h = normalize_stem_hash(stem)
    exact = conn.execute("SELECT id, stem FROM questions WHERE stem_hash=?", (h,)).fetchone()
    if exact:
        return True, exact["id"], 1.0
    toks = _token_set(stem)
    if len(toks) < 4:
        return False, None, 0.0
    rows = conn.execute("SELECT id, stem FROM questions WHERE review_status != 'rejected'").fetchall()
    for r in rows:
        rt = _token_set(r["stem"])
        if not rt:
            continue
        inter = len(toks & rt)
        union = len(toks | rt)
        sim = inter / union if union else 0.0
        if sim >= threshold:
            return True, r["id"], round(sim, 2)
    return False, None, 0.0


def _call_llm_json(prompt: str, system_prompt: str):
    """Execute real HTTP JSON request to Gemini or OpenAI API using server-side secret."""
    status = get_ai_status()
    if not status["configured"]:
        raise RuntimeError("AI_NOT_CONFIGURED")

    if status["provider"] == "gemini":
        api_key = get_secret("GEMINI_API_KEY") or get_secret("GOOGLE_API_KEY")
        model = status["model"]
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        payload = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.45,
                "responseMimeType": "application/json",
            },
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=90) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        text = body["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(text)

    # OpenAI-compatible API
    api_key = get_secret("OPENAI_API_KEY")
    model = status["model"]
    base_url = get_secret("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    url = f"{base_url}/chat/completions"
    payload = {
        "model": model,
        "temperature": 0.45,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ],
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    text = body["choices"][0]["message"]["content"]
    return json.loads(text)


def generate_questions_with_ai(conn, params: dict):
    """
    Generate new questions via configured AI API grounded strictly in real DB documents & past exams.
    Saves results with review_status='pending_review' (NEVER auto-approves!).
    """
    status = get_ai_status()
    if not status["configured"]:
        return {
            "ok": False,
            "code": "AI_NOT_CONFIGURED",
            "error": (
                "Chưa cấu hình AI API Key (GEMINI_API_KEY hoặc OPENAI_API_KEY). "
                "Hệ thống KHÔNG giả lập AI khi chưa kết nối API thực. "
                "Vui lòng vào mục Quản trị → Cấu hình AI để nhập API Key (lưu an toàn tại server .env)."
            ),
            "ai_status": status,
        }

    subject_id = int(params.get("subject_id") or 1)
    chapter_id = params.get("chapter_id")
    lesson_id = params.get("lesson_id")
    source_scope = params.get("source_scope", "all")  # past_exams | slides | textbook | uploaded | all
    method = params.get("method", "ai_expansion")
    if method not in METHOD_META:
        method = "ai_expansion"
    count = max(1, min(int(params.get("count") or 10), 50))
    difficulties = params.get("difficulties") or ["thong_hieu", "van_dung"]
    diff_ratios = params.get("difficulty_ratios") or {}

    # Gather real source material from documents
    doc_where = ["parse_status IN ('success', 'partial')", "length(extracted_text) > 50"]
    doc_params = []
    if chapter_id:
        doc_where.append("(chapter_id=? OR chapter_id IS NULL)")
        doc_params.append(int(chapter_id))
    if source_scope == "slides":
        doc_where.append("doc_type='slide'")
    elif source_scope == "textbook":
        doc_where.append("doc_type='textbook'")
    elif source_scope == "past_exams":
        doc_where.append("doc_type='past_exam'")
    elif source_scope == "antibiotic":
        doc_where.append("doc_type='antibiotic'")

    docs = conn.execute(
        f"SELECT id, title, doc_type, extracted_text FROM documents WHERE {' AND '.join(doc_where)} ORDER BY id DESC LIMIT 6",
        doc_params,
    ).fetchall()

    context_blocks = []
    for d in docs:
        excerpt = (d["extracted_text"] or "")[:3800]
        context_blocks.append(f"[NGUỒN: {d['title']} ({d['doc_type']})]\n{excerpt}")

    # Gather style & origin questions from past exams
    style = analyze_past_exam_style(conn, subject_id=subject_id, chapter_id=int(chapter_id) if chapter_id else None)
    q_where = ["source_type IN ('original', 'textbook')", "review_status='approved'"]
    q_params = []
    if chapter_id:
        q_where.append("chapter_id=?")
        q_params.append(int(chapter_id))
    orig_rows = conn.execute(
        f"SELECT id, stem, correct_option_key, source_reference FROM questions WHERE {' AND '.join(q_where)} ORDER BY RANDOM() LIMIT 12",
        q_params,
    ).fetchall()
    orig_text = "\n".join(f"- (ID#{r['id']}) {r['stem']} [Đáp án: {r['correct_option_key']}]" for r in orig_rows)

    if not context_blocks and not orig_text:
        return {
            "ok": False,
            "code": "NO_SOURCE_DATA",
            "error": "Không tìm thấy tài liệu đã trích xuất hoặc câu hỏi gốc trong phạm vi đã chọn. Vui lòng tải tài liệu lên trước.",
        }

    chap_name = "Toàn môn Vi sinh đại cương"
    if chapter_id:
        cr = conn.execute("SELECT name FROM chapters WHERE id=?", (int(chapter_id),)).fetchone()
        if cr:
            chap_name = cr["name"]

    method_info = METHOD_META[method]
    diff_spec = ", ".join(
        f"{DIFF_LABELS.get(d, d)} ({diff_ratios.get(d, round(100/max(1,len(difficulties))))}%)"
        for d in difficulties
    )

    system_prompt = (
        "Bạn là Giảng viên bộ môn Vi sinh Y học Đại học Y Dược TP.HCM (YDS) và chuyên gia biên soạn đề thi trắc nghiệm Y khoa. "
        "CHỈ tạo câu hỏi dựa TRÊN TÀI LIỆU NGUỒN được cung cấp. TUYỆT ĐỐI KHÔNG bịa kiến thức, không suy đoán đáp án mơ hồ. "
        "Trả về duy nhất một đối tượng JSON hợp lệ theo schema yêu cầu."
    )
    user_prompt = f"""
Hãy tạo chính xác {count} câu hỏi trắc nghiệm 4 lựa chọn (A, B, C, D) bằng tiếng Việt chuẩn Y khoa.

PHẠM VI: {chap_name}
PHƯƠNG THỨC PHÁT TRIỂN: {method_info['name']}
YÊU CẦU CỤ THỂ: {method_info['instruction']}
PHÂN BỐ MỨC ĐỘ: {diff_spec}

PHONG CÁCH ĐỀ THI CŨ ĐÃ PHÂN TÍCH:
- Độ dài câu hỏi trung bình: {style['avg_stem_len']} ký tự
- Tỷ lệ tình huống lâm sàng: {style['clinical_ratio']}%
- Tỷ lệ câu hỏi dạng NGOẠI TRỪ / SAI: {style['negation_ratio']}%

MỘT SỐ CÂU HỎI GỐC ĐỂ THAM KHẢO PHONG CÁCH (KHÔNG SAO CHÉP TRÙNG LẶP):
{orig_text or '(Chưa có)'}

TÀI LIỆU NGUỒN THỰC TẾ:
{chr(10).join(context_blocks)[:16000]}

YÊU CẦU ĐỊNH DẠNG JSON ĐẦU RA:
{{
  "questions": [
    {{
      "stem": "Nội dung câu hỏi rõ ràng, chuẩn xác",
      "options": {{"A": "...", "B": "...", "C": "...", "D": "..."}},
      "correct_key": "A",
      "explanation": "Giải thích chi tiết tại sao đáp án đúng",
      "option_explanations": {{"A": "Lý do đúng/sai", "B": "...", "C": "...", "D": "..."}},
      "key_takeaway": "Kiến thức trọng tâm cần nhớ trong 1-2 câu",
      "difficulty": "nhan_biet | thong_hieu | van_dung | van_dung_cao",
      "source_reference": "Tên tài liệu / chương / mục trích dẫn chính xác",
      "origin_question_id": null
    }}
  ]
}}
"""
    try:
        result = _call_llm_json(user_prompt, system_prompt)
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="replace")[:400]
        return {"ok": False, "code": "API_HTTP_ERROR", "error": f"Lỗi API ({e.code}): {err_body}"}
    except Exception as e:
        return {"ok": False, "code": "API_ERROR", "error": f"Không thể gọi AI API: {e}"}

    raw_qs = result.get("questions") if isinstance(result, dict) else []
    if not isinstance(raw_qs, list) or not raw_qs:
        return {"ok": False, "code": "EMPTY_RESPONSE", "error": "AI trả về danh sách câu hỏi rỗng hoặc sai định dạng JSON."}

    created = []
    skipped_dups = 0
    ts = now_iso()

    for item in raw_qs:
        stem = (item.get("stem") or "").strip()
        opts = item.get("options") or {}
        correct = (item.get("correct_key") or "").strip().upper()
        if not stem or not isinstance(opts, dict) or len(opts) < 2 or correct not in opts:
            continue
        is_dup, dup_id, _ = is_near_duplicate(conn, stem)
        if is_dup:
            skipped_dups += 1
            continue
        diff = item.get("difficulty") if item.get("difficulty") in DIFF_LABELS else (difficulties[0] if difficulties else "thong_hieu")
        origin_id = item.get("origin_question_id")
        if origin_id and not conn.execute("SELECT 1 FROM questions WHERE id=?", (origin_id,)).fetchone():
            origin_id = None

        cur = conn.execute(
            """INSERT INTO questions
               (subject_id, chapter_id, lesson_id, stem, correct_option_key, explanation,
                option_explanations_json, key_takeaway, difficulty, source_type, source_reference,
                origin_question_id, review_status, stem_hash, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                subject_id,
                int(chapter_id) if chapter_id else None,
                int(lesson_id) if lesson_id else None,
                stem,
                correct,
                (item.get("explanation") or "").strip(),
                json.dumps(item.get("option_explanations") or {}, ensure_ascii=False),
                (item.get("key_takeaway") or "").strip(),
                diff,
                method,
                (item.get("source_reference") or chap_name).strip(),
                origin_id,
                "pending_review",  # NEVER auto-approve AI questions!
                normalize_stem_hash(stem),
                ts,
                ts,
            ),
        )
        qid = cur.lastrowid
        for idx, k in enumerate(["A", "B", "C", "D", "E"]):
            if k in opts and str(opts[k]).strip():
                conn.execute(
                    "INSERT INTO question_options (question_id, opt_key, opt_text, opt_order) VALUES (?,?,?,?)",
                    (qid, k, str(opts[k]).strip(), idx),
                )
        created.append(qid)

    conn.commit()
    return {
        "ok": True,
        "provider": status["provider"],
        "model": status["model"],
        "created_count": len(created),
        "skipped_duplicates": skipped_dups,
        "created_ids": created,
        "message": f"Đã tạo thành công {len(created)} câu hỏi mới ở trạng thái CHỜ KIỂM DUYỆT (bỏ qua {skipped_dups} câu trùng lặp).",
    }
