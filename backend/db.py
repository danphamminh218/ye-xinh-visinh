"""Complete 22-table SQLite relational database schema and helpers for YÊ XINH."""
import hashlib
import os
import secrets
import sqlite3
from datetime import datetime
from .config import DB_PATH


def get_conn():
    conn = sqlite3.connect(DB_PATH, timeout=30.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def today_str() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def hash_password(password: str, salt: str = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    if "$" not in stored:
        return False
    salt, expected = stored.split("$", 1)
    actual = hash_password(password, salt).split("$", 1)[1]
    return secrets.compare_digest(actual, expected)


def normalize_stem_hash(text: str) -> str:
    import re
    cleaned = re.sub(r"\s+", " ", (text or "").strip().lower())
    cleaned = re.sub(r"[^\w\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]", "", cleaned)
    return hashlib.sha256(cleaned.encode("utf-8")).hexdigest()[:24]


SCHEMA_SQL = """
-- 1. Users & Sessions
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student', -- student | admin
    avatar_goat TEXT DEFAULT 'welcome',
    streak_days INTEGER DEFAULT 1,
    last_active_date TEXT,
    daily_goal INTEGER DEFAULT 50,
    abx_daily_goal INTEGER DEFAULT 20,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_tokens (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
);

-- 2-5. Curriculum Hierarchy: Subject -> Chapter -> Lesson -> Topic
CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    icon TEXT DEFAULT 'bacillus',
    sort_order INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chapters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    icon TEXT DEFAULT 'coccus',
    sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chapter_id INTEGER NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    icon TEXT DEFAULT 'cell',
    sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS topics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    sort_order INTEGER DEFAULT 0
);

-- 6. Documents Management
CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    file_ext TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER DEFAULT 0,
    doc_type TEXT NOT NULL DEFAULT 'slide', -- past_exam | slide | textbook | antibiotic | topic_note | answer_key | image
    subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    chapter_id INTEGER REFERENCES chapters(id) ON DELETE SET NULL,
    lesson_id INTEGER REFERENCES lessons(id) ON DELETE SET NULL,
    topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
    exam_year INTEGER,
    page_count INTEGER DEFAULT 0,
    parse_status TEXT NOT NULL DEFAULT 'pending', -- success | partial | ocr_needed | error | pending
    parse_message TEXT DEFAULT '',
    extracted_text TEXT DEFAULT '',
    has_tables INTEGER DEFAULT 0,
    has_images INTEGER DEFAULT 0,
    uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL
);

-- 7-8. Past Exams (Original / Recreated / AI Generated strictly separated!)
CREATE TABLE IF NOT EXISTS past_exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    year INTEGER NOT NULL,
    exam_code TEXT DEFAULT '',
    exam_kind TEXT NOT NULL DEFAULT 'original_past_exam', -- original_past_exam | recreated_exam | ai_generated_exam
    time_limit_min INTEGER DEFAULT 30,
    total_questions INTEGER DEFAULT 0,
    document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
    source_note TEXT DEFAULT '',
    is_incomplete_raw INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
);

-- 9-10. Questions & Question Options
CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    chapter_id INTEGER REFERENCES chapters(id) ON DELETE SET NULL,
    lesson_id INTEGER REFERENCES lessons(id) ON DELETE SET NULL,
    topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
    stem TEXT NOT NULL,
    correct_option_key TEXT NOT NULL DEFAULT '', -- A | B | C | D | E | '' (if raw exam has no key yet)
    explanation TEXT DEFAULT '',
    option_explanations_json TEXT DEFAULT '{}',
    key_takeaway TEXT DEFAULT '',
    difficulty TEXT NOT NULL DEFAULT 'thong_hieu', -- nhan_biet | thong_hieu | van_dung | van_dung_cao
    source_type TEXT NOT NULL DEFAULT 'original', -- original | textbook | ai_similar | ai_variation | ai_expansion | ai_application | ai_distinction
    source_year INTEGER,
    source_reference TEXT DEFAULT '',
    origin_question_id INTEGER REFERENCES questions(id) ON DELETE SET NULL,
    document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
    image_url TEXT DEFAULT '',
    review_status TEXT NOT NULL DEFAULT 'approved', -- approved | pending_review | rejected
    stem_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS question_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    opt_key TEXT NOT NULL,
    opt_text TEXT NOT NULL,
    opt_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS past_exam_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    past_exam_id INTEGER NOT NULL REFERENCES past_exams(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    question_order INTEGER NOT NULL
);

-- 11-14. Quiz Sessions (Auto-save & Refresh Recovery!), Exam Attempts, User Answers, Daily Quizzes
CREATE TABLE IF NOT EXISTS quiz_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_type TEXT NOT NULL, -- original_exam | past_practice | lesson_practice | daily_quiz | mock_exam | wrong_review | antibiotic_quiz | ai_exam
    mode TEXT NOT NULL DEFAULT 'exam', -- study | exam
    title TEXT NOT NULL,
    past_exam_id INTEGER REFERENCES past_exams(id) ON DELETE SET NULL,
    config_json TEXT DEFAULT '{}',
    question_ids_json TEXT NOT NULL,
    answers_json TEXT DEFAULT '{}',
    flagged_json TEXT DEFAULT '[]',
    current_index INTEGER DEFAULT 0,
    time_limit_sec INTEGER DEFAULT 0,
    remaining_sec INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'in_progress', -- in_progress | submitted
    started_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    submitted_at TEXT
);

CREATE TABLE IF NOT EXISTS exam_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id INTEGER REFERENCES quiz_sessions(id) ON DELETE SET NULL,
    past_exam_id INTEGER REFERENCES past_exams(id) ON DELETE SET NULL,
    session_type TEXT NOT NULL,
    title TEXT NOT NULL,
    total_questions INTEGER NOT NULL,
    correct_count INTEGER NOT NULL,
    wrong_count INTEGER NOT NULL,
    blank_count INTEGER NOT NULL,
    score_percent REAL NOT NULL,
    score_10 REAL NOT NULL,
    duration_sec INTEGER DEFAULT 0,
    chapter_breakdown_json TEXT DEFAULT '{}',
    weak_topics_json TEXT DEFAULT '[]',
    completed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    attempt_id INTEGER REFERENCES exam_attempts(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    selected_key TEXT DEFAULT '',
    is_correct INTEGER NOT NULL DEFAULT 0,
    answered_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quiz_date TEXT NOT NULL,
    scope_label TEXT DEFAULT 'Toàn bộ Vi sinh đại cương',
    question_ids_json TEXT NOT NULL,
    session_id INTEGER REFERENCES quiz_sessions(id) ON DELETE SET NULL,
    attempt_id INTEGER REFERENCES exam_attempts(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, quiz_date)
);

-- 15-16. Spaced Repetition & Wrong Answer Notebook
CREATE TABLE IF NOT EXISTS review_schedule (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    easiness REAL DEFAULT 2.5,
    interval_days INTEGER DEFAULT 1,
    repetitions INTEGER DEFAULT 0,
    correct_count INTEGER DEFAULT 0,
    wrong_count INTEGER DEFAULT 0,
    last_result INTEGER DEFAULT 0,
    last_reviewed_at TEXT,
    next_review_at TEXT,
    mastered INTEGER DEFAULT 0,
    UNIQUE(user_id, question_id)
);

CREATE TABLE IF NOT EXISTS wrong_notebook (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    wrong_count INTEGER DEFAULT 1,
    first_wrong_at TEXT NOT NULL,
    last_wrong_at TEXT NOT NULL,
    note TEXT DEFAULT '',
    is_mastered INTEGER DEFAULT 0,
    UNIQUE(user_id, question_id)
);

-- 17-21. Dedicated Antibiotic Study Module (100% Grounded in Provided Files!)
CREATE TABLE IF NOT EXISTS antibiotic_materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    filename TEXT NOT NULL,
    document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
    description TEXT DEFAULT '',
    synced_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS antibiotic_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    target_mechanism TEXT NOT NULL, -- vach | mang | protein_30s | protein_50s | acid_nucleic | bien_duong | khac
    target_label TEXT NOT NULL,
    group_name TEXT NOT NULL,
    subgroup_name TEXT DEFAULT '',
    action_type TEXT DEFAULT 'Diệt khuẩn', -- Diệt khuẩn | Kìm khuẩn | Tùy nồng độ
    mechanism_detail TEXT NOT NULL,
    spectrum TEXT NOT NULL,
    special_features TEXT DEFAULT '',
    adverse_effects TEXT NOT NULL,
    distinction_points TEXT DEFAULT '',
    clinical_pearls TEXT DEFAULT '',
    slide_vs_book_note TEXT DEFAULT '',
    source_ref TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS antibiotic_drugs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL REFERENCES antibiotic_groups(id) ON DELETE CASCADE,
    drug_name TEXT NOT NULL,
    generation_or_subgroup TEXT DEFAULT '',
    route TEXT DEFAULT '',
    is_highlighted_slide INTEGER DEFAULT 0,
    spectrum_note TEXT DEFAULT '',
    key_feature TEXT DEFAULT '',
    adr_note TEXT DEFAULT '',
    source_ref TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS antibiotic_flashcards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER REFERENCES antibiotic_groups(id) ON DELETE CASCADE,
    drug_id INTEGER REFERENCES antibiotic_drugs(id) ON DELETE CASCADE,
    card_type TEXT NOT NULL, -- group_to_drugs | drug_to_group | group_to_mech | mech_to_group | group_to_spectrum | adr_to_group | feature_to_group | distinction_pair
    card_type_label TEXT NOT NULL,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    hint TEXT DEFAULT '',
    source_ref TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS antibiotic_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL, -- group | drug | flashcard
    entity_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'unseen', -- unseen | learning | needs_review | mastered
    easiness REAL DEFAULT 2.5,
    interval_days INTEGER DEFAULT 1,
    repetitions INTEGER DEFAULT 0,
    correct_streak INTEGER DEFAULT 0,
    recall_passes INTEGER DEFAULT 0, -- Active Recall / Quiz verified passes required for 'mastered'!
    wrong_count INTEGER DEFAULT 0,
    last_reviewed_at TEXT,
    next_review_at TEXT,
    UNIQUE(user_id, entity_type, entity_id)
);

CREATE TABLE IF NOT EXISTS antibiotic_review_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL, -- flashcard | recall_blank | recall_reverse | recall_identify | recall_mech | recall_match | recall_distinguish | recall_table | abx_quiz
    group_id INTEGER REFERENCES antibiotic_groups(id) ON DELETE SET NULL,
    flashcard_id INTEGER REFERENCES antibiotic_flashcards(id) ON DELETE SET NULL,
    drug_id INTEGER REFERENCES antibiotic_drugs(id) ON DELETE SET NULL,
    rating TEXT DEFAULT '', -- remembered | review | forgot | correct | wrong
    is_correct INTEGER DEFAULT 0,
    reviewed_at TEXT NOT NULL
);

-- 22. App Settings
CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_questions_chapter ON questions(chapter_id);
CREATE INDEX IF NOT EXISTS idx_questions_source ON questions(source_type, review_status);
CREATE INDEX IF NOT EXISTS idx_questions_hash ON questions(stem_hash);
CREATE INDEX IF NOT EXISTS idx_review_next ON review_schedule(user_id, next_review_at);
CREATE INDEX IF NOT EXISTS idx_abx_prog ON antibiotic_progress(user_id, entity_type, status);
"""


def init_db():
    conn = get_conn()
    conn.executescript(SCHEMA_SQL)
    conn.commit()
    conn.close()
