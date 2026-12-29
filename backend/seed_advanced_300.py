"""Idempotent loader for the curated 300-question Advanced (Vận dụng & Vận dụng cao) YDS Microbiology pack."""
import json
import os
from .config import DATA_DIR
from .db import normalize_stem_hash, now_iso

ADVANCED_300_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "advanced_300_questions.json")


def seed_advanced_300(conn, verbose: bool = True) -> dict:
    """Safely insert any missing questions from data/advanced_300_questions.json without touching user data."""
    if not os.path.exists(ADVANCED_300_PATH):
        return {"inserted": 0, "skipped": 0, "available": False}

    try:
        with open(ADVANCED_300_PATH, "r", encoding="utf-8") as f:
            items = json.load(f)
    except Exception as exc:
        if verbose:
            print(f"[seed_advanced_300] Failed to read {ADVANCED_300_PATH}: {exc}")
        return {"inserted": 0, "skipped": 0, "available": False}

    if not isinstance(items, list) or not items:
        return {"inserted": 0, "skipped": 0, "available": False}

    subj_row = conn.execute("SELECT id FROM subjects WHERE code='VISINH_Y1'").fetchone()
    if not subj_row:
        subj_row = conn.execute("SELECT id FROM subjects ORDER BY id LIMIT 1").fetchone()
    if not subj_row:
        return {"inserted": 0, "skipped": 0, "available": True}
    subject_id = subj_row["id"]

    existing_hashes = {r[0] for r in conn.execute("SELECT stem_hash FROM questions").fetchall()}
    valid_chapters = {r[0] for r in conn.execute("SELECT id FROM chapters").fetchall()}
    valid_lessons = {r[0] for r in conn.execute("SELECT id FROM lessons").fetchall()}
    valid_topics = {r[0] for r in conn.execute("SELECT id FROM topics").fetchall()}

    ts = now_iso()
    inserted = 0
    skipped = 0

    for item in items:
        stem = (item.get("stem") or "").strip()
        if not stem:
            skipped += 1
            continue
        sh = normalize_stem_hash(stem)
        if sh in existing_hashes:
            skipped += 1
            continue

        cid = item.get("chapter_id")
        lid = item.get("lesson_id")
        tid = item.get("topic_id")
        if cid not in valid_chapters:
            cid = None
        if lid not in valid_lessons:
            lid = None
        if tid not in valid_topics:
            tid = None

        diff = item.get("difficulty") or "van_dung"
        if diff not in ("nhan_biet", "thong_hieu", "van_dung", "van_dung_cao"):
            diff = "van_dung"

        src_type = item.get("source_type") or "ai_application"
        opts = item.get("options") or {}
        correct = (item.get("correct_option_key") or "A").strip().upper()
        opt_expl = item.get("option_explanations") or {}

        cur = conn.execute(
            """INSERT INTO questions
               (subject_id, chapter_id, lesson_id, topic_id, stem, correct_option_key,
                explanation, option_explanations_json, key_takeaway, difficulty,
                source_type, source_year, source_reference, review_status, stem_hash, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                subject_id,
                cid,
                lid,
                tid,
                stem,
                correct,
                (item.get("explanation") or "").strip(),
                json.dumps(opt_expl, ensure_ascii=False),
                (item.get("key_takeaway") or "").strip(),
                diff,
                src_type,
                2027,
                (item.get("source_reference") or "Bộ 300 câu Vận dụng & Vận dụng cao YDS 2027").strip(),
                "approved",
                sh,
                ts,
                ts,
            ),
        )
        qid = cur.lastrowid
        for idx, k in enumerate(("A", "B", "C", "D")):
            txt = (opts.get(k) or "").strip()
            if txt:
                conn.execute(
                    "INSERT INTO question_options (question_id, opt_key, opt_text, opt_order) VALUES (?,?,?,?)",
                    (qid, k, txt, idx),
                )
        existing_hashes.add(sh)
        inserted += 1

    if inserted > 0:
        conn.commit()
        if verbose:
            print(f"=== Synced +{inserted} new Advanced 300 questions into database (skipped {skipped} existing) ===")

    return {"inserted": inserted, "skipped": skipped, "available": True}
