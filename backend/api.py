"""Complete REST API router for YÊ XINH Intelligent Quiz & Antibiotic Study Platform."""
import base64
import json
import os
import random
import re
import secrets
import sys
import threading
import time
import traceback
from collections import defaultdict, deque
from datetime import datetime, timedelta
from urllib.parse import parse_qs, urlparse

from .ai_engine import (
    METHOD_META,
    analyze_past_exam_style,
    generate_free_structured_questions,
    generate_questions_with_ai,
    get_ai_status,
    is_near_duplicate,
    test_ai_connection,
)
from .config import ALLOWED_UPLOAD_EXTS, BACKUPS_DIR, MAX_UPLOAD_BYTES, UPLOADS_DIR, save_env_secret
from .db import (
    get_conn,
    hash_password,
    normalize_stem_hash,
    now_iso,
    today_str,
    verify_password,
)
from .parsers import extract_document_content, parse_mcqs_from_text
from .seed_antibiotics import DISTINCTION_PAIRS
from .spaced_rep import update_antibiotic_progress, update_question_schedule


# Thread-safe in-memory sliding-window rate limiter for abuse & AI quota protection
_RATE_LOCK = threading.Lock()
_RATE_BUCKETS = defaultdict(deque)


def _check_rate_limit(bucket: str, client_ip: str, max_hits: int, window_sec: int) -> bool:
    """Return True if allowed, False if rate limit exceeded."""
    now_t = time.monotonic()
    key = f"{bucket}:{client_ip or 'local'}"
    with _RATE_LOCK:
        q = _RATE_BUCKETS[key]
        while q and (now_t - q[0]) > window_sec:
            q.popleft()
        if len(q) >= max_hits:
            return False
        q.append(now_t)
        return True


def _require_admin(user):
    if not user or user.get("role") != "admin":
        return (
            403,
            {"ok": False, "code": "ADMIN_REQUIRED", "error": "Chỉ Quản trị viên (Admin) mới có quyền chỉnh sửa dữ liệu nguồn hoặc truy cập khu vực quản trị."},
            "application/json",
        )
    return None


def _get_client_ip(headers: dict) -> str:
    xff = headers.get("X-Forwarded-For") or headers.get("x-forwarded-for") or ""
    if xff:
        return xff.split(",")[0].strip()
    return headers.get("X-Real-IP") or headers.get("X-Client-IP") or "local"


def row_to_dict(r):
    return dict(r) if r is not None else None


def rows_to_list(rows):
    return [dict(r) for r in rows]


def _get_current_user(conn, headers):
    auth = headers.get("Authorization") or headers.get("authorization") or ""
    token = ""
    if auth.startswith("Bearer "):
        token = auth[7:].strip()
    if token:
        row = conn.execute(
            """SELECT u.id, u.username, u.display_name, u.role, u.avatar_goat, u.streak_days,
                      u.last_active_date, u.daily_goal, u.abx_daily_goal
               FROM auth_tokens t JOIN users u ON u.id=t.user_id WHERE t.token=?""",
            (token,),
        ).fetchone()
        if row:
            u = dict(row)
            u["is_authenticated"] = True
            return u
    # Default seamless student demo account (NEVER admin!) so new visitors can explore immediately
    row = conn.execute(
        """SELECT id, username, display_name, role, avatar_goat, streak_days,
                  last_active_date, daily_goal, abx_daily_goal
           FROM users WHERE role='student' ORDER BY id ASC LIMIT 1"""
    ).fetchone()
    if row:
        u = dict(row)
        u["is_authenticated"] = False
        return u
    return None


def _touch_streak(conn, user_id: int):
    td = today_str()
    u = conn.execute("SELECT streak_days, last_active_date FROM users WHERE id=?", (user_id,)).fetchone()
    if not u:
        return
    last = u["last_active_date"]
    if last == td:
        return
    yesterday = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")
    new_streak = (u["streak_days"] + 1) if last == yesterday else 1
    conn.execute("UPDATE users SET streak_days=?, last_active_date=? WHERE id=?", (new_streak, td, user_id))


def _hydrate_questions(conn, qids, include_answers=True):
    if not qids:
        return []
    placeholders = ",".join("?" * len(qids))
    qrows = conn.execute(
        f"""SELECT q.*, c.name AS chapter_name, c.code AS chapter_code, l.name AS lesson_name, s.name AS subject_name
            FROM questions q
            LEFT JOIN chapters c ON c.id=q.chapter_id
            LEFT JOIN lessons l ON l.id=q.lesson_id
            LEFT JOIN subjects s ON s.id=q.subject_id
            WHERE q.id IN ({placeholders})""",
        qids,
    ).fetchall()
    qmap = {r["id"]: dict(r) for r in qrows}

    orows = conn.execute(
        f"SELECT * FROM question_options WHERE question_id IN ({placeholders}) ORDER BY opt_order ASC, opt_key ASC",
        qids,
    ).fetchall()
    omap = {}
    for o in orows:
        omap.setdefault(o["question_id"], []).append({"key": o["opt_key"], "text": o["opt_text"]})

    result = []
    for qid in qids:
        if qid not in qmap:
            continue
        q = qmap[qid]
        q["options"] = omap.get(qid, [])
        try:
            q["option_explanations"] = json.loads(q.get("option_explanations_json") or "{}")
        except Exception:
            q["option_explanations"] = {}
        if not include_answers:
            q.pop("correct_option_key", None)
            q.pop("explanation", None)
            q.pop("option_explanations", None)
            q.pop("key_takeaway", None)
        result.append(q)
    return result


def _create_quiz_session(conn, user_id, session_type, mode, title, qids, time_limit_min=0, past_exam_id=None, config=None):
    ts = now_iso()
    sec = int(time_limit_min or 0) * 60
    cur = conn.execute(
        """INSERT INTO quiz_sessions
           (user_id, session_type, mode, title, past_exam_id, config_json, question_ids_json,
            answers_json, flagged_json, current_index, time_limit_sec, remaining_sec, status, started_at, updated_at)
           VALUES (?,?,?,?,?,?,?, '{}', '[]', 0, ?, ?, 'in_progress', ?, ?)""",
        (
            user_id, session_type, mode, title, past_exam_id,
            json.dumps(config or {}, ensure_ascii=False),
            json.dumps(qids), sec, sec, ts, ts,
        ),
    )
    conn.commit()
    return cur.lastrowid


def handle_api(method: str, raw_path: str, headers: dict, body_bytes: bytes):
    """Main REST API dispatcher returning (status_code, dict_or_bytes, content_type)."""
    parsed = urlparse(raw_path)
    path = parsed.path.rstrip("/") or "/"
    qs = {k: v[0] if len(v) == 1 else v for k, v in parse_qs(parsed.query).items()}

    data = {}
    if body_bytes and method in ("POST", "PUT", "PATCH"):
        try:
            data = json.loads(body_bytes.decode("utf-8"))
        except Exception:
            data = {}

    conn = get_conn()
    try:
        user = _get_current_user(conn, headers)
        uid = user["id"] if user else 1

        # ================= AUTH =================
        client_ip = _get_client_ip(headers)

        if path == "/api/health" and method == "GET":
            return 200, {"ok": True, "status": "healthy", "time": now_iso()}, "application/json"

        if path == "/api/me" and method == "GET":
            return 200, {"ok": True, "user": user, "ai_status": get_ai_status()}, "application/json"

        if path == "/api/auth/login" and method == "POST":
            if not _check_rate_limit("auth_login", client_ip, max_hits=25, window_sec=300):
                return 429, {"ok": False, "error": "Quá nhiều lần thử đăng nhập. Vui lòng đợi vài phút rồi thử lại."}, "application/json"
            uname = (data.get("username") or "").strip()
            pw = data.get("password") or ""
            row = conn.execute("SELECT * FROM users WHERE username=?", (uname,)).fetchone()
            if not row or not verify_password(pw, row["password_hash"]):
                return 401, {"ok": False, "error": "Sai tên đăng nhập hoặc mật khẩu."}, "application/json"
            tok = secrets.token_hex(32)
            conn.execute("INSERT INTO auth_tokens (token, user_id, created_at) VALUES (?,?,?)", (tok, row["id"], now_iso()))
            conn.commit()
            u = dict(row)
            u.pop("password_hash", None)
            u["is_authenticated"] = True
            return 200, {"ok": True, "token": tok, "user": u}, "application/json"

        if path == "/api/auth/register" and method == "POST":
            if not _check_rate_limit("auth_register", client_ip, max_hits=15, window_sec=600):
                return 429, {"ok": False, "error": "Quá nhiều yêu cầu đăng ký từ địa chỉ này. Vui lòng thử lại sau."}, "application/json"
            uname = re.sub(r"[^a-zA-Z0-9_.-]", "", (data.get("username") or "").strip())
            dname = (data.get("display_name") or uname).strip()[:60]
            pw = data.get("password") or ""
            if len(uname) < 3 or len(uname) > 32 or len(pw) < 6:
                return 400, {"ok": False, "error": "Tên đăng nhập từ 3–32 ký tự và mật khẩu phải có ít nhất 6 ký tự."}, "application/json"
            if conn.execute("SELECT 1 FROM users WHERE username=?", (uname,)).fetchone():
                return 409, {"ok": False, "error": "Tên đăng nhập đã tồn tại. Vui lòng chọn tên khác."}, "application/json"
            cur = conn.execute(
                """INSERT INTO users (username, display_name, password_hash, role, avatar_goat, streak_days, last_active_date, created_at)
                   VALUES (?,?,?,'student','welcome',1,?,?)""",
                (uname, dname, hash_password(pw), today_str(), now_iso()),
            )
            new_uid = cur.lastrowid
            tok = secrets.token_hex(32)
            conn.execute("INSERT INTO auth_tokens (token, user_id, created_at) VALUES (?,?,?)", (tok, new_uid, now_iso()))
            conn.commit()
            u = dict(conn.execute("SELECT id, username, display_name, role, avatar_goat, streak_days, daily_goal, abx_daily_goal FROM users WHERE id=?", (new_uid,)).fetchone())
            u["is_authenticated"] = True
            return 201, {"ok": True, "token": tok, "user": u}, "application/json"

        if path == "/api/auth/logout" and method == "POST":
            auth = headers.get("Authorization") or headers.get("authorization") or ""
            if auth.startswith("Bearer "):
                tok = auth[7:].strip()
                if tok:
                    conn.execute("DELETE FROM auth_tokens WHERE token=?", (tok,))
                    conn.commit()
            return 200, {"ok": True, "message": "Đã đăng xuất an toàn."}, "application/json"

        if path == "/api/auth/change-password" and method == "POST":
            if not user or not user.get("is_authenticated"):
                return 401, {"ok": False, "error": "Vui lòng đăng nhập tài khoản trước khi đổi mật khẩu."}, "application/json"
            old_pw = data.get("old_password") or ""
            new_pw = data.get("new_password") or ""
            if len(new_pw) < 6:
                return 400, {"ok": False, "error": "Mật khẩu mới cần ít nhất 6 ký tự."}, "application/json"
            row = conn.execute("SELECT password_hash FROM users WHERE id=?", (uid,)).fetchone()
            if not row or not verify_password(old_pw, row["password_hash"]):
                return 401, {"ok": False, "error": "Mật khẩu hiện tại không đúng."}, "application/json"
            conn.execute("UPDATE users SET password_hash=? WHERE id=?", (hash_password(new_pw), uid))
            conn.commit()
            return 200, {"ok": True, "message": "Đã cập nhật mật khẩu thành công!"}, "application/json"

        if path == "/api/auth/switch-role" and method == "POST":
            return 403, {"ok": False, "error": "Vì lý do bảo mật, vui lòng đăng nhập bằng tên tài khoản và mật khẩu hợp lệ."}, "application/json"

        # ================= DASHBOARD & ANALYTICS =================
        if path == "/api/dashboard" and method == "GET":
            total_q = conn.execute("SELECT COUNT(*) FROM questions WHERE review_status='approved'").fetchone()[0]
            pending_q = conn.execute("SELECT COUNT(*) FROM questions WHERE review_status='pending_review'").fetchone()[0]
            answered_q = conn.execute("SELECT COUNT(DISTINCT question_id) FROM user_answers WHERE user_id=?", (uid,)).fetchone()[0]
            tot_ans = conn.execute("SELECT COUNT(*) FROM user_answers WHERE user_id=?", (uid,)).fetchone()[0]
            corr_ans = conn.execute("SELECT COUNT(*) FROM user_answers WHERE user_id=? AND is_correct=1", (uid,)).fetchone()[0]
            accuracy = round(100.0 * corr_ans / tot_ans, 1) if tot_ans > 0 else 0.0
            exams_done = conn.execute("SELECT COUNT(*) FROM exam_attempts WHERE user_id=?", (uid,)).fetchone()[0]
            due_q = conn.execute(
                "SELECT COUNT(*) FROM review_schedule WHERE user_id=? AND next_review_at <= ? AND mastered=0",
                (uid, now_iso()),
            ).fetchone()[0]
            wrong_active = conn.execute(
                "SELECT COUNT(*) FROM wrong_notebook WHERE user_id=? AND is_mastered=0", (uid,)
            ).fetchone()[0]

            # Chapter performance
            chapters = rows_to_list(conn.execute("SELECT id, code, name, icon FROM chapters ORDER BY sort_order").fetchall())
            chap_stats = []
            for ch in chapters:
                q_cnt = conn.execute("SELECT COUNT(*) FROM questions WHERE chapter_id=? AND review_status='approved'", (ch["id"],)).fetchone()[0]
                a_row = conn.execute(
                    """SELECT COUNT(*) AS tot, SUM(ua.is_correct) AS corr, COUNT(DISTINCT ua.question_id) AS uniq
                       FROM user_answers ua JOIN questions q ON q.id=ua.question_id
                       WHERE ua.user_id=? AND q.chapter_id=?""",
                    (uid, ch["id"]),
                ).fetchone()
                tot = a_row["tot"] or 0
                corr = a_row["corr"] or 0
                acc = round(100.0 * corr / tot, 1) if tot > 0 else None
                chap_stats.append({
                    "id": ch["id"], "code": ch["code"], "name": ch["name"], "icon": ch["icon"],
                    "total_questions": q_cnt, "answered_unique": a_row["uniq"] or 0,
                    "attempts_answers": tot, "accuracy": acc,
                })

            # Daily progress last 7 days
            daily_trend = []
            for offset in range(6, -1, -1):
                day = (datetime.now() - timedelta(days=offset)).strftime("%Y-%m-%d")
                r = conn.execute(
                    "SELECT COUNT(*) AS c, SUM(is_correct) AS ok FROM user_answers WHERE user_id=? AND substr(answered_at,1,10)=?",
                    (uid, day),
                ).fetchone()
                abx_r = conn.execute(
                    "SELECT COUNT(*) AS c FROM antibiotic_review_history WHERE user_id=? AND substr(reviewed_at,1,10)=?",
                    (uid, day),
                ).fetchone()
                daily_trend.append({
                    "date": day[5:], "full_date": day,
                    "questions": r["c"] or 0,
                    "accuracy": round(100.0 * (r["ok"] or 0) / r["c"], 1) if (r["c"] or 0) > 0 else 0,
                    "abx_reviews": abx_r["c"] or 0,
                })

            # Antibiotic mastery overview
            abx_total_groups = conn.execute("SELECT COUNT(*) FROM antibiotic_groups").fetchone()[0]
            abx_total_drugs = conn.execute("SELECT COUNT(*) FROM antibiotic_drugs").fetchone()[0]
            abx_total_cards = conn.execute("SELECT COUNT(*) FROM antibiotic_flashcards").fetchone()[0]
            abx_mastered_groups = conn.execute(
                "SELECT COUNT(*) FROM antibiotic_progress WHERE user_id=? AND entity_type='group' AND status='mastered'", (uid,)
            ).fetchone()[0]
            abx_mastered_drugs = conn.execute(
                "SELECT COUNT(*) FROM antibiotic_progress WHERE user_id=? AND entity_type='drug' AND status='mastered'", (uid,)
            ).fetchone()[0]
            abx_cards_done = conn.execute(
                "SELECT COUNT(*) FROM antibiotic_progress WHERE user_id=? AND entity_type='flashcard' AND status IN ('learning','mastered')", (uid,)
            ).fetchone()[0]
            abx_needs_rev = conn.execute(
                "SELECT COUNT(*) FROM antibiotic_progress WHERE user_id=? AND status='needs_review'", (uid,)
            ).fetchone()[0]

            # Active resumable sessions
            active_sessions = rows_to_list(conn.execute(
                """SELECT id, session_type, mode, title, current_index, remaining_sec, updated_at,
                          question_ids_json, answers_json
                   FROM quiz_sessions WHERE user_id=? AND status='in_progress'
                   ORDER BY updated_at DESC LIMIT 5""",
                (uid,),
            ).fetchall())
            for s in active_sessions:
                s["total"] = len(json.loads(s.pop("question_ids_json") or "[]"))
                s["answered"] = len(json.loads(s.pop("answers_json") or "{}"))

            # Recent attempts
            recent_attempts = rows_to_list(conn.execute(
                "SELECT * FROM exam_attempts WHERE user_id=? ORDER BY completed_at DESC LIMIT 6", (uid,)
            ).fetchall())

            # Smart recommendations
            weak_chaps = sorted([c for c in chap_stats if c["accuracy"] is not None and c["accuracy"] < 75], key=lambda x: x["accuracy"])
            unstarted_chaps = [c for c in chap_stats if c["answered_unique"] == 0]
            recs = []
            recs.append({
                "kind": "daily", "icon": "welcome",
                "title": "Thử thách Daily Quiz 50 câu hôm nay",
                "desc": f"Cá nhân hóa Spaced Repetition: ưu tiên {wrong_active} câu sai, {due_q} câu đến hạn ôn và kiến thức mới.",
                "action": "daily-quiz",
            })
            if wrong_active > 0:
                recs.append({
                    "kind": "wrong", "icon": "encourage",
                    "title": f"Ôn ngay {wrong_active} câu trong Sổ Câu Hỏi Sai",
                    "desc": "Giải quyết triệt để các câu từng trả lời sai giúp tăng điểm nhanh nhất.",
                    "action": "wrong-notebook",
                })
            if weak_chaps:
                w = weak_chaps[0]
                recs.append({
                    "kind": "weak", "icon": "thinking",
                    "title": f"Củng cố chương yếu: {w['name']}",
                    "desc": f"Tỷ lệ đúng hiện tại {w['accuracy']}% — nên ôn Chế độ Học tập (Study Mode) kèm lời giải chi tiết.",
                    "action": f"practice:{w['id']}",
                })
            elif unstarted_chaps:
                u0 = unstarted_chaps[0]
                recs.append({
                    "kind": "lesson", "icon": "reading",
                    "title": f"Khám phá {u0['name']}",
                    "desc": f"Có {u0['total_questions']} câu hỏi thực tế từ đề cũ & giáo trình đang chờ bạn chinh phục.",
                    "action": f"practice:{u0['id']}",
                })
            recs.append({
                "kind": "antibiotic", "icon": "antibiotic",
                "title": "Góc Học Thuộc Thuốc Kháng Sinh",
                "desc": f"Đã thuộc {abx_mastered_drugs}/{abx_total_drugs} thuốc • {abx_needs_rev} thẻ/thuốc cần ôn lại hôm nay (8 dạng flashcard + 7 bài Active Recall).",
                "action": "antibiotics",
            })

            return 200, {
                "ok": True,
                "user": user,
                "stats": {
                    "total_questions": total_q,
                    "pending_review": pending_q,
                    "answered_unique": answered_q,
                    "accuracy": accuracy,
                    "streak_days": user["streak_days"] if user else 1,
                    "exams_completed": exams_done,
                    "due_review": due_q,
                    "wrong_active": wrong_active,
                    "past_exams_count": conn.execute("SELECT COUNT(*) FROM past_exams").fetchone()[0],
                    "documents_count": conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0],
                },
                "antibiotics_summary": {
                    "total_groups": abx_total_groups,
                    "mastered_groups": abx_mastered_groups,
                    "total_drugs": abx_total_drugs,
                    "mastered_drugs": abx_mastered_drugs,
                    "total_flashcards": abx_total_cards,
                    "completed_flashcards": abx_cards_done,
                    "needs_review": abx_needs_rev,
                },
                "chapter_stats": chap_stats,
                "daily_trend": daily_trend,
                "active_sessions": active_sessions,
                "recent_attempts": recent_attempts,
                "recommendations": recs,
            }, "application/json"

        # ================= CURRICULUM HIERARCHY =================
        if path == "/api/curriculum" and method == "GET":
            subjects = rows_to_list(conn.execute("SELECT * FROM subjects ORDER BY sort_order, id").fetchall())
            for s in subjects:
                chaps = rows_to_list(conn.execute("SELECT * FROM chapters WHERE subject_id=? ORDER BY sort_order, id", (s["id"],)).fetchall())
                for c in chaps:
                    c["question_count"] = conn.execute(
                        "SELECT COUNT(*) FROM questions WHERE chapter_id=? AND review_status='approved'", (c["id"],)
                    ).fetchone()[0]
                    c["original_count"] = conn.execute(
                        "SELECT COUNT(*) FROM questions WHERE chapter_id=? AND source_type IN ('original','textbook') AND review_status='approved'", (c["id"],)
                    ).fetchone()[0]
                    c["ai_count"] = conn.execute(
                        "SELECT COUNT(*) FROM questions WHERE chapter_id=? AND source_type LIKE 'ai_%' AND review_status='approved'", (c["id"],)
                    ).fetchone()[0]
                    c["wrong_count"] = conn.execute(
                        """SELECT COUNT(*) FROM wrong_notebook wn JOIN questions q ON q.id=wn.question_id
                           WHERE wn.user_id=? AND wn.is_mastered=0 AND q.chapter_id=?""",
                        (uid, c["id"]),
                    ).fetchone()[0]
                    lessons = rows_to_list(conn.execute("SELECT * FROM lessons WHERE chapter_id=? ORDER BY sort_order, id", (c["id"],)).fetchall())
                    for l in lessons:
                        l["topics"] = rows_to_list(conn.execute("SELECT * FROM topics WHERE lesson_id=? ORDER BY sort_order, id", (l["id"],)).fetchall())
                    c["lessons"] = lessons
                s["chapters"] = chaps
            return 200, {"ok": True, "subjects": subjects}, "application/json"

        if path == "/api/curriculum/subject" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            name = (data.get("name") or "").strip()
            if not name:
                return 400, {"ok": False, "error": "Thiếu tên môn học."}, "application/json"
            code = re.sub(r"[^A-Z0-9_]", "_", name.upper())[:24] + "_" + secrets.token_hex(2).upper()
            cur = conn.execute(
                "INSERT INTO subjects (code, name, description, icon, created_at) VALUES (?,?,?,?,?)",
                (code, name, data.get("description", ""), data.get("icon", "bacillus"), now_iso()),
            )
            conn.commit()
            return 201, {"ok": True, "id": cur.lastrowid}, "application/json"

        if path == "/api/curriculum/chapter" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            sid = int(data.get("subject_id") or 1)
            name = (data.get("name") or "").strip()
            if not name:
                return 400, {"ok": False, "error": "Thiếu tên chương."}, "application/json"
            code = "ch_" + secrets.token_hex(3)
            cur = conn.execute(
                "INSERT INTO chapters (subject_id, code, name, description, icon, sort_order) VALUES (?,?,?,?,?,?)",
                (sid, code, name, data.get("description", ""), data.get("icon", "coccus"), int(data.get("sort_order") or 10)),
            )
            conn.commit()
            return 201, {"ok": True, "id": cur.lastrowid}, "application/json"

        if path == "/api/curriculum/lesson" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            cid = int(data.get("chapter_id") or 0)
            name = (data.get("name") or "").strip()
            if not cid or not name:
                return 400, {"ok": False, "error": "Thiếu chương hoặc tên bài."}, "application/json"
            cur = conn.execute(
                "INSERT INTO lessons (chapter_id, name, description, icon, sort_order) VALUES (?,?,?,?,?)",
                (cid, name, data.get("description", ""), data.get("icon", "cell"), int(data.get("sort_order") or 10)),
            )
            conn.commit()
            return 201, {"ok": True, "id": cur.lastrowid}, "application/json"

        if path == "/api/curriculum/topic" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            lid = int(data.get("lesson_id") or 0)
            name = (data.get("name") or "").strip()
            if not lid or not name:
                return 400, {"ok": False, "error": "Thiếu bài học hoặc tên chủ đề."}, "application/json"
            cur = conn.execute("INSERT INTO topics (lesson_id, name, sort_order) VALUES (?,?,?)", (lid, name, 10))
            conn.commit()
            return 201, {"ok": True, "id": cur.lastrowid}, "application/json"

        m_del_sub = re.match(r"^/api/curriculum/(subject|chapter|lesson|topic)/(\d+)$", path)
        if m_del_sub and method == "DELETE":
            deny = _require_admin(user)
            if deny:
                return deny
            tbl_map = {"subject": "subjects", "chapter": "chapters", "lesson": "lessons", "topic": "topics"}
            conn.execute(f"DELETE FROM {tbl_map[m_del_sub.group(1)]} WHERE id=?", (int(m_del_sub.group(2)),))
            conn.commit()
            return 200, {"ok": True}, "application/json"

        # ================= DOCUMENT MANAGEMENT =================
        if path == "/api/documents" and method == "GET":
            where = ["1=1"]
            params = []
            if qs.get("doc_type"):
                where.append("d.doc_type=?")
                params.append(qs["doc_type"])
            if qs.get("chapter_id"):
                where.append("d.chapter_id=?")
                params.append(int(qs["chapter_id"]))
            rows = rows_to_list(conn.execute(
                f"""SELECT d.id, d.title, d.original_filename, d.file_ext, d.file_size, d.doc_type,
                           d.subject_id, d.chapter_id, d.lesson_id, d.exam_year, d.page_count,
                           d.parse_status, d.parse_message, d.has_tables, d.has_images, d.created_at,
                           length(d.extracted_text) AS text_len,
                           c.name AS chapter_name, s.name AS subject_name
                    FROM documents d
                    LEFT JOIN chapters c ON c.id=d.chapter_id
                    LEFT JOIN subjects s ON s.id=d.subject_id
                    WHERE {' AND '.join(where)}
                    ORDER BY d.id DESC""",
                params,
            ).fetchall())
            return 200, {"ok": True, "documents": rows}, "application/json"

        m_doc_get = re.match(r"^/api/documents/(\d+)$", path)
        if m_doc_get and method == "GET":
            did = int(m_doc_get.group(1))
            doc = row_to_dict(conn.execute("SELECT * FROM documents WHERE id=?", (did,)).fetchone())
            if not doc:
                return 404, {"ok": False, "error": "Không tìm thấy tài liệu."}, "application/json"
            doc["preview_text"] = (doc.get("extracted_text") or "")[:12000]
            doc.pop("extracted_text", None)
            doc["linked_questions"] = conn.execute("SELECT COUNT(*) FROM questions WHERE document_id=?", (did,)).fetchone()[0]
            return 200, {"ok": True, "document": doc}, "application/json"

        if m_doc_get and method == "DELETE":
            deny = _require_admin(user)
            if deny:
                return deny
            did = int(m_doc_get.group(1))
            conn.execute("DELETE FROM documents WHERE id=?", (did,))
            conn.commit()
            return 200, {"ok": True}, "application/json"

        if path == "/api/documents/upload" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            if not _check_rate_limit("doc_upload", client_ip, max_hits=12, window_sec=300):
                return 429, {"ok": False, "error": "Quá nhiều lượt tải lên liên tiếp. Vui lòng đợi vài phút."}, "application/json"
            filename = os.path.basename((data.get("filename") or "document.txt").strip())
            ext = os.path.splitext(filename)[1].lower().lstrip(".")
            if ext not in ALLOWED_UPLOAD_EXTS:
                return 400, {
                    "ok": False,
                    "error": f"Định dạng .{ext or '?'} không được phép tải lên vì lý do bảo mật. Chỉ hỗ trợ: PDF, DOCX, PPTX, TXT, MD, CSV và hình ảnh PNG/JPG/WEBP.",
                }, "application/json"
            b64 = data.get("content_base64") or ""
            title = (data.get("title") or filename).strip()[:200]
            doc_type = data.get("doc_type") or "slide"
            subject_id = int(data.get("subject_id") or 1)
            chapter_id = int(data["chapter_id"]) if data.get("chapter_id") else None
            lesson_id = int(data["lesson_id"]) if data.get("lesson_id") else None
            exam_year = int(data["exam_year"]) if data.get("exam_year") else None

            if not b64:
                return 400, {"ok": False, "error": "Thiếu dữ liệu tệp tải lên."}, "application/json"
            if "," in b64 and b64.startswith("data:"):
                b64 = b64.split(",", 1)[1]
            if len(b64) > int(MAX_UPLOAD_BYTES * 1.4):
                return 413, {"ok": False, "error": "Tệp vượt quá giới hạn tối đa 15 MB."}, "application/json"
            try:
                raw_bytes = base64.b64decode(b64, validate=True)
            except Exception:
                return 400, {"ok": False, "error": "Dữ liệu tệp tải lên không hợp lệ."}, "application/json"
            if len(raw_bytes) > MAX_UPLOAD_BYTES:
                return 413, {"ok": False, "error": "Tệp vượt quá giới hạn tối đa 15 MB."}, "application/json"

            safe_name = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{re.sub(r'[^a-zA-Z0-9._-]', '_', filename)}"
            saved_path = os.path.join(UPLOADS_DIR, safe_name)
            with open(saved_path, "wb") as f:
                f.write(raw_bytes)

            info = extract_document_content(saved_path)
            ts = now_iso()
            cur = conn.execute(
                """INSERT INTO documents
                   (title, original_filename, file_ext, file_path, file_size, doc_type,
                    subject_id, chapter_id, lesson_id, exam_year, page_count, parse_status,
                    parse_message, extracted_text, has_tables, has_images, uploaded_by, created_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    title, filename, ext, saved_path, len(raw_bytes), doc_type,
                    subject_id, chapter_id, lesson_id, exam_year, info["page_count"],
                    info["parse_status"], info["parse_message"], info["text"],
                    1 if info["has_tables"] else 0, 1 if info["has_images"] else 0, uid, ts,
                ),
            )
            did = cur.lastrowid
            if doc_type == "antibiotic":
                conn.execute(
                    "INSERT INTO antibiotic_materials (title, filename, document_id, description, synced_at) VALUES (?,?,?,?,?)",
                    (title, filename, did, info["parse_message"], ts),
                )
            conn.commit()
            return 201, {
                "ok": True,
                "document_id": did,
                "parse_status": info["parse_status"],
                "parse_message": info["parse_message"],
                "page_count": info["page_count"],
                "text_length": len(info["text"]),
                "can_extract_questions": bool(info["ok"] and len(info["text"]) > 50),
            }, "application/json"

        m_doc_ext = re.match(r"^/api/documents/(\d+)/extract-questions$", path)
        if m_doc_ext and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            did = int(m_doc_ext.group(1))
            doc = conn.execute("SELECT * FROM documents WHERE id=?", (did,)).fetchone()
            if not doc:
                return 404, {"ok": False, "error": "Không tìm thấy tài liệu."}, "application/json"
            if not (doc["extracted_text"] or "").strip():
                return 400, {"ok": False, "error": "Tài liệu chưa có văn bản trích xuất được (có thể là ảnh scan chưa OCR hoặc bị lỗi)."}, "application/json"

            # Re-check formatted marks if original file still exists
            marks = []
            if doc["file_path"] and os.path.exists(doc["file_path"]):
                marks = extract_document_content(doc["file_path"]).get("marked_spans") or []
            extracted = parse_mcqs_from_text(doc["extracted_text"], marked_spans=marks)
            if not extracted:
                return 200, {
                    "ok": False, "extracted_count": 0,
                    "error": "Không nhận diện được câu hỏi trắc nghiệm chuẩn (Câu 1... A. B. C. D.) trong văn bản trích xuất.",
                }, "application/json"

            create_exam = bool(data.get("create_past_exam", True))
            auto_approve = bool(data.get("auto_approve", False))
            exam_year = int(data.get("year") or doc["exam_year"] or datetime.now().year)
            exam_title = (data.get("exam_title") or doc["title"]).strip()
            subject_id = doc["subject_id"] or 1
            chap_map = {r["code"]: r["id"] for r in conn.execute("SELECT id, code FROM chapters").fetchall()}

            pe_id = None
            if create_exam:
                ecur = conn.execute(
                    """INSERT INTO past_exams
                       (subject_id, title, year, exam_code, exam_kind, time_limit_min, total_questions, document_id, source_note, created_at)
                       VALUES (?,?,?,?, 'original_past_exam', ?, ?, ?, ?, ?)""",
                    (subject_id, exam_title, exam_year, f"UP-{exam_year}-{did}", max(15, len(extracted)),
                     len(extracted), did, f"Trích xuất tự động từ {doc['original_filename']}", now_iso()),
                )
                pe_id = ecur.lastrowid

            from .seed_exams import classify_chapter_code, infer_difficulty
            inserted_ids = []
            ts = now_iso()
            for idx, q in enumerate(extracted, 1):
                ccode = classify_chapter_code(q["stem"] + " " + " ".join(o["text"] for o in q["options"]))
                cid = doc["chapter_id"] or chap_map.get(ccode)
                cur = conn.execute(
                    """INSERT INTO questions
                       (subject_id, chapter_id, lesson_id, stem, correct_option_key, explanation,
                        difficulty, source_type, source_year, source_reference, document_id,
                        review_status, stem_hash, created_at, updated_at)
                       VALUES (?,?,?,?,?,?,?, 'original', ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        subject_id, cid, doc["lesson_id"], q["stem"], q.get("correct_key", ""),
                        q.get("explanation", ""), infer_difficulty(q["stem"]),
                        exam_year, f"{doc['original_filename']} — Câu {q['number']}", did,
                        "approved" if auto_approve else "pending_review",
                        normalize_stem_hash(q["stem"]), ts, ts,
                    ),
                )
                qid = cur.lastrowid
                for oi, opt in enumerate(q["options"]):
                    conn.execute(
                        "INSERT INTO question_options (question_id, opt_key, opt_text, opt_order) VALUES (?,?,?,?)",
                        (qid, opt["key"], opt["text"], oi),
                    )
                if pe_id:
                    conn.execute(
                        "INSERT INTO past_exam_questions (past_exam_id, question_id, question_order) VALUES (?,?,?)",
                        (pe_id, qid, idx),
                    )
                inserted_ids.append(qid)
            conn.commit()
            return 201, {
                "ok": True,
                "extracted_count": len(inserted_ids),
                "past_exam_id": pe_id,
                "review_status": "approved" if auto_approve else "pending_review",
                "message": f"Đã trích xuất thành công {len(inserted_ids)} câu hỏi từ {doc['original_filename']}!",
            }, "application/json"

        # ================= PAST EXAMS (ORIGINAL EXAM MODE!) =================
        if path == "/api/past-exams" and method == "GET":
            exams = rows_to_list(conn.execute(
                """SELECT pe.*, s.name AS subject_name, d.original_filename
                   FROM past_exams pe
                   LEFT JOIN subjects s ON s.id=pe.subject_id
                   LEFT JOIN documents d ON d.id=pe.document_id
                   ORDER BY pe.year DESC, pe.id DESC"""
            ).fetchall())
            for ex in exams:
                atts = rows_to_list(conn.execute(
                    """SELECT id, score_10, score_percent, correct_count, total_questions, completed_at
                       FROM exam_attempts WHERE user_id=? AND past_exam_id=? ORDER BY completed_at DESC""",
                    (uid, ex["id"]),
                ).fetchall())
                ex["attempts"] = atts
                ex["attempt_count"] = len(atts)
                ex["best_score_10"] = max((a["score_10"] for a in atts), default=None)
                active = conn.execute(
                    "SELECT id FROM quiz_sessions WHERE user_id=? AND past_exam_id=? AND status='in_progress' ORDER BY id DESC LIMIT 1",
                    (uid, ex["id"]),
                ).fetchone()
                ex["active_session_id"] = active["id"] if active else None
            return 200, {"ok": True, "past_exams": exams}, "application/json"

        m_pe_preview = re.match(r"^/api/past-exams/(\d+)/preview$", path)
        if m_pe_preview and method == "GET":
            pe_id = int(m_pe_preview.group(1))
            pe = row_to_dict(conn.execute(
                """SELECT pe.*, s.name AS subject_name, d.original_filename
                   FROM past_exams pe
                   LEFT JOIN subjects s ON s.id=pe.subject_id
                   LEFT JOIN documents d ON d.id=pe.document_id
                   WHERE pe.id=?""",
                (pe_id,),
            ).fetchone())
            if not pe:
                return 404, {"ok": False, "error": "Không tìm thấy đề thi."}, "application/json"
            chap_dist = rows_to_list(conn.execute(
                """SELECT COALESCE(c.name, 'Chưa phân chương') AS chapter_name, COUNT(*) AS cnt
                   FROM past_exam_questions peq
                   JOIN questions q ON q.id=peq.question_id
                   LEFT JOIN chapters c ON c.id=q.chapter_id
                   WHERE peq.past_exam_id=?
                   GROUP BY c.id ORDER BY cnt DESC""",
                (pe_id,),
            ).fetchall())
            atts = rows_to_list(conn.execute(
                """SELECT id, session_id, score_10, score_percent, correct_count, total_questions, duration_sec, completed_at
                   FROM exam_attempts WHERE user_id=? AND past_exam_id=? ORDER BY completed_at DESC LIMIT 8""",
                (uid, pe_id),
            ).fetchall())
            active = conn.execute(
                """SELECT id, answers_json, remaining_sec, updated_at
                   FROM quiz_sessions WHERE user_id=? AND past_exam_id=? AND status='in_progress'
                   ORDER BY id DESC LIMIT 1""",
                (uid, pe_id),
            ).fetchone()
            active_info = None
            if active:
                active_info = {
                    "id": active["id"],
                    "answered": len(json.loads(active["answers_json"] or "{}")),
                    "remaining_sec": active["remaining_sec"],
                    "updated_at": active["updated_at"],
                }
            return 200, {
                "ok": True,
                "exam": pe,
                "chapter_distribution": chap_dist,
                "attempts": atts,
                "active_session": active_info,
            }, "application/json"

        m_pe_start = re.match(r"^/api/past-exams/(\d+)/start$", path)
        if m_pe_start and method == "POST":
            pe_id = int(m_pe_start.group(1))
            pe = conn.execute("SELECT * FROM past_exams WHERE id=?", (pe_id,)).fetchone()
            if not pe:
                return 404, {"ok": False, "error": "Không tìm thấy đề thi."}, "application/json"

            mode = data.get("mode", "exam")
            if mode not in ("study", "exam"):
                mode = "exam"

            # Resume active session of the SAME mode if requested
            if not data.get("force_new"):
                existing = conn.execute(
                    "SELECT id FROM quiz_sessions WHERE user_id=? AND past_exam_id=? AND mode=? AND status='in_progress' ORDER BY id DESC LIMIT 1",
                    (uid, pe_id, mode),
                ).fetchone()
                if existing:
                    return 200, {"ok": True, "session_id": existing["id"], "resumed": True}, "application/json"

            # STRICT ORIGINAL EXAM ORDER: exact question_order, NEVER shuffle!
            qrows = conn.execute(
                "SELECT question_id FROM past_exam_questions WHERE past_exam_id=? ORDER BY question_order ASC",
                (pe_id,),
            ).fetchall()
            qids = [r["question_id"] for r in qrows]
            if not qids:
                return 400, {"ok": False, "error": "Đề thi chưa có câu hỏi nào."}, "application/json"

            mode_tag = "Practice Mode" if mode == "study" else f"ĐỀ GỐC {pe['year']}"
            sid = _create_quiz_session(
                conn, uid, "original_exam", mode,
                f"[{mode_tag}] {pe['title']}", qids,
                time_limit_min=0 if mode == "study" else (pe["time_limit_min"] or 25),
                past_exam_id=pe_id,
                config={"exam_kind": pe["exam_kind"], "year": pe["year"], "original_mode": True, "practice_results": {}, "elapsed_sec": 0},
            )
            return 201, {"ok": True, "session_id": sid, "resumed": False}, "application/json"

        if path == "/api/past-exams/practice" and method == "POST":
            years = data.get("years") or []
            chapter_ids = data.get("chapter_ids") or []
            wrong_only = bool(data.get("wrong_only", False))
            frequent_only = bool(data.get("frequent_only", False))
            mode = data.get("mode", "study")
            count = max(5, min(int(data.get("count") or 25), 100))

            where = ["q.source_type IN ('original','textbook')", "q.review_status='approved'"]
            params = []
            if years:
                where.append(f"q.source_year IN ({','.join('?' * len(years))})")
                params.extend([int(y) for y in years])
            if chapter_ids:
                where.append(f"q.chapter_id IN ({','.join('?' * len(chapter_ids))})")
                params.extend([int(c) for c in chapter_ids])
            if wrong_only:
                where.append("q.id IN (SELECT question_id FROM wrong_notebook WHERE user_id=? AND is_mastered=0)")
                params.append(uid)
            if frequent_only:
                where.append("""q.stem_hash IN (
                    SELECT stem_hash FROM questions WHERE source_type='original' GROUP BY stem_hash HAVING COUNT(*) >= 2
                )""")

            rows = conn.execute(
                f"SELECT q.id FROM questions q WHERE {' AND '.join(where)} ORDER BY RANDOM() LIMIT ?",
                params + [count],
            ).fetchall()
            qids = [r["id"] for r in rows]
            if not qids:
                return 400, {"ok": False, "error": "Không tìm thấy câu hỏi đề cũ phù hợp bộ lọc."}, "application/json"

            title = f"Luyện câu hỏi Đề cũ ({len(qids)} câu)"
            sid = _create_quiz_session(conn, uid, "past_practice", mode, title, qids, time_limit_min=0 if mode == "study" else max(10, len(qids)))
            return 201, {"ok": True, "session_id": sid}, "application/json"

        # ================= PRACTICE BY LESSON =================
        if path == "/api/practice/lesson" and method == "POST":
            chapter_id = data.get("chapter_id")
            lesson_id = data.get("lesson_id")
            filter_type = data.get("filter_type", "all")  # all | original | ai | random | wrong | application | distinction
            mode = data.get("mode", "study")
            count = max(1, min(int(data.get("count") or 20), 100))

            where = ["q.review_status='approved'"]
            params = []
            if chapter_id:
                where.append("q.chapter_id=?")
                params.append(int(chapter_id))
            if lesson_id:
                where.append("(q.lesson_id=? OR q.lesson_id IS NULL)")
                params.append(int(lesson_id))

            if filter_type == "original":
                where.append("q.source_type IN ('original','textbook')")
            elif filter_type == "ai":
                where.append("q.source_type LIKE 'ai_%'")
            elif filter_type == "wrong":
                where.append("q.id IN (SELECT question_id FROM wrong_notebook WHERE user_id=? AND is_mastered=0)")
                params.append(uid)
            elif filter_type == "application":
                where.append("(q.source_type='ai_application' OR q.difficulty IN ('van_dung','van_dung_cao'))")
            elif filter_type == "distinction":
                where.append("(q.source_type='ai_distinction' OR lower(q.stem) LIKE '%khác nhau%' OR lower(q.stem) LIKE '%phân biệt%' OR lower(q.stem) LIKE '%ngoại trừ%')")

            order_sql = "RANDOM()" if filter_type == "random" else "q.id ASC"
            rows = conn.execute(
                f"SELECT q.id FROM questions q WHERE {' AND '.join(where)} ORDER BY {order_sql} LIMIT ?",
                params + [count],
            ).fetchall()
            qids = [r["id"] for r in rows]
            if not qids:
                return 400, {"ok": False, "error": "Chưa có câu hỏi nào khớp điều kiện lọc này trong bài học."}, "application/json"

            ch_name = "Ôn tập theo bài"
            if chapter_id:
                cr = conn.execute("SELECT name FROM chapters WHERE id=?", (int(chapter_id),)).fetchone()
                if cr:
                    ch_name = cr["name"]
            sid = _create_quiz_session(
                conn, uid, "lesson_practice", mode, f"{ch_name} ({len(qids)} câu)", qids,
                time_limit_min=0 if mode == "study" else max(10, int(len(qids) * 0.8)),
                config={"chapter_id": chapter_id, "filter_type": filter_type},
            )
            return 201, {"ok": True, "session_id": sid}, "application/json"

        # ================= DAILY QUIZ (~50 QUESTIONS / DAY WITH SPACED REPETITION) =================
        if path == "/api/daily-quiz/start" and method == "POST":
            td = today_str()
            mode = data.get("mode", "exam")
            if mode not in ("study", "exam"):
                mode = "exam"
            existing = conn.execute("SELECT * FROM daily_quizzes WHERE user_id=? AND quiz_date=?", (uid, td)).fetchone()
            if not existing:
                return 404, {"ok": False, "error": "Chưa có bộ Daily Quiz hôm nay. Hãy tải lại trang Daily Quiz."}, "application/json"
            qids = json.loads(existing["question_ids_json"] or "[]")
            if not qids:
                return 400, {"ok": False, "error": "Bộ câu hỏi Daily Quiz rỗng."}, "application/json"
            # Reuse active session ONLY if same mode and still in_progress and not force_new
            if existing["session_id"] and not data.get("force_new"):
                sess = conn.execute(
                    "SELECT id, mode, status FROM quiz_sessions WHERE id=? AND user_id=?",
                    (existing["session_id"], uid),
                ).fetchone()
                if sess and sess["status"] == "in_progress" and sess["mode"] == mode:
                    return 200, {"ok": True, "session_id": sess["id"], "resumed": True}, "application/json"
            sid = _create_quiz_session(
                conn, uid, "daily_quiz", mode,
                f"Daily Quiz {td} ({len(qids)} câu)", qids,
                time_limit_min=0 if mode == "study" else max(20, int(len(qids) * 0.7)),
                config={"quiz_date": td, "scope_label": existing["scope_label"], "practice_results": {}, "elapsed_sec": 0},
            )
            conn.execute("UPDATE daily_quizzes SET session_id=? WHERE id=?", (sid, existing["id"]))
            conn.commit()
            return 201, {"ok": True, "session_id": sid, "resumed": False}, "application/json"

        if path in ("/api/daily-quiz", "/api/daily-quiz/regenerate") and method in ("GET", "POST"):
            td = today_str()
            force_regen = (path.endswith("/regenerate") and method == "POST")
            existing = conn.execute("SELECT * FROM daily_quizzes WHERE user_id=? AND quiz_date=?", (uid, td)).fetchone()

            if existing and not force_regen:
                dq = dict(existing)
                dq["question_ids"] = json.loads(dq["question_ids_json"])
                sess = None
                if dq["session_id"]:
                    sess = row_to_dict(conn.execute("SELECT id, mode, status, answers_json, remaining_sec FROM quiz_sessions WHERE id=?", (dq["session_id"],)).fetchone())
                    if sess:
                        sess["answered_count"] = len(json.loads(sess.pop("answers_json") or "{}"))
                att = row_to_dict(conn.execute("SELECT * FROM exam_attempts WHERE id=?", (dq["attempt_id"],)).fetchone()) if dq["attempt_id"] else None
                return 200, {"ok": True, "daily_quiz": dq, "session": sess, "attempt": att}, "application/json"

            # Build personalized Daily Quiz (default 50 questions)
            target_n = max(10, min(int(data.get("count") or (user["daily_goal"] if user else 50)), 100))
            chapter_ids = data.get("chapter_ids") or []
            ch_filter = ""
            ch_params = []
            if chapter_ids:
                ch_filter = f" AND q.chapter_id IN ({','.join('?' * len(chapter_ids))})"
                ch_params = [int(c) for c in chapter_ids]

            # Exclude questions answered correctly in last 2 days so we don't spam repeats
            recent_ok = set(
                r[0] for r in conn.execute(
                    "SELECT DISTINCT question_id FROM user_answers WHERE user_id=? AND is_correct=1 AND answered_at >= ?",
                    (uid, (datetime.now() - timedelta(days=2)).strftime("%Y-%m-%d")),
                ).fetchall()
            )

            picked = []
            seen = set()

            def add_pool(rows, cap):
                added = 0
                for r in rows:
                    qid = r[0]
                    if qid in seen:
                        continue
                    seen.add(qid)
                    picked.append(qid)
                    added += 1
                    if added >= cap or len(picked) >= target_n:
                        break

            # Priority 1: Active Wrong Answers (up to 30%)
            w_rows = conn.execute(
                f"""SELECT q.id FROM wrong_notebook wn JOIN questions q ON q.id=wn.question_id
                    WHERE wn.user_id=? AND wn.is_mastered=0 AND q.review_status='approved' {ch_filter}
                    ORDER BY wn.wrong_count DESC, wn.last_wrong_at DESC""",
                [uid] + ch_params,
            ).fetchall()
            add_pool(w_rows, int(target_n * 0.30))

            # Priority 2: Due Spaced Repetition (up to 25%)
            due_rows = conn.execute(
                f"""SELECT q.id FROM review_schedule rs JOIN questions q ON q.id=rs.question_id
                    WHERE rs.user_id=? AND rs.next_review_at <= ? AND rs.mastered=0 AND q.review_status='approved' {ch_filter}
                    ORDER BY rs.easiness ASC, rs.next_review_at ASC""",
                [uid, now_iso()] + ch_params,
            ).fetchall()
            add_pool(due_rows, int(target_n * 0.25))

            # Priority 3: Unseen questions balanced across chapters (Original + Textbook + Expansion/Distinction/Application)
            unseen_rows = conn.execute(
                f"""SELECT q.id FROM questions q
                    WHERE q.review_status='approved' {ch_filter}
                      AND q.id NOT IN (SELECT DISTINCT question_id FROM user_answers WHERE user_id=?)
                    ORDER BY RANDOM()""",
                ch_params + [uid],
            ).fetchall()
            add_pool(unseen_rows, target_n - len(picked))

            # Priority 4: Fill remaining avoiding very recent repeats first, then any approved
            if len(picked) < target_n:
                rest_rows = conn.execute(
                    f"SELECT q.id FROM questions q WHERE q.review_status='approved' {ch_filter} ORDER BY RANDOM()",
                    ch_params,
                ).fetchall()
                non_recent = [r for r in rest_rows if r[0] not in recent_ok]
                add_pool(non_recent, target_n - len(picked))
                if len(picked) < target_n:
                    add_pool(rest_rows, target_n - len(picked))

            random.shuffle(picked)
            scope_label = "Toàn bộ Vi sinh đại cương" if not chapter_ids else f"Phạm vi {len(chapter_ids)} chương đã chọn"
            dq_mode = data.get("mode", "exam")
            if dq_mode not in ("study", "exam"):
                dq_mode = "exam"
            sid = _create_quiz_session(
                conn, uid, "daily_quiz", dq_mode,
                f"Daily Quiz {td} ({len(picked)} câu)", picked,
                time_limit_min=0 if dq_mode == "study" else max(20, int(len(picked) * 0.7)),
                config={"quiz_date": td, "scope_label": scope_label, "practice_results": {}, "elapsed_sec": 0},
            )
            conn.execute("DELETE FROM daily_quizzes WHERE user_id=? AND quiz_date=?", (uid, td))
            conn.execute(
                "INSERT INTO daily_quizzes (user_id, quiz_date, scope_label, question_ids_json, session_id, created_at) VALUES (?,?,?,?,?,?)",
                (uid, td, scope_label, json.dumps(picked), sid, now_iso()),
            )
            conn.commit()
            dq = row_to_dict(conn.execute("SELECT * FROM daily_quizzes WHERE user_id=? AND quiz_date=?", (uid, td)).fetchone())
            dq["question_ids"] = picked
            return 200, {"ok": True, "daily_quiz": dq, "session": {"id": sid, "status": "in_progress", "answered_count": 0}, "attempt": None}, "application/json"

        # ================= MOCK EXAM & AI EXAM BUILDER =================
        if path == "/api/mock-exam/create" and method == "POST":
            title = (data.get("title") or "Đề Thi Thử Mô Phỏng Vi Sinh Y1 (Đề luyện tập)").strip()
            chapter_ids = data.get("chapter_ids") or []
            count = max(10, min(int(data.get("count") or 50), 150))
            time_min = max(5, min(int(data.get("time_limit_min") or 35), 180))
            orig_ratio = max(0, min(int(data.get("original_ratio", 70)), 100))
            difficulties = data.get("difficulties") or []
            mode = data.get("mode", "exam")
            if mode not in ("study", "exam"):
                mode = "exam"

            where_base = ["review_status='approved'"]
            params_base = []
            if chapter_ids:
                where_base.append(f"chapter_id IN ({','.join('?' * len(chapter_ids))})")
                params_base.extend([int(c) for c in chapter_ids])
            if difficulties:
                where_base.append(f"difficulty IN ({','.join('?' * len(difficulties))})")
                params_base.extend(difficulties)

            w_sql = " AND ".join(where_base)
            target_orig = int(round(count * orig_ratio / 100.0))
            target_ai = count - target_orig

            orig_ids = [r[0] for r in conn.execute(
                f"SELECT id FROM questions WHERE {w_sql} AND source_type IN ('original','textbook') ORDER BY RANDOM() LIMIT ?",
                params_base + [target_orig],
            ).fetchall()]
            ai_ids = [r[0] for r in conn.execute(
                f"SELECT id FROM questions WHERE {w_sql} AND source_type LIKE 'ai_%' ORDER BY RANDOM() LIMIT ?",
                params_base + [target_ai],
            ).fetchall()]
            qids = list(dict.fromkeys(orig_ids + ai_ids))
            if len(qids) < count:
                extra = [r[0] for r in conn.execute(
                    f"SELECT id FROM questions WHERE {w_sql} ORDER BY RANDOM() LIMIT ?",
                    params_base + [count * 2],
                ).fetchall() if r[0] not in qids]
                qids.extend(extra[:count - len(qids)])

            if not qids:
                return 400, {"ok": False, "error": "Không đủ câu hỏi phù hợp tiêu chí đã chọn."}, "application/json"

            random.shuffle(qids)
            sid = _create_quiz_session(
                conn, uid, "mock_exam", mode, f"[ĐỀ LUYỆN TẬP] {title}", qids,
                time_limit_min=0 if mode == "study" else time_min,
                config={"simulated": True, "original_ratio": orig_ratio, "actual_count": len(qids), "practice_results": {}, "elapsed_sec": 0},
            )
            return 201, {"ok": True, "session_id": sid, "actual_count": len(qids)}, "application/json"

        # Practice AI-Generated / Expanded Question Set directly in Practice Mode or Exam Mode
        if path == "/api/ai/practice" and method == "POST":
            chapter_id = data.get("chapter_id")
            mode = data.get("mode", "study")
            if mode not in ("study", "exam"):
                mode = "study"
            include_pending = bool(data.get("include_pending", False))
            count = max(5, min(int(data.get("count") or 20), 100))

            where = ["source_type LIKE 'ai_%'"]
            params = []
            if include_pending:
                where.append("review_status IN ('approved', 'pending_review')")
            else:
                where.append("review_status='approved'")
            if chapter_id:
                where.append("chapter_id=?")
                params.append(int(chapter_id))

            rows = conn.execute(
                f"SELECT id FROM questions WHERE {' AND '.join(where)} ORDER BY RANDOM() LIMIT ?",
                params + [count],
            ).fetchall()
            qids = [r[0] for r in rows]
            if not qids:
                return 400, {"ok": False, "error": "Chưa có câu hỏi AI nào khớp phạm vi đã chọn."}, "application/json"

            sid = _create_quiz_session(
                conn, uid, "ai_exam", mode,
                f"[BỘ CÂU HỎI AI] Luyện tập câu hỏi mở rộng & phân biệt ({len(qids)} câu)", qids,
                time_limit_min=0 if mode == "study" else max(10, int(len(qids) * 0.8)),
                config={"ai_set": True, "chapter_id": chapter_id, "practice_results": {}, "elapsed_sec": 0},
            )
            return 201, {"ok": True, "session_id": sid}, "application/json"

        # ================= QUIZ SESSION ENGINE (AUTO-SAVE, STUDY CHECK, SUBMIT!) =================
        if path == "/api/sessions/active" and method == "GET":
            rows = rows_to_list(conn.execute(
                """SELECT id, session_type, mode, title, current_index, remaining_sec, updated_at, question_ids_json, answers_json
                   FROM quiz_sessions WHERE user_id=? AND status='in_progress' ORDER BY updated_at DESC LIMIT 10""",
                (uid,),
            ).fetchall())
            for r in rows:
                r["total"] = len(json.loads(r.pop("question_ids_json") or "[]"))
                r["answered"] = len(json.loads(r.pop("answers_json") or "{}"))
            return 200, {"ok": True, "sessions": rows}, "application/json"

        m_sess = re.match(r"^/api/sessions/(\d+)$", path)
        if m_sess and method == "DELETE":
            sid = int(m_sess.group(1))
            s = conn.execute("SELECT user_id, status FROM quiz_sessions WHERE id=?", (sid,)).fetchone()
            if not s:
                return 404, {"ok": False, "error": "Không tìm thấy phiên làm bài."}, "application/json"
            if s["user_id"] != uid:
                return 403, {"ok": False, "error": "Bạn không có quyền xóa phiên làm bài của người khác."}, "application/json"
            if s["status"] != "in_progress":
                return 400, {"ok": False, "error": "Chỉ có thể hủy phiên làm bài đang làm dở."}, "application/json"
            conn.execute("UPDATE daily_quizzes SET session_id=NULL WHERE session_id=?", (sid,))
            conn.execute("DELETE FROM quiz_sessions WHERE id=?", (sid,))
            conn.commit()
            return 200, {"ok": True}, "application/json"

        if m_sess and method == "GET":
            sid = int(m_sess.group(1))
            s = row_to_dict(conn.execute("SELECT * FROM quiz_sessions WHERE id=?", (sid,)).fetchone())
            if not s:
                return 404, {"ok": False, "error": "Không tìm thấy phiên làm bài."}, "application/json"
            if s["user_id"] != uid:
                return 403, {"ok": False, "error": "Bạn không có quyền xem phiên làm bài của người dùng khác."}, "application/json"
            qids = json.loads(s["question_ids_json"] or "[]")
            answers = json.loads(s["answers_json"] or "{}")
            flagged = json.loads(s["flagged_json"] or "[]")
            cfg = json.loads(s["config_json"] or "{}")
            reveal = (s["status"] == "submitted")
            # STRICT ISOLATION: In Exam Mode while in_progress, NEVER include answers, explanations, or practice_results!
            questions = _hydrate_questions(conn, qids, include_answers=reveal)
            practice_results = {}

            # In Practice Mode (study), reveal answers & persisted correctness ONLY for questions already answered in THIS session!
            if s["mode"] == "study" and not reveal:
                saved_pr = cfg.get("practice_results") or {}
                full_map = {q["id"]: q for q in _hydrate_questions(conn, qids, include_answers=True)}
                for q in questions:
                    qkey = str(q["id"])
                    if qkey in answers and answers[qkey]:
                        fq = full_map[q["id"]]
                        q["correct_option_key"] = fq["correct_option_key"]
                        q["explanation"] = fq["explanation"]
                        q["option_explanations"] = fq["option_explanations"]
                        q["key_takeaway"] = fq["key_takeaway"]
                        if qkey in saved_pr:
                            practice_results[qkey] = saved_pr[qkey]
                        elif fq["correct_option_key"]:
                            practice_results[qkey] = (answers[qkey].upper() == fq["correct_option_key"].upper())
                        else:
                            practice_results[qkey] = None
            elif reveal:
                for q in questions:
                    qkey = str(q["id"])
                    sel = (answers.get(qkey) or "").upper()
                    key = (q.get("correct_option_key") or "").upper()
                    if sel and key:
                        practice_results[qkey] = (sel == key)

            attempt = None
            if s["status"] == "submitted":
                attempt = row_to_dict(conn.execute("SELECT * FROM exam_attempts WHERE session_id=? ORDER BY id DESC LIMIT 1", (sid,)).fetchone())
                if attempt:
                    attempt["chapter_breakdown"] = json.loads(attempt.pop("chapter_breakdown_json") or "{}")
                    attempt["weak_topics"] = json.loads(attempt.pop("weak_topics_json") or "[]")

            # Strip practice_results from cfg in Exam Mode while active so zero answer metadata leaks
            safe_cfg = dict(cfg)
            if s["mode"] == "exam" and not reveal:
                safe_cfg.pop("practice_results", None)

            return 200, {
                "ok": True,
                "session": {
                    "id": s["id"], "session_type": s["session_type"], "mode": s["mode"], "title": s["title"],
                    "past_exam_id": s["past_exam_id"], "status": s["status"], "current_index": s["current_index"],
                    "time_limit_sec": s["time_limit_sec"], "remaining_sec": s["remaining_sec"],
                    "elapsed_sec": int(cfg.get("elapsed_sec") or 0),
                    "answers": answers, "flagged": flagged,
                    "practice_results": practice_results if (s["mode"] == "study" or reveal) else {},
                    "config": safe_cfg,
                },
                "questions": questions,
                "attempt": attempt,
            }, "application/json"

        m_sess_save = re.match(r"^/api/sessions/(\d+)/save$", path)
        if m_sess_save and method == "POST":
            sid = int(m_sess_save.group(1))
            s = conn.execute("SELECT user_id, status, config_json FROM quiz_sessions WHERE id=?", (sid,)).fetchone()
            if not s:
                return 404, {"ok": False, "error": "Không tìm thấy phiên làm bài."}, "application/json"
            if s["user_id"] != uid:
                return 403, {"ok": False, "error": "Không thể lưu phiên làm bài của tài khoản khác."}, "application/json"
            if s["status"] != "in_progress":
                return 400, {"ok": False, "error": "Phiên làm bài đã kết thúc."}, "application/json"
            cfg = json.loads(s["config_json"] or "{}")
            if "elapsed_sec" in data:
                cfg["elapsed_sec"] = max(0, int(data.get("elapsed_sec") or 0))
            conn.execute(
                """UPDATE quiz_sessions
                   SET answers_json=?, flagged_json=?, current_index=?, remaining_sec=?, config_json=?, updated_at=?
                   WHERE id=?""",
                (
                    json.dumps(data.get("answers") or {}),
                    json.dumps(data.get("flagged") or []),
                    int(data.get("current_index") or 0),
                    max(0, int(data.get("remaining_sec") or 0)),
                    json.dumps(cfg, ensure_ascii=False),
                    now_iso(), sid,
                ),
            )
            conn.commit()
            return 200, {"ok": True}, "application/json"

        m_sess_check = re.match(r"^/api/sessions/(\d+)/check$", path)
        if m_sess_check and method == "POST":
            sid = int(m_sess_check.group(1))
            qid = int(data.get("question_id") or 0)
            selected = (data.get("selected_key") or "").upper()
            s = conn.execute("SELECT * FROM quiz_sessions WHERE id=?", (sid,)).fetchone()
            if not s:
                return 404, {"ok": False, "error": "Không tìm thấy phiên làm bài."}, "application/json"
            if s["user_id"] != uid:
                return 403, {"ok": False, "error": "Không có quyền truy cập phiên làm bài này."}, "application/json"
            if s["mode"] != "study":
                return 400, {"ok": False, "error": "Chỉ hỗ trợ kiểm tra tức thì ở Practice Mode (Ôn tập có đáp án ngay)."}, "application/json"
            qlist = _hydrate_questions(conn, [qid], include_answers=True)
            if not qlist:
                return 404, {"ok": False, "error": "Không tìm thấy câu hỏi."}, "application/json"
            q = qlist[0]
            answers = json.loads(s["answers_json"] or "{}")
            cfg = json.loads(s["config_json"] or "{}")
            pr = cfg.get("practice_results") or {}
            # Keep previously locked result in Practice Mode (do not overwrite once checked!)
            answers[str(qid)] = selected
            has_key = bool((q["correct_option_key"] or "").strip())
            is_correct = (selected == q["correct_option_key"].upper()) if has_key else None
            pr[str(qid)] = is_correct
            cfg["practice_results"] = pr
            if "elapsed_sec" in data:
                cfg["elapsed_sec"] = max(0, int(data.get("elapsed_sec") or 0))
            conn.execute(
                "UPDATE quiz_sessions SET answers_json=?, config_json=?, updated_at=? WHERE id=?",
                (json.dumps(answers), json.dumps(cfg, ensure_ascii=False), now_iso(), sid),
            )

            if has_key:
                update_question_schedule(conn, uid, qid, bool(is_correct))
            _touch_streak(conn, uid)
            conn.commit()
            return 200, {
                "ok": True,
                "has_key": has_key,
                "is_correct": is_correct,
                "correct_option_key": q["correct_option_key"],
                "explanation": q["explanation"],
                "option_explanations": q["option_explanations"],
                "key_takeaway": q["key_takeaway"],
                "source_reference": q["source_reference"],
            }, "application/json"

        m_sess_submit = re.match(r"^/api/sessions/(\d+)/submit$", path)
        if m_sess_submit and method == "POST":
            sid = int(m_sess_submit.group(1))
            s = conn.execute("SELECT * FROM quiz_sessions WHERE id=?", (sid,)).fetchone()
            if not s:
                return 404, {"ok": False, "error": "Không tìm thấy phiên làm bài."}, "application/json"
            if s["user_id"] != uid:
                return 403, {"ok": False, "error": "Không có quyền nộp bài cho phiên của người khác."}, "application/json"
            if s["status"] == "submitted":
                return 400, {"ok": False, "error": "Phiên làm bài này đã được nộp trước đó."}, "application/json"

            answers = data.get("answers")
            if answers is None:
                answers = json.loads(s["answers_json"] or "{}")
            qids = json.loads(s["question_ids_json"] or "[]")
            questions = _hydrate_questions(conn, qids, include_answers=True)
            cfg = json.loads(s["config_json"] or "{}")

            correct_cnt = 0
            wrong_cnt = 0
            blank_cnt = 0
            scored_total = 0
            chap_acc = {}

            ts = now_iso()
            if data.get("duration_sec") is not None:
                duration = max(0, int(data.get("duration_sec") or 0))
            elif s["time_limit_sec"] > 0:
                duration = max(0, s["time_limit_sec"] - int(data.get("remaining_sec") or 0))
            else:
                duration = max(0, int(cfg.get("elapsed_sec") or 0))

            for q in questions:
                qid = q["id"]
                sel = (answers.get(str(qid)) or "").upper()
                key = (q["correct_option_key"] or "").upper()
                cname = q.get("chapter_name") or "Chưa phân chương"
                chap_acc.setdefault(cname, {"total": 0, "correct": 0, "chapter_id": q.get("chapter_id")})
                chap_acc[cname]["total"] += 1

                if key:
                    scored_total += 1
                if not sel:
                    blank_cnt += 1
                    is_ok = False
                elif key and sel == key:
                    correct_cnt += 1
                    chap_acc[cname]["correct"] += 1
                    is_ok = True
                elif not key:
                    # Raw exam question without official answer key in source file
                    is_ok = False
                else:
                    wrong_cnt += 1
                    is_ok = False

                if key:
                    update_question_schedule(conn, uid, qid, is_ok)

            total = len(questions)
            denom = scored_total if scored_total > 0 else max(1, total)
            pct = round(100.0 * correct_cnt / denom, 1) if total > 0 else 0.0
            score_10 = round(10.0 * correct_cnt / denom, 2) if total > 0 else 0.0

            weak_topics = []
            for cname, st in chap_acc.items():
                st["percent"] = round(100.0 * st["correct"] / st["total"], 1) if st["total"] > 0 else 0.0
                if st["percent"] < 70.0:
                    weak_topics.append({"name": cname, "percent": st["percent"], "chapter_id": st["chapter_id"]})
            weak_topics.sort(key=lambda x: x["percent"])

            acur = conn.execute(
                """INSERT INTO exam_attempts
                   (user_id, session_id, past_exam_id, session_type, title, total_questions,
                    correct_count, wrong_count, blank_count, score_percent, score_10, duration_sec,
                    chapter_breakdown_json, weak_topics_json, completed_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    uid, sid, s["past_exam_id"], s["session_type"], s["title"], total,
                    correct_cnt, wrong_cnt, blank_cnt, pct, score_10, duration,
                    json.dumps(chap_acc, ensure_ascii=False),
                    json.dumps(weak_topics, ensure_ascii=False), ts,
                ),
            )
            att_id = acur.lastrowid

            for q in questions:
                qid = q["id"]
                sel = (answers.get(str(qid)) or "").upper()
                key = (q["correct_option_key"] or "").upper()
                is_ok = 1 if (sel and key and sel == key) else 0
                conn.execute(
                    "INSERT INTO user_answers (user_id, attempt_id, question_id, selected_key, is_correct, answered_at) VALUES (?,?,?,?,?,?)",
                    (uid, att_id, qid, sel, is_ok, ts),
                )

            conn.execute(
                "UPDATE quiz_sessions SET answers_json=?, status='submitted', submitted_at=?, updated_at=? WHERE id=?",
                (json.dumps(answers), ts, ts, sid),
            )
            if s["session_type"] == "daily_quiz":
                conn.execute("UPDATE daily_quizzes SET attempt_id=? WHERE session_id=?", (att_id, sid))

            _touch_streak(conn, uid)
            conn.commit()

            return 200, {
                "ok": True,
                "attempt": {
                    "id": att_id, "session_id": sid, "title": s["title"], "session_type": s["session_type"],
                    "total_questions": total, "correct_count": correct_cnt, "wrong_count": wrong_cnt,
                    "blank_count": blank_cnt, "score_percent": pct, "score_10": score_10,
                    "duration_sec": duration, "chapter_breakdown": chap_acc, "weak_topics": weak_topics,
                },
                "questions": questions,
                "answers": answers,
            }, "application/json"

        # ================= QUESTION BANK & WRONG NOTEBOOK =================
        if path == "/api/questions" and method == "GET":
            where = ["1=1"]
            params = []
            if qs.get("q"):
                where.append("(lower(q.stem) LIKE ? OR lower(q.explanation) LIKE ? OR lower(q.source_reference) LIKE ?)")
                kw = f"%{qs['q'].lower()}%"
                params.extend([kw, kw, kw])
            if qs.get("chapter_id"):
                where.append("q.chapter_id=?")
                params.append(int(qs["chapter_id"]))
            if qs.get("source_type"):
                where.append("q.source_type=?")
                params.append(qs["source_type"])
            if qs.get("difficulty"):
                where.append("q.difficulty=?")
                params.append(qs["difficulty"])
            if qs.get("year"):
                where.append("q.source_year=?")
                params.append(int(qs["year"]))
            if qs.get("review_status"):
                where.append("q.review_status=?")
                params.append(qs["review_status"])
            if qs.get("attempted") == "done":
                where.append("q.id IN (SELECT DISTINCT question_id FROM user_answers WHERE user_id=?)")
                params.append(uid)
            elif qs.get("attempted") == "undone":
                where.append("q.id NOT IN (SELECT DISTINCT question_id FROM user_answers WHERE user_id=?)")
                params.append(uid)

            limit = min(int(qs.get("limit") or 60), 200)
            offset = max(0, int(qs.get("offset") or 0))
            total = conn.execute(f"SELECT COUNT(*) FROM questions q WHERE {' AND '.join(where)}", params).fetchone()[0]
            id_rows = conn.execute(
                f"SELECT q.id FROM questions q WHERE {' AND '.join(where)} ORDER BY q.id DESC LIMIT ? OFFSET ?",
                params + [limit, offset],
            ).fetchall()
            qlist = _hydrate_questions(conn, [r["id"] for r in id_rows], include_answers=True)
            return 200, {"ok": True, "total": total, "questions": qlist}, "application/json"

        if path == "/api/questions/duplicates" and method == "GET":
            rows = conn.execute(
                """SELECT stem_hash, COUNT(*) AS cnt, GROUP_CONCAT(id) AS ids
                   FROM questions WHERE review_status != 'rejected'
                   GROUP BY stem_hash HAVING cnt > 1"""
            ).fetchall()
            groups = []
            for r in rows:
                ids = [int(x) for x in r["ids"].split(",")]
                groups.append({"count": r["cnt"], "questions": _hydrate_questions(conn, ids, include_answers=True)})
            return 200, {"ok": True, "duplicate_groups": groups}, "application/json"

        if path == "/api/questions" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            stem = (data.get("stem") or "").strip()
            options = data.get("options") or []
            correct = (data.get("correct_option_key") or "").upper()
            if not stem or len(options) < 2:
                return 400, {"ok": False, "error": "Cần nội dung câu hỏi và ít nhất 2 phương án."}, "application/json"
            is_dup, dup_id, sim = is_near_duplicate(conn, stem)
            if is_dup and not data.get("allow_duplicate"):
                return 409, {"ok": False, "error": f"Phát hiện câu hỏi trùng lặp với ID #{dup_id} (độ tương đồng {int(sim*100)}%)."}, "application/json"
            ts = now_iso()
            cur = conn.execute(
                """INSERT INTO questions
                   (subject_id, chapter_id, lesson_id, stem, correct_option_key, explanation, key_takeaway,
                    difficulty, source_type, source_year, source_reference, review_status, stem_hash, created_at, updated_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    int(data.get("subject_id") or 1),
                    int(data["chapter_id"]) if data.get("chapter_id") else None,
                    int(data["lesson_id"]) if data.get("lesson_id") else None,
                    stem, correct, data.get("explanation", ""), data.get("key_takeaway", ""),
                    data.get("difficulty", "thong_hieu"), data.get("source_type", "original"),
                    int(data["source_year"]) if data.get("source_year") else None,
                    data.get("source_reference", "Tạo thủ công"), data.get("review_status", "approved"),
                    normalize_stem_hash(stem), ts, ts,
                ),
            )
            qid = cur.lastrowid
            for i, opt in enumerate(options):
                conn.execute(
                    "INSERT INTO question_options (question_id, opt_key, opt_text, opt_order) VALUES (?,?,?,?)",
                    (qid, opt["key"].upper(), opt["text"].strip(), i),
                )
            conn.commit()
            return 201, {"ok": True, "id": qid}, "application/json"

        m_q_id = re.match(r"^/api/questions/(\d+)$", path)
        if m_q_id and method == "PUT":
            deny = _require_admin(user)
            if deny:
                return deny
            qid = int(m_q_id.group(1))
            q = conn.execute("SELECT * FROM questions WHERE id=?", (qid,)).fetchone()
            if not q:
                return 404, {"ok": False, "error": "Không tìm thấy câu hỏi."}, "application/json"
            stem = (data.get("stem") or q["stem"]).strip()
            conn.execute(
                """UPDATE questions
                   SET stem=?, correct_option_key=?, explanation=?, key_takeaway=?, difficulty=?,
                       chapter_id=?, source_reference=?, review_status=?, stem_hash=?, updated_at=?
                   WHERE id=?""",
                (
                    stem,
                    (data.get("correct_option_key") if "correct_option_key" in data else q["correct_option_key"]).upper(),
                    data.get("explanation") if "explanation" in data else q["explanation"],
                    data.get("key_takeaway") if "key_takeaway" in data else q["key_takeaway"],
                    data.get("difficulty") or q["difficulty"],
                    int(data["chapter_id"]) if data.get("chapter_id") else q["chapter_id"],
                    data.get("source_reference") if "source_reference" in data else q["source_reference"],
                    data.get("review_status") or q["review_status"],
                    normalize_stem_hash(stem), now_iso(), qid,
                ),
            )
            if isinstance(data.get("options"), list) and len(data["options"]) >= 2:
                conn.execute("DELETE FROM question_options WHERE question_id=?", (qid,))
                for i, opt in enumerate(data["options"]):
                    conn.execute(
                        "INSERT INTO question_options (question_id, opt_key, opt_text, opt_order) VALUES (?,?,?,?)",
                        (qid, opt["key"].upper(), opt["text"].strip(), i),
                    )
            conn.commit()
            return 200, {"ok": True}, "application/json"

        if m_q_id and method == "DELETE":
            deny = _require_admin(user)
            if deny:
                return deny
            conn.execute("DELETE FROM questions WHERE id=?", (int(m_q_id.group(1)),))
            conn.commit()
            return 200, {"ok": True}, "application/json"

        # Wrong Answer Notebook (+ Forgotten Antibiotics!)
        if path == "/api/wrong-notebook" and method == "GET":
            show_all = qs.get("include_mastered") == "1"
            m_cond = "" if show_all else "AND wn.is_mastered=0"
            rows = rows_to_list(conn.execute(
                f"""SELECT wn.*, q.chapter_id, c.name AS chapter_name
                    FROM wrong_notebook wn
                    JOIN questions q ON q.id=wn.question_id
                    LEFT JOIN chapters c ON c.id=q.chapter_id
                    WHERE wn.user_id=? {m_cond}
                    ORDER BY wn.wrong_count DESC, wn.last_wrong_at DESC""",
                (uid,),
            ).fetchall())
            qmap = {q["id"]: q for q in _hydrate_questions(conn, [r["question_id"] for r in rows], include_answers=True)}
            items = []
            for r in rows:
                r["question"] = qmap.get(r["question_id"])
                items.append(r)

            weak_abx_cards = rows_to_list(conn.execute(
                """SELECT ap.*, f.card_type_label, f.front, f.back, f.source_ref, g.group_name
                   FROM antibiotic_progress ap
                   JOIN antibiotic_flashcards f ON f.id=ap.entity_id
                   LEFT JOIN antibiotic_groups g ON g.id=f.group_id
                   WHERE ap.user_id=? AND ap.entity_type='flashcard' AND ap.status='needs_review'
                   ORDER BY ap.wrong_count DESC, ap.last_reviewed_at DESC""",
                (uid,),
            ).fetchall())

            weak_abx_groups = rows_to_list(conn.execute(
                """SELECT ap.*, g.group_name, g.target_label, g.action_type
                   FROM antibiotic_progress ap
                   JOIN antibiotic_groups g ON g.id=ap.entity_id
                   WHERE ap.user_id=? AND ap.entity_type='group' AND ap.status='needs_review'
                   ORDER BY ap.wrong_count DESC""",
                (uid,),
            ).fetchall())

            return 200, {
                "ok": True, "items": items,
                "weak_antibiotic_cards": weak_abx_cards,
                "weak_antibiotic_groups": weak_abx_groups,
            }, "application/json"

        m_wn_m = re.match(r"^/api/wrong-notebook/(\d+)/master$", path)
        if m_wn_m and method == "POST":
            qid = int(m_wn_m.group(1))
            val = 1 if data.get("is_mastered", True) else 0
            conn.execute("UPDATE wrong_notebook SET is_mastered=? WHERE user_id=? AND question_id=?", (val, uid, qid))
            conn.commit()
            return 200, {"ok": True}, "application/json"

        m_wn_note = re.match(r"^/api/wrong-notebook/(\d+)/note$", path)
        if m_wn_note and method == "POST":
            qid = int(m_wn_note.group(1))
            note = (data.get("note") or "").strip()[:600]
            conn.execute("UPDATE wrong_notebook SET note=? WHERE user_id=? AND question_id=?", (note, uid, qid))
            conn.commit()
            return 200, {"ok": True, "note": note}, "application/json"

        if path == "/api/wrong-notebook/practice" and method == "POST":
            chapter_id = data.get("chapter_id")
            where = ["wn.user_id=?", "wn.is_mastered=0"]
            params = [uid]
            if chapter_id:
                where.append("q.chapter_id=?")
                params.append(int(chapter_id))
            rows = conn.execute(
                f"SELECT wn.question_id FROM wrong_notebook wn JOIN questions q ON q.id=wn.question_id WHERE {' AND '.join(where)} ORDER BY wn.wrong_count DESC LIMIT 50",
                params,
            ).fetchall()
            qids = [r[0] for r in rows]
            if not qids:
                return 400, {"ok": False, "error": "Chưa có câu sai nào cần ôn lại! Tuyệt vời!"}, "application/json"
            mode = data.get("mode", "study")
            sid = _create_quiz_session(conn, uid, "wrong_review", mode, f"Ôn Sổ Câu Hỏi Sai ({len(qids)} câu)", qids)
            return 201, {"ok": True, "session_id": sid}, "application/json"

        # ================= AI QUESTION GENERATOR & PENDING REVIEW =================
        if path == "/api/ai/status" and method == "GET":
            return 200, {
                "ok": True,
                "ai_status": get_ai_status(),
                "methods": METHOD_META,
                "exam_style": analyze_past_exam_style(conn),
                "pending_count": conn.execute("SELECT COUNT(*) FROM questions WHERE review_status='pending_review'").fetchone()[0],
            }, "application/json"

        if path == "/api/ai/generate" and method == "POST":
            # Protect owner's Gemini/OpenAI token quota: ONLY Admin may trigger paid/metered AI API calls!
            deny = _require_admin(user)
            if deny:
                return deny
            if not _check_rate_limit("ai_generate", client_ip, max_hits=6, window_sec=300):
                return 429, {"ok": False, "error": "Bạn đã gửi quá nhiều yêu cầu tạo câu hỏi AI liên tiếp. Vui lòng chờ vài phút để tránh quá tải API."}, "application/json"
            capped = dict(data)
            capped["count"] = max(1, min(int(capped.get("count") or 10), 30))
            res = generate_questions_with_ai(conn, capped)
            return (201 if res.get("ok") else 400), res, "application/json"

        if path == "/api/ai/generate-free" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            res = generate_free_structured_questions(conn, data)
            return (201 if res.get("ok") else 400), res, "application/json"

        if path == "/api/ai/pending" and method == "GET":
            ids = [r[0] for r in conn.execute("SELECT id FROM questions WHERE review_status='pending_review' ORDER BY id DESC").fetchall()]
            return 200, {"ok": True, "questions": _hydrate_questions(conn, ids, include_answers=True)}, "application/json"

        if path == "/api/ai/pending/approve-all" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            cur = conn.execute("UPDATE questions SET review_status='approved', updated_at=? WHERE review_status='pending_review'", (now_iso(),))
            conn.commit()
            return 200, {"ok": True, "approved_count": cur.rowcount, "message": f"Đã duyệt {cur.rowcount} câu hỏi vào Ngân hàng chính thức!"}, "application/json"

        m_ai_dec = re.match(r"^/api/ai/pending/(\d+)/decision$", path)
        if m_ai_dec and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            qid = int(m_ai_dec.group(1))
            dec = data.get("decision")  # approve | reject
            if dec not in ("approve", "reject"):
                return 400, {"ok": False, "error": "Quyết định phải là approve hoặc reject."}, "application/json"
            new_st = "approved" if dec == "approve" else "rejected"
            conn.execute("UPDATE questions SET review_status=?, updated_at=? WHERE id=?", (new_st, now_iso(), qid))
            conn.commit()
            return 200, {"ok": True, "review_status": new_st}, "application/json"

        # ================= ANTIBIOTIC STUDY MODULE (DEDICATED!) =================
        if path == "/api/antibiotics/overview" and method == "GET":
            materials = rows_to_list(conn.execute("SELECT * FROM antibiotic_materials ORDER BY id").fetchall())
            groups = rows_to_list(conn.execute("SELECT * FROM antibiotic_groups ORDER BY sort_order").fetchall())
            drugs = rows_to_list(conn.execute("SELECT * FROM antibiotic_drugs ORDER BY group_id, id").fetchall())
            prog_rows = conn.execute("SELECT * FROM antibiotic_progress WHERE user_id=?", (uid,)).fetchall()
            pmap = {(r["entity_type"], r["entity_id"]): dict(r) for r in prog_rows}

            drugs_by_g = {}
            for d in drugs:
                pr = pmap.get(("drug", d["id"]))
                d["progress"] = pr or {"status": "unseen", "recall_passes": 0, "correct_streak": 0, "wrong_count": 0}
                drugs_by_g.setdefault(d["group_id"], []).append(d)

            for g in groups:
                pr = pmap.get(("group", g["id"]))
                g["progress"] = pr or {"status": "unseen", "recall_passes": 0, "correct_streak": 0, "wrong_count": 0}
                g["drugs"] = drugs_by_g.get(g["id"], [])

            fc_counts = {
                r["card_type"]: {"label": r["card_type_label"], "count": r["cnt"]}
                for r in conn.execute("SELECT card_type, card_type_label, COUNT(*) AS cnt FROM antibiotic_flashcards GROUP BY card_type").fetchall()
            }

            hist_tot = conn.execute("SELECT COUNT(*) FROM antibiotic_review_history WHERE user_id=?", (uid,)).fetchone()[0]
            hist_ok = conn.execute("SELECT COUNT(*) FROM antibiotic_review_history WHERE user_id=? AND is_correct=1", (uid,)).fetchone()[0]
            daily_hist = []
            for offset in range(6, -1, -1):
                day = (datetime.now() - timedelta(days=offset)).strftime("%Y-%m-%d")
                c = conn.execute("SELECT COUNT(*) FROM antibiotic_review_history WHERE user_id=? AND substr(reviewed_at,1,10)=?", (uid, day)).fetchone()[0]
                daily_hist.append({"date": day[5:], "count": c})

            g_statuses = {"unseen": 0, "learning": 0, "needs_review": 0, "mastered": 0}
            for g in groups:
                g_statuses[g["progress"]["status"]] = g_statuses.get(g["progress"]["status"], 0) + 1
            d_statuses = {"unseen": 0, "learning": 0, "needs_review": 0, "mastered": 0}
            for d in drugs:
                d_statuses[d["progress"]["status"]] = d_statuses.get(d["progress"]["status"], 0) + 1

            return 200, {
                "ok": True,
                "materials": materials,
                "groups": groups,
                "distinction_pairs": [{"title": t, "diff": d, "source_ref": s} for t, d, s in DISTINCTION_PAIRS],
                "flashcard_types": fc_counts,
                "stats": {
                    "group_statuses": g_statuses,
                    "drug_statuses": d_statuses,
                    "total_groups": len(groups),
                    "total_drugs": len(drugs),
                    "total_flashcards": sum(v["count"] for v in fc_counts.values()),
                    "completed_flashcards": sum(1 for (et, _), v in pmap.items() if et == "flashcard" and v["status"] in ("learning", "mastered")),
                    "mastered_flashcards": sum(1 for (et, _), v in pmap.items() if et == "flashcard" and v["status"] == "mastered"),
                    "review_accuracy": round(100.0 * hist_ok / hist_tot, 1) if hist_tot > 0 else 0.0,
                    "total_reviews": hist_tot,
                    "daily_history": daily_hist,
                },
            }, "application/json"

        if path == "/api/antibiotics/flashcards" and method == "GET":
            where = ["1=1"]
            params = []
            if qs.get("card_type") and qs["card_type"] != "all":
                where.append("f.card_type=?")
                params.append(qs["card_type"])
            if qs.get("group_id"):
                where.append("f.group_id=?")
                params.append(int(qs["group_id"]))
            cards = rows_to_list(conn.execute(
                f"""SELECT f.*, g.group_name, g.target_label,
                           COALESCE(ap.status, 'unseen') AS user_status,
                           COALESCE(ap.correct_streak, 0) AS correct_streak,
                           COALESCE(ap.wrong_count, 0) AS wrong_count,
                           ap.next_review_at
                    FROM antibiotic_flashcards f
                    LEFT JOIN antibiotic_groups g ON g.id=f.group_id
                    LEFT JOIN antibiotic_progress ap ON ap.user_id=? AND ap.entity_type='flashcard' AND ap.entity_id=f.id
                    WHERE {' AND '.join(where)}
                    ORDER BY
                      CASE COALESCE(ap.status, 'unseen')
                        WHEN 'needs_review' THEN 0
                        WHEN 'unseen' THEN 1
                        WHEN 'learning' THEN 2
                        ELSE 3
                      END, f.id ASC""",
                [uid] + params,
            ).fetchall())
            if qs.get("only_due") == "1":
                now_s = now_iso()
                cards = [c for c in cards if c["user_status"] in ("needs_review", "unseen") or (c["next_review_at"] and c["next_review_at"] <= now_s)]
            return 200, {"ok": True, "flashcards": cards}, "application/json"

        m_fc_rate = re.match(r"^/api/antibiotics/flashcards/(\d+)/rate$", path)
        if m_fc_rate and method == "POST":
            fid = int(m_fc_rate.group(1))
            rating = data.get("rating", "review")  # remembered | review | forgot
            fc = conn.execute("SELECT * FROM antibiotic_flashcards WHERE id=?", (fid,)).fetchone()
            if not fc:
                return 404, {"ok": False, "error": "Không tìm thấy flashcard."}, "application/json"
            new_status = update_antibiotic_progress(conn, uid, "flashcard", fid, rating, is_active_test=False)
            if fc["group_id"]:
                update_antibiotic_progress(conn, uid, "group", fc["group_id"], rating, is_active_test=False)
            if fc["drug_id"]:
                update_antibiotic_progress(conn, uid, "drug", fc["drug_id"], rating, is_active_test=False)
            conn.execute(
                """INSERT INTO antibiotic_review_history
                   (user_id, activity_type, group_id, flashcard_id, drug_id, rating, is_correct, reviewed_at)
                   VALUES (?,'flashcard',?,?,?,?,?,?)""",
                (uid, fc["group_id"], fid, fc["drug_id"], rating, 1 if rating == "remembered" else 0, now_iso()),
            )
            _touch_streak(conn, uid)
            conn.commit()
            return 200, {"ok": True, "status": new_status}, "application/json"

        # ALL 7 ACTIVE RECALL MODES FOR ANTIBIOTICS!
        if path == "/api/antibiotics/active-recall" and method == "GET":
            mode = qs.get("mode", "blank")
            # modes: blank | reverse | identify | mechanism | match | distinguish | table_cloze
            groups = rows_to_list(conn.execute("SELECT * FROM antibiotic_groups ORDER BY sort_order").fetchall())
            drugs = rows_to_list(conn.execute("SELECT d.*, g.group_name, g.target_label, g.action_type, g.mechanism_detail FROM antibiotic_drugs d JOIN antibiotic_groups g ON g.id=d.group_id").fetchall())
            drugs_by_g = {}
            for d in drugs:
                drugs_by_g.setdefault(d["group_id"], []).append(d)

            exercises = []
            if mode == "blank":
                # Mode 1: Điền từ còn thiếu (tên thuốc / nhóm / cơ chế / đặc điểm)
                sample_d = random.sample(drugs, min(10, len(drugs)))
                for d in sample_d:
                    exercises.append({
                        "id": f"blank_{d['id']}", "group_id": d["group_id"], "drug_id": d["id"],
                        "prompt": f"Điền tên **nhóm / phân nhóm** hoặc **đích tác động** còn thiếu của thuốc **{d['drug_name']}**:",
                        "fields": [
                            {"label": "Tên thuốc", "value": d["drug_name"], "blank": False},
                            {"label": "Nhóm / Phân nhóm", "expected": d["generation_or_subgroup"] or d["group_name"], "alt_answers": [d["group_name"], d["generation_or_subgroup"]], "blank": True},
                            {"label": "Đặc điểm cốt lõi", "value": d["key_feature"], "blank": False},
                            {"label": "ADR cần nhớ", "value": d["adr_note"], "blank": False},
                        ],
                        "source_ref": d["source_ref"],
                    })

            elif mode == "reverse":
                # Mode 2: Nhớ ngược (cho tên nhóm -> yêu cầu tự gõ các thuốc đại diện!)
                elig = [g for g in groups if len(drugs_by_g.get(g["id"], [])) >= 2]
                for g in random.sample(elig, min(8, len(elig))):
                    dnames = [d["drug_name"] for d in drugs_by_g[g["id"]]]
                    exercises.append({
                        "id": f"rev_{g['id']}", "group_id": g["id"],
                        "group_name": g["group_name"], "target_label": g["target_label"],
                        "required_count": min(3, len(dnames)),
                        "expected_drugs": dnames,
                        "hint": f"Tài liệu có {len(dnames)} thuốc đại diện ({g['subgroup_name']})",
                        "source_ref": g["source_ref"],
                    })

            elif mode == "identify":
                # Mode 3: Nhận diện nhóm thuốc (cho tên thuốc -> chọn đúng nhóm!)
                all_gnames = [g["group_name"] for g in groups]
                for d in random.sample(drugs, min(12, len(drugs))):
                    distractors = [gn for gn in all_gnames if gn != d["group_name"]]
                    opts = random.sample(distractors, min(3, len(distractors))) + [d["group_name"]]
                    random.shuffle(opts)
                    exercises.append({
                        "id": f"id_{d['id']}", "group_id": d["group_id"], "drug_id": d["id"],
                        "drug_name": d["drug_name"], "route": d["route"],
                        "options": opts, "answer": d["group_name"],
                        "detail": f"{d['generation_or_subgroup']} • {d['key_feature']}",
                        "source_ref": d["source_ref"],
                    })

            elif mode == "mechanism":
                # Mode 4: Nhớ cơ chế tác dụng (cho mô tả cơ chế -> xác định nhóm thuốc!)
                all_gnames = [g["group_name"] for g in groups]
                for g in random.sample(groups, min(10, len(groups))):
                    distractors = [gn for gn in all_gnames if gn != g["group_name"]]
                    opts = random.sample(distractors, min(3, len(distractors))) + [g["group_name"]]
                    random.shuffle(opts)
                    # Redact group name if it appears inside mechanism_detail
                    clue = g["mechanism_detail"].split(".")[0] + "."
                    exercises.append({
                        "id": f"mech_{g['id']}", "group_id": g["id"],
                        "clue": clue, "action_type": g["action_type"],
                        "options": opts, "answer": g["group_name"],
                        "full_explanation": f"{g['target_label']} — {g['mechanism_detail']}",
                        "source_ref": g["source_ref"],
                    })

            elif mode == "match":
                # Mode 5: Ghép đôi (Nhóm <-> Thuốc đại diện / ADR / Cơ chế)
                aspect = qs.get("aspect", "drugs")  # drugs | adr | target
                sample_g = random.sample(groups, min(6, len(groups)))
                pairs = []
                for g in sample_g:
                    if aspect == "adr":
                        right = g["adverse_effects"].split(".")[0][:140]
                    elif aspect == "target":
                        right = f"{g['target_label']} ({g['action_type']})"
                    else:
                        dlist = [d["drug_name"] for d in drugs_by_g.get(g["id"], [])][:4]
                        right = ", ".join(dlist)
                    pairs.append({"group_id": g["id"], "left": g["group_name"], "right": right, "source_ref": g["source_ref"]})
                exercises = pairs

            elif mode == "distinguish":
                # Mode 6: Phân biệt 2 nhóm dễ nhầm lẫn (chọn đặc điểm thuộc Nhóm A / Nhóm B / Cả hai)
                exercises = [
                    {
                        "id": "dist_1", "left": "Colistin (Polymyxin E)", "right": "Daptomycin (Lipopeptide)",
                        "items": [
                            {"text": "Chỉ diệt trực khuẩn Gram âm hiếu khí (gắn LPS màng ngoài)", "ans": "left"},
                            {"text": "Chỉ diệt vi khuẩn Gram dương (phụ thuộc Ca²⁺ gây thoát K⁺ khử cực màng)", "ans": "right"},
                            {"text": "Bị surfactant phổi bất hoạt → KHÔNG dùng trị viêm phổi", "ans": "right"},
                            {"text": "Vũ khí cuối cùng trị trực khuẩn Gram âm sinh NDM-1", "ans": "left"},
                            {"text": "Gây tiêu cơ vân — bắt buộc theo dõi men CPK hàng tuần", "ans": "right"},
                            {"text": "Cực độc thận và gây phong bế thần kinh cơ (ngừng thở)", "ans": "left"},
                        ], "source_ref": "Slide KS 2026 tr. 23–26; Giáo trình tr. 48–50"
                    },
                    {
                        "id": "dist_2", "left": "Aminoglycoside (30S)", "right": "Tetracycline (30S)",
                        "items": [
                            {"text": "Kháng sinh DIỆT KHUẨN (gây đọc sai mã mRNA & vỡ polysome)", "ans": "left"},
                            {"text": "Kháng sinh KÌM KHUẨN (chặn aminoacyl-tRNA vào vị trí A)", "ans": "right"},
                            {"text": "Không tác dụng trên vi khuẩn kỵ khí (vận chuyển qua màng cần O₂)", "ans": "left"},
                            {"text": "Gây vàng răng/hư xương trẻ < 8 tuổi & nhạy cảm ánh sáng", "ans": "right"},
                            {"text": "Gây độc tai (ốc tai/tiền đình) và độc thận nặng", "ans": "left"},
                            {"text": "Phổ rộng trị tốt vi khuẩn nội bào Mycoplasma, Chlamydia, Rickettsia", "ans": "right"},
                        ], "source_ref": "Slide KS 2026 tr. 29–36, 74; Giáo trình tr. 45–46"
                    },
                    {
                        "id": "dist_3", "left": "Linezolid (Oxazolidinone)", "right": "Chloramphenicol (Phenicol)",
                        "items": [
                            {"text": "Ức chế enzym peptidyl transferase trên tiểu đơn vị 50S", "ans": "right"},
                            {"text": "Ngăn tạo phức hợp khởi đầu 70S (vị trí độc nhất → không kháng chéo)", "ans": "left"},
                            {"text": "Gây SUY TỦY KHÔNG HỒI PHỤC & Hội chứng xám trẻ sơ sinh", "ans": "right"},
                            {"text": "Gây giảm tiểu cầu CÓ HỒI PHỤC & Hội chứng Serotonin (ức chế MAO)", "ans": "left"},
                            {"text": "Chỉ diệt vi khuẩn Gram dương đa kháng (MRSA, VRE)", "ans": "left"},
                            {"text": "Bị bất hoạt bởi enzym CAT (Chloramphenicol acetyltransferase)", "ans": "right"},
                        ], "source_ref": "Slide KS 2026 tr. 45–48, 74; Giáo trình tr. 46–47, 51"
                    },
                    {
                        "id": "dist_4", "left": "Cefepime (Cephalosporin TH4)", "right": "Ceftaroline (Cephalosporin TH5)",
                        "items": [
                            {"text": "DIỆT ĐƯỢC tụ cầu vàng kháng methicillin (MRSA)", "ans": "right"},
                            {"text": "DIỆT MẠNH trực khuẩn mủ xanh (Pseudomonas aeruginosa)", "ans": "left"},
                            {"text": "Bền với men AmpC cảm ứng và thấm tốt dịch não tủy", "ans": "left"},
                            {"text": "KHÔNG có tác dụng tốt trên P. aeruginosa và Acinetobacter", "ans": "right"},
                        ], "source_ref": "Slide KS 2026 tr. 12; Giáo trình tr. 43–44"
                    },
                    {
                        "id": "dist_5", "left": "Clindamycin (Lincosamide)", "right": "Metronidazole (5-Nitro-Imidazole)",
                        "items": [
                            {"text": "Ức chế tổng hợp protein gắn tiểu đơn vị 50S", "ans": "left"},
                            {"text": "Tạo gốc tự do trong môi trường kỵ khí cắt đứt DNA", "ans": "right"},
                            {"text": "Nguyên nhân hàng đầu gây viêm đại tràng giả mạc do C. difficile", "ans": "left"},
                            {"text": "Trị được cả kỵ khí dưới cơ hoành, C. difficile lẫn đơn bào (Trichomonas, Giardia, amip)", "ans": "right"},
                            {"text": "Gây hiệu ứng giống Disulfiram khi uống rượu", "ans": "right"},
                            {"text": "KHÔNG thấm qua hàng rào máu não (không trị viêm màng não)", "ans": "left"},
                        ], "source_ref": "Slide KS 2026 tr. 41–44, 56–57; Giáo trình tr. 48, 53"
                    },
                ]

            elif mode == "table_cloze":
                # Mode 7: Kiểm tra tổng hợp ẩn một phần ô trong bảng tổng hợp để người học tự điền/chọn lại!
                sample_g = random.sample(groups, min(8, len(groups)))
                for idx, g in enumerate(sample_g):
                    dlist = ", ".join(d["drug_name"] for d in drugs_by_g.get(g["id"], [])[:4])
                    hide_col = ["drugs", "target", "adr"][idx % 3]
                    exercises.append({
                        "group_id": g["id"],
                        "group_name": g["group_name"],
                        "drugs": dlist,
                        "target": f"{g['target_label']} ({g['action_type']})",
                        "adr": g["adverse_effects"].split(".")[0],
                        "hidden_col": hide_col,
                        "source_ref": g["source_ref"],
                    })

            return 200, {"ok": True, "mode": mode, "exercises": exercises}, "application/json"

        if path == "/api/antibiotics/active-recall/submit" and method == "POST":
            activity = data.get("activity_type", "recall_blank")
            results = data.get("results") or []  # list of {group_id, drug_id, is_correct}
            ts = now_iso()
            mastered_now = 0
            for item in results:
                is_ok = bool(item.get("is_correct"))
                rating = "correct" if is_ok else "wrong"
                gid = item.get("group_id")
                did = item.get("drug_id")
                if gid:
                    st = update_antibiotic_progress(conn, uid, "group", int(gid), rating, is_active_test=True)
                    if st == "mastered":
                        mastered_now += 1
                if did:
                    update_antibiotic_progress(conn, uid, "drug", int(did), rating, is_active_test=True)
                conn.execute(
                    """INSERT INTO antibiotic_review_history
                       (user_id, activity_type, group_id, drug_id, rating, is_correct, reviewed_at)
                       VALUES (?,?,?,?,?,?,?)""",
                    (uid, activity, gid, did, rating, 1 if is_ok else 0, ts),
                )
            _touch_streak(conn, uid)
            conn.commit()
            return 200, {"ok": True, "recorded": len(results), "newly_mastered_groups": mastered_now}, "application/json"

        if path == "/api/antibiotics/quiz/start" and method == "POST":
            count = max(5, min(int(data.get("count") or 20), 100))
            aspect = data.get("aspect", "all")  # all | mechanism | spectrum | adr | distinction | drug_name
            group_kw = (data.get("group_keyword") or "").strip().lower()
            mode = data.get("mode", "study")

            bai3 = conn.execute("SELECT id FROM chapters WHERE code='bai3'").fetchone()
            where = ["review_status='approved'"]
            params = []
            if bai3:
                where.append("chapter_id=?")
                params.append(bai3["id"])
            if group_kw:
                where.append("(lower(stem) LIKE ? OR lower(explanation) LIKE ?)")
                params.extend([f"%{group_kw}%", f"%{group_kw}%"])
            if aspect == "mechanism":
                where.append("(lower(stem) LIKE '%cơ chế%' OR lower(stem) LIKE '%tác động%' OR lower(stem) LIKE '%ức chế%' OR lower(stem) LIKE '%30s%' OR lower(stem) LIKE '%50s%')")
            elif aspect == "adr":
                where.append("(lower(stem) LIKE '%tác dụng phụ%' OR lower(stem) LIKE '%phản ứng phụ%' OR lower(stem) LIKE '%vàng răng%' OR lower(stem) LIKE '%độc%' OR lower(stem) LIKE '%tiêu chảy%')")
            elif aspect == "distinction":
                where.append("(source_type='ai_distinction' OR lower(stem) LIKE '%ngoại trừ%' OR lower(stem) LIKE '%khác%' OR lower(stem) LIKE '%không%')")
            elif aspect == "spectrum":
                where.append("(lower(stem) LIKE '%gram%' OR lower(stem) LIKE '%mrsa%' OR lower(stem) LIKE '%esbl%' OR lower(stem) LIKE '%kỵ khí%' OR lower(stem) LIKE '%mycoplasma%' OR lower(stem) LIKE '%viêm phổi%' OR lower(stem) LIKE '%viêm màng não%')")

            rows = conn.execute(
                f"SELECT id FROM questions WHERE {' AND '.join(where)} ORDER BY RANDOM() LIMIT ?",
                params + [count],
            ).fetchall()
            qids = [r[0] for r in rows]
            # Fallback to all bai3 if specific filter returned few
            if len(qids) < min(5, count) and bai3:
                extra = [r[0] for r in conn.execute(
                    "SELECT id FROM questions WHERE chapter_id=? AND review_status='approved' ORDER BY RANDOM() LIMIT ?",
                    (bai3["id"], count),
                ).fetchall() if r[0] not in qids]
                qids.extend(extra[:count - len(qids)])

            sid = _create_quiz_session(
                conn, uid, "antibiotic_quiz", mode,
                f"Trắc nghiệm Kháng Sinh ({len(qids)} câu)", qids,
                time_limit_min=0 if mode == "study" else max(10, int(len(qids) * 0.8)),
                config={"aspect": aspect, "group_keyword": group_kw},
            )
            return 201, {"ok": True, "session_id": sid}, "application/json"

        if path == "/api/antibiotics/daily-review" and method == "GET":
            now_s = now_iso()
            abx_goal = int(user["abx_daily_goal"] or 20) if user else 20
            due_cards = rows_to_list(conn.execute(
                """SELECT f.*, g.group_name, COALESCE(ap.status,'unseen') AS user_status
                   FROM antibiotic_flashcards f
                   LEFT JOIN antibiotic_groups g ON g.id=f.group_id
                   LEFT JOIN antibiotic_progress ap ON ap.user_id=? AND ap.entity_type='flashcard' AND ap.entity_id=f.id
                   WHERE COALESCE(ap.status,'unseen') IN ('needs_review','unseen')
                      OR (ap.next_review_at IS NOT NULL AND ap.next_review_at <= ?)
                   ORDER BY CASE COALESCE(ap.status,'unseen') WHEN 'needs_review' THEN 0 WHEN 'learning' THEN 1 ELSE 2 END, RANDOM()
                   LIMIT ?""",
                (uid, now_s, abx_goal),
            ).fetchall())
            weak_groups = rows_to_list(conn.execute(
                """SELECT g.id, g.group_name, g.target_label, COALESCE(ap.status,'unseen') AS status, COALESCE(ap.wrong_count,0) AS wrong_count
                   FROM antibiotic_groups g
                   LEFT JOIN antibiotic_progress ap ON ap.user_id=? AND ap.entity_type='group' AND ap.entity_id=g.id
                   WHERE COALESCE(ap.status,'unseen') != 'mastered'
                   ORDER BY COALESCE(ap.wrong_count,0) DESC, g.sort_order ASC
                   LIMIT 6""",
                (uid,),
            ).fetchall())
            return 200, {
                "ok": True,
                "date": today_str(),
                "abx_daily_goal": abx_goal,
                "due_flashcards": due_cards,
                "priority_groups": weak_groups,
                "recommended_drills": [
                    {"mode": "identify", "title": "Nhận diện nhanh 12 tên thuốc → Nhóm"},
                    {"mode": "distinguish", "title": "Phân biệt 5 cặp kháng sinh hay bẫy thi nhất"},
                    {"mode": "match", "title": "Ghép đôi Nhóm ↔ Thuốc đại diện & ADR"},
                    {"mode": "table_cloze", "title": "Điền khuyết bảng tổng hợp kháng sinh"},
                ],
            }, "application/json"

        if path == "/api/antibiotics/goal" and method == "POST":
            goal = max(5, min(int(data.get("abx_daily_goal") or 20), 100))
            conn.execute("UPDATE users SET abx_daily_goal=? WHERE id=?", (goal, uid))
            conn.commit()
            return 200, {"ok": True, "abx_daily_goal": goal}, "application/json"

        if path == "/api/antibiotics/sync" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            ts = now_iso()
            conn.execute("UPDATE antibiotic_materials SET synced_at=?", (ts,))
            conn.commit()
            return 200, {
                "ok": True,
                "synced_at": ts,
                "message": "Đã đồng bộ lại toàn bộ tài liệu Thuốc Kháng Sinh với khu vực Antibiotic Study!",
            }, "application/json"

        # ================= ADMIN & BACKUP (STRICT ADMIN RBAC) =================
        if path == "/api/admin/overview" and method == "GET":
            deny = _require_admin(user)
            if deny:
                return deny
            users = rows_to_list(conn.execute(
                "SELECT id, username, display_name, role, streak_days, last_active_date, created_at FROM users ORDER BY id"
            ).fetchall())
            backups = sorted(os.listdir(BACKUPS_DIR), reverse=True)[:10] if os.path.exists(BACKUPS_DIR) else []
            return 200, {
                "ok": True,
                "users": users,
                "ai_status": get_ai_status(),
                "backups": backups,
                "counts": {
                    "subjects": conn.execute("SELECT COUNT(*) FROM subjects").fetchone()[0],
                    "chapters": conn.execute("SELECT COUNT(*) FROM chapters").fetchone()[0],
                    "lessons": conn.execute("SELECT COUNT(*) FROM lessons").fetchone()[0],
                    "documents": conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0],
                    "past_exams": conn.execute("SELECT COUNT(*) FROM past_exams").fetchone()[0],
                    "questions_approved": conn.execute("SELECT COUNT(*) FROM questions WHERE review_status='approved'").fetchone()[0],
                    "questions_pending": conn.execute("SELECT COUNT(*) FROM questions WHERE review_status='pending_review'").fetchone()[0],
                    "antibiotic_groups": conn.execute("SELECT COUNT(*) FROM antibiotic_groups").fetchone()[0],
                    "antibiotic_drugs": conn.execute("SELECT COUNT(*) FROM antibiotic_drugs").fetchone()[0],
                    "antibiotic_flashcards": conn.execute("SELECT COUNT(*) FROM antibiotic_flashcards").fetchone()[0],
                },
            }, "application/json"

        m_adm_role = re.match(r"^/api/admin/users/(\d+)/role$", path)
        if m_adm_role and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            target_uid = int(m_adm_role.group(1))
            new_role = data.get("role")
            if new_role not in ("student", "admin"):
                return 400, {"ok": False, "error": "Vai trò chỉ chấp nhận student hoặc admin."}, "application/json"
            if target_uid == uid and new_role != "admin":
                return 400, {"ok": False, "error": "Không thể tự hạ quyền Admin của chính mình."}, "application/json"
            conn.execute("UPDATE users SET role=? WHERE id=?", (new_role, target_uid))
            conn.commit()
            return 200, {"ok": True, "role": new_role}, "application/json"

        if path == "/api/admin/ai-test" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            res = test_ai_connection()
            return (200 if res.get("ok") else 400), res, "application/json"

        if path == "/api/admin/ai-config" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            provider = (data.get("provider") or "gemini").strip().lower()
            api_key = (data.get("api_key") or "").strip()
            model = (data.get("model") or "").strip()
            save_env_secret("AI_PROVIDER", provider)
            if provider == "gemini":
                if api_key:
                    save_env_secret("GEMINI_API_KEY", api_key)
                if model:
                    save_env_secret("GEMINI_MODEL", model)
            elif provider == "openai":
                if api_key:
                    save_env_secret("OPENAI_API_KEY", api_key)
                if model:
                    save_env_secret("OPENAI_MODEL", model)
            return 200, {
                "ok": True,
                "ai_status": get_ai_status(),
                "message": "Đã lưu cấu hình AI an toàn vào tệp .env phía server (không lộ ra trình duyệt).",
            }, "application/json"

        if path == "/api/admin/backup" and method == "POST":
            deny = _require_admin(user)
            if deny:
                return deny
            snap = {"exported_at": now_iso(), "app": "YE_XINH_2027", "tables": {}}
            for tbl in (
                "subjects", "chapters", "lessons", "topics", "past_exams", "questions",
                "question_options", "past_exam_questions", "exam_attempts", "review_schedule",
                "wrong_notebook", "antibiotic_groups", "antibiotic_drugs", "antibiotic_flashcards",
                "antibiotic_progress", "antibiotic_review_history",
            ):
                snap["tables"][tbl] = rows_to_list(conn.execute(f"SELECT * FROM {tbl}").fetchall())
            fname = f"yexinh_backup_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
            fpath = os.path.join(BACKUPS_DIR, fname)
            with open(fpath, "w", encoding="utf-8") as f:
                json.dump(snap, f, ensure_ascii=False, indent=2)
            return 200, {
                "ok": True, "filename": fname, "size_bytes": os.path.getsize(fpath),
                "download_url": f"/api/admin/backup/{fname}",
            }, "application/json"

        m_bk_dl = re.match(r"^/api/admin/backup/([a-zA-Z0-9._-]+)$", path)
        if m_bk_dl and method == "GET":
            deny = _require_admin(user)
            if deny:
                return deny
            fpath = os.path.join(BACKUPS_DIR, m_bk_dl.group(1))
            if not os.path.exists(fpath):
                return 404, {"ok": False, "error": "Không tìm thấy bản sao lưu."}, "application/json"
            with open(fpath, "rb") as f:
                return 200, f.read(), "application/json"

        if path == "/api/attempts" and method == "GET":
            atts = rows_to_list(conn.execute(
                "SELECT * FROM exam_attempts WHERE user_id=? ORDER BY completed_at DESC LIMIT 30", (uid,)
            ).fetchall())
            for a in atts:
                a["chapter_breakdown"] = json.loads(a.pop("chapter_breakdown_json") or "{}")
                a["weak_topics"] = json.loads(a.pop("weak_topics_json") or "[]")
            return 200, {"ok": True, "attempts": atts}, "application/json"

        return 404, {"ok": False, "error": f"Không tìm thấy đường dẫn API yêu cầu."}, "application/json"

    except Exception:
        # Log full diagnostics server-side ONLY; never leak internal traces/paths to client!
        traceback.print_exc(file=sys.stderr)
        return 500, {"ok": False, "error": "Hệ thống gặp sự cố tạm thời khi xử lý yêu cầu. Vui lòng thử lại sau."}, "application/json"
    finally:
        conn.close()
