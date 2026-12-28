"""SM-2 Spaced Repetition + Strict Antibiotic Mastery Progression for YÊ XINH."""
from datetime import datetime, timedelta
from .db import now_iso


def compute_sm2(easiness: float, interval_days: int, repetitions: int, quality: int):
    """
    Standard SM-2 Spaced Repetition algorithm.
    quality: 0..5 (0-2 = forgot/wrong, 3 = hard/review, 4 = good, 5 = easy/mastered)
    Returns (new_easiness, new_interval_days, new_repetitions, next_review_iso)
    """
    ef = easiness if easiness else 2.5
    rep = repetitions if repetitions else 0
    iv = interval_days if interval_days else 1

    if quality < 3:
        rep = 0
        iv = 1
    else:
        if rep == 0:
            iv = 1
        elif rep == 1:
            iv = 3
        else:
            iv = max(1, int(round(iv * ef)))
        rep += 1

    ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    ef = max(1.3, round(ef, 2))
    next_dt = (datetime.now() + timedelta(days=iv)).strftime("%Y-%m-%d %H:%M:%S")
    return ef, iv, rep, next_dt


def update_question_schedule(conn, user_id: int, question_id: int, is_correct: bool):
    """Update SM-2 schedule and Wrong Answer Notebook for a quiz question."""
    ts = now_iso()
    row = conn.execute(
        "SELECT * FROM review_schedule WHERE user_id=? AND question_id=?",
        (user_id, question_id),
    ).fetchone()

    quality = 4 if is_correct else 1
    if row:
        ef, iv, rep, next_at = compute_sm2(row["easiness"], row["interval_days"], row["repetitions"], quality)
        c_cnt = row["correct_count"] + (1 if is_correct else 0)
        w_cnt = row["wrong_count"] + (0 if is_correct else 1)
        mastered = 1 if (rep >= 3 and c_cnt >= 3 and is_correct) else 0
        conn.execute(
            """UPDATE review_schedule
               SET easiness=?, interval_days=?, repetitions=?, correct_count=?, wrong_count=?,
                   last_result=?, last_reviewed_at=?, next_review_at=?, mastered=?
               WHERE id=?""",
            (ef, iv, rep, c_cnt, w_cnt, 1 if is_correct else 0, ts, next_at, mastered, row["id"]),
        )
    else:
        ef, iv, rep, next_at = compute_sm2(2.5, 1, 0, quality)
        conn.execute(
            """INSERT INTO review_schedule
               (user_id, question_id, easiness, interval_days, repetitions, correct_count, wrong_count,
                last_result, last_reviewed_at, next_review_at, mastered)
               VALUES (?,?,?,?,?,?,?,?,?,?,0)""",
            (user_id, question_id, ef, iv, rep, 1 if is_correct else 0, 0 if is_correct else 1,
             1 if is_correct else 0, ts, next_at),
        )

    # Sync Wrong Answer Notebook automatically
    if not is_correct:
        wn = conn.execute(
            "SELECT * FROM wrong_notebook WHERE user_id=? AND question_id=?",
            (user_id, question_id),
        ).fetchone()
        if wn:
            conn.execute(
                "UPDATE wrong_notebook SET wrong_count=wrong_count+1, last_wrong_at=?, is_mastered=0 WHERE id=?",
                (ts, wn["id"]),
            )
        else:
            conn.execute(
                "INSERT INTO wrong_notebook (user_id, question_id, wrong_count, first_wrong_at, last_wrong_at, is_mastered) VALUES (?,?,1,?,?,0)",
                (user_id, question_id, ts, ts),
            )


def update_antibiotic_progress(conn, user_id: int, entity_type: str, entity_id: int, rating: str, is_active_test: bool = False):
    """
    Update SM-2 progress for an Antibiotic group, drug, or flashcard.
    STRICT MASTERY RULE (Section IX.8):
    - Merely viewing/opening a flashcard or rating 'remembered' once NEVER grants 'mastered'!
    - 'mastered' requires:
      * For flashcards: correct_streak >= 3 (multiple spaced reviews) OR (is_active_test and recall_passes >= 2)
      * For groups/drugs: recall_passes >= 2 (verified Active Recall / Quiz passes) AND correct_streak >= 2!
    rating: 'remembered' | 'review' | 'forgot' | 'correct' | 'wrong'
    """
    ts = now_iso()
    row = conn.execute(
        "SELECT * FROM antibiotic_progress WHERE user_id=? AND entity_type=? AND entity_id=?",
        (user_id, entity_type, entity_id),
    ).fetchone()

    q_map = {"remembered": 4, "correct": 5, "review": 3, "forgot": 1, "wrong": 1}
    quality = q_map.get(rating, 3)
    is_good = quality >= 4

    if row:
        ef, iv, rep, next_at = compute_sm2(row["easiness"], row["interval_days"], row["repetitions"], quality)
        streak = (row["correct_streak"] + 1) if is_good else 0
        passes = (row["recall_passes"] + 1) if (is_active_test and is_good) else row["recall_passes"]
        wrongs = row["wrong_count"] + (0 if quality >= 3 else 1)
    else:
        ef, iv, rep, next_at = compute_sm2(2.5, 1, 0, quality)
        streak = 1 if is_good else 0
        passes = 1 if (is_active_test and is_good) else 0
        wrongs = 0 if quality >= 3 else 1

    # Determine strict mastery status
    if quality < 3:
        status = "needs_review"
    elif rating == "review":
        status = "needs_review"
    else:
        if entity_type == "flashcard":
            status = "mastered" if (streak >= 3 or (passes >= 2 and streak >= 2)) else "learning"
        else:
            status = "mastered" if (passes >= 2 and streak >= 2) else "learning"

    if row:
        conn.execute(
            """UPDATE antibiotic_progress
               SET status=?, easiness=?, interval_days=?, repetitions=?, correct_streak=?,
                   recall_passes=?, wrong_count=?, last_reviewed_at=?, next_review_at=?
               WHERE id=?""",
            (status, ef, iv, rep, streak, passes, wrongs, ts, next_at, row["id"]),
        )
    else:
        conn.execute(
            """INSERT INTO antibiotic_progress
               (user_id, entity_type, entity_id, status, easiness, interval_days, repetitions,
                correct_streak, recall_passes, wrong_count, last_reviewed_at, next_review_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (user_id, entity_type, entity_id, status, ef, iv, rep, streak, passes, wrongs, ts, next_at),
        )
    return status
