/**
 * YÊ XINH Unified Quiz & Exam Engine v2 (Production Polish)
 * - Pre-Quiz Start Overview screen (for Past Exams & resumption)
 * - Full Keyboard Shortcuts (ArrowLeft, ArrowRight, A-E, F, Enter) + Toggle + Input/Modal Safety
 * - Mobile Touch Swipe Navigation (horizontal swipe left/right, conflict-free with vertical scroll)
 * - 5-State Question Navigator (Unanswered / Answered / Current / Flagged / Answered+Flagged) + Live Counters
 * - Live Save Status Indicator (Đang lưu / Đã lưu / Chưa đồng bộ / Lỗi lưu) + Offline localStorage Queue & Auto-Resync
 * - Image Zoom Lightbox for Exam Diagrams
 * - Upgraded Submit Confirmation Modal showing BOTH Unanswered Count AND Flagged Count
 */
window.QuizEngine = (() => {
  const KBD_PREF_KEY = "yexinh_kbd_enabled";

  let state = {
    session: null,
    questions: [],
    answers: {},
    flagged: new Set(),
    currentIndex: 0,
    remainingSec: 0,
    timerId: null,
    saveTimerId: null,
    attempt: null,
    submitting: false,
    saveStatus: "saved", // saving | saved | unsynced | error
    kbdEnabled: true,
    keydownBound: null,
    onlineBound: null,
    touchStartX: 0,
    touchStartY: 0,
    touchActive: false,
  };

  try {
    const savedPref = localStorage.getItem(KBD_PREF_KEY);
    if (savedPref !== null) state.kbdEnabled = savedPref !== "0";
  } catch (_) {}

  function draftKey(sid) {
    return `yexinh_sess_draft_${sid}`;
  }

  function writeLocalDraft() {
    if (!state.session || state.session.status !== "in_progress") return;
    try {
      localStorage.setItem(draftKey(state.session.id), JSON.stringify({
        answers: state.answers,
        flagged: Array.from(state.flagged),
        current_index: state.currentIndex,
        remaining_sec: state.remainingSec,
        saved_at: Date.now(),
      }));
    } catch (_) {}
  }

  function readLocalDraft(sid) {
    try {
      const raw = localStorage.getItem(draftKey(sid));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function clearLocalDraft(sid) {
    try { localStorage.removeItem(draftKey(sid)); } catch (_) {}
  }

  function setSaveStatus(status) {
    state.saveStatus = status;
    const el = document.getElementById("quiz-save-pill");
    if (!el) return;
    const map = {
      saving: ["saving", "⏳ Đang lưu..."],
      saved: ["saved", "✓ Đã lưu"],
      unsynced: ["unsynced", "⚠ Chưa đồng bộ (đã lưu tạm)"],
      error: ["error", "❌ Lỗi lưu dữ liệu"],
    };
    const [cls, txt] = map[status] || map.saved;
    el.className = `save-pill ${cls}`;
    el.textContent = txt;
  }

  function cleanup() {
    if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
    if (state.saveTimerId) { clearInterval(state.saveTimerId); state.saveTimerId = null; }
    if (state.keydownBound) {
      window.removeEventListener("keydown", state.keydownBound);
      state.keydownBound = null;
    }
    if (state.onlineBound) {
      window.removeEventListener("online", state.onlineBound);
      state.onlineBound = null;
    }
  }

  /* ================= PRE-QUIZ START OVERVIEW SCREEN ================= */
  async function openPastExamPreview(peId) {
    cleanup();
    const root = document.getElementById("page-root");
    root.innerHTML = API.renderSkeleton();
    const res = await API.get(`/api/past-exams/${peId}/preview`);
    if (!res.ok) {
      root.innerHTML = API.renderError(res.data.error || "Không tải được thông tin đề thi.", `QuizEngine.openPastExamPreview(${peId})`);
      return;
    }

    const { exam: ex, chapter_distribution: chaps, attempts, active_session: active } = res.data;
    document.getElementById("topbar-breadcrumb").textContent = `Chuẩn bị thi • ${ex.title}`;

    const kindBadge = ex.exam_kind === "original_past_exam"
      ? `<span class="badge badge-red">📜 Original Past Exam (Đề thi gốc nguyên văn)</span>`
      : ex.exam_kind === "recreated_exam"
        ? `<span class="badge badge-gold">🔄 Recreated Exam (Bản tái tạo từ đề gốc)</span>`
        : `<span class="badge badge-lav">✨ AI Generated Exam</span>`;

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="flex-wrap mb-1" style="gap:6px">
            <button class="btn btn-ghost btn-sm" onclick="App.go('past-exams')">← Quay lại danh sách đề</button>
            <span class="badge badge-mint">Năm ${ex.year}</span>
            ${ex.exam_code ? `<span class="badge badge-gray">Mã đề: ${API.esc(ex.exam_code)}</span>` : ""}
            ${kindBadge}
          </div>
          <h1 class="hero-title">${API.esc(ex.title)}</h1>
          <p class="hero-desc">${API.esc(ex.source_note || "Đề thi thật được tái tạo nguyên thứ tự câu và phương án A/B/C/D.")}</p>
          <div class="hero-actions">
            ${active
              ? `<button class="btn btn-gold btn-lg" onclick="QuizEngine.openSession(${active.id})">⚡ Tiếp tục bài đang làm (${active.answered}/${ex.total_questions} câu)</button>
                 <button class="btn btn-primary btn-lg" onclick="PagesCore.startPastExam(${ex.id}, true)">🔁 Bắt đầu lượt thi mới</button>`
              : `<button class="btn btn-primary btn-lg" onclick="PagesCore.startPastExam(${ex.id}, true)">🚀 Bắt đầu làm đề ngay</button>`}
          </div>
        </div>
        <div class="hero-art">${Mascots.goat("exam", 118)}</div>
      </div>

      <div class="grid grid-4 mb-2">
        <div class="stat-card"><div class="stat-icon red">📝</div><div><div class="stat-val">${ex.total_questions}</div><div class="stat-label">Tổng số câu hỏi</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">⏳</div><div><div class="stat-val">${ex.time_limit_min} phút</div><div class="stat-label">Thời gian đếm ngược</div></div></div>
        <div class="stat-card"><div class="stat-icon mint">🔁</div><div><div class="stat-val">${attempts.length} lần</div><div class="stat-label">Lượt thi của bạn</div></div></div>
        <div class="stat-card"><div class="stat-icon lav">🏆</div><div><div class="stat-val">${attempts.length ? Math.max(...attempts.map(a => a.score_10)) + "/10" : "Chưa có"}</div><div class="stat-label">Điểm cao nhất</div></div></div>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <h3 style="margin:0 0 10px">📋 Quy chuẩn Original Exam Mode & Phím tắt</h3>
          <ul style="margin:0;padding-left:18px;color:var(--text-2);font-size:13.8px;line-height:1.75">
            <li>Giữ nguyên <strong>100% thứ tự câu hỏi</strong> và <strong>phương án A, B, C, D</strong> ban đầu — không trộn câu.</li>
            <li>Ẩn đáp án trong suốt quá trình thi; tự động chấm điểm và hiển thị giải thích chi tiết sau khi nộp.</li>
            <li>Tự động lưu mỗi khi chọn đáp án (an toàn ngay cả khi tải lại trang hoặc rớt mạng tạm thời).</li>
            <li>Hỗ trợ bàn phím: <span class="kbd-key">←</span> <span class="kbd-key">→</span> chuyển câu, <span class="kbd-key">A</span>–<span class="kbd-key">D</span> chọn nhanh, <span class="kbd-key">F</span> đánh dấu xem lại; điện thoại hỗ trợ <strong>vuốt trái/phải</strong>.</li>
          </ul>
          ${chaps.length ? `
            <h4 style="margin:14px 0 8px">Phân bố phạm vi kiến thức trong đề</h4>
            <div class="flex-wrap" style="gap:6px">
              ${chaps.map((c) => `<span class="badge badge-sky">${API.esc(c.chapter_name)}: ${c.cnt} câu</span>`).join("")}
            </div>` : ""}
        </div>

        <div class="card">
          <h3 style="margin:0 0 10px">📈 Lịch sử làm đề này của bạn</h3>
          ${attempts.length ? `
            <div class="table-wrap">
              <table class="yx-table">
                <thead><tr><th>Lần</th><th>Điểm</th><th>Đúng</th><th>Thời gian</th><th>Ngày</th></tr></thead>
                <tbody>
                  ${attempts.map((a, idx) => `
                    <tr style="cursor:pointer" onclick="QuizEngine.openSession(${a.session_id})">
                      <td>#${attempts.length - idx}</td>
                      <td><span class="badge ${a.score_percent >= 70 ? "badge-sage" : "badge-red"}">${a.score_10}/10</span></td>
                      <td>${a.correct_count}/${a.total_questions}</td>
                      <td>${API.fmtTime(a.duration_sec)}</td>
                      <td class="text-small">${API.esc((a.completed_at || "").slice(5, 16))}</td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>` : `
            <div class="empty-state" style="padding:20px">
              ${Mascots.goat("reading", 68)}
              <p class="text-muted" style="margin:8px 0 0">Bạn chưa làm đề này lần nào. Nhấn <strong>Bắt đầu làm đề ngay</strong> để thử sức nhé!</p>
            </div>`}
        </div>
      </div>`;
  }

  /* ================= OPEN ACTIVE OR SUBMITTED SESSION ================= */
  async function openSession(sessionId) {
    cleanup();
    const root = document.getElementById("page-root");
    root.innerHTML = `<div class="loading-box"><div class="spinner"></div><p>Bé Dê đang mở phòng làm bài #${sessionId}...</p></div>`;
    const res = await API.get(`/api/sessions/${sessionId}`);
    if (!res.ok) {
      root.innerHTML = API.renderError(res.data.error || "Không mở được phiên làm bài này.", `QuizEngine.openSession(${sessionId})`);
      return;
    }

    state.session = res.data.session;
    state.questions = res.data.questions || [];
    state.answers = { ...(res.data.session.answers || {}) };
    state.flagged = new Set(res.data.session.flagged || []);
    state.currentIndex = Math.min(res.data.session.current_index || 0, Math.max(0, state.questions.length - 1));
    state.remainingSec = res.data.session.remaining_sec || 0;
    state.attempt = res.data.attempt || null;
    state.submitting = false;
    state.saveStatus = "saved";

    // Merge local offline draft if it contains more answers (e.g. after brief disconnect/refresh)
    if (state.session.status === "in_progress") {
      const draft = readLocalDraft(sessionId);
      if (draft && draft.answers) {
        const draftCount = Object.keys(draft.answers).filter((k) => draft.answers[k]).length;
        const serverCount = Object.keys(state.answers).filter((k) => state.answers[k]).length;
        if (draftCount > serverCount) {
          state.answers = { ...state.answers, ...draft.answers };
          if (Array.isArray(draft.flagged)) draft.flagged.forEach((id) => state.flagged.add(id));
          API.toast("Đã khôi phục các đáp án lưu tạm cục bộ và đang đồng bộ lên máy chủ!", "info");
          saveProgress(true);
        }
      }
    }

    window.location.hash = `#quiz/${sessionId}`;
    document.getElementById("topbar-breadcrumb").textContent = state.session.title;

    if (state.session.status === "submitted" && state.attempt) {
      clearLocalDraft(sessionId);
      renderResult();
      return;
    }

    if (state.session.mode === "exam") {
      document.body.classList.add("focus-mode");
    }

    bindKeyboardAndOnline();
    startTimers();
    renderPlayer(false);
  }

  function bindKeyboardAndOnline() {
    state.keydownBound = (e) => {
      if (!state.session || state.session.status !== "in_progress") return;
      if (!state.kbdEnabled) return;
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Never intercept when typing in any form field or when a modal/lightbox is open
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || document.activeElement?.isContentEditable) return;
      const modalOpen = !document.getElementById("modal-root")?.classList.contains("hidden");
      const lbOpen = !document.getElementById("lightbox-root")?.classList.contains("hidden");
      if (modalOpen || lbOpen) return;

      const key = e.key;
      if (key === "ArrowRight") {
        e.preventDefault();
        if (state.currentIndex < state.questions.length - 1) jumpTo(state.currentIndex + 1);
      } else if (key === "ArrowLeft") {
        e.preventDefault();
        if (state.currentIndex > 0) jumpTo(state.currentIndex - 1);
      } else if (/^[a-eA-E]$/.test(key)) {
        const q = state.questions[state.currentIndex];
        if (!q) return;
        const up = key.toUpperCase();
        const isStudyLocked = state.session.mode === "study" && Boolean(state.answers[String(q.id)] && q.correct_option_key !== undefined);
        if (isStudyLocked) return;
        const optExists = (q.options || []).some((o) => o.key === up);
        if (optExists) {
          e.preventDefault();
          selectOption(q.id, up);
        }
      } else if (key === "f" || key === "F") {
        const q = state.questions[state.currentIndex];
        if (q) {
          e.preventDefault();
          toggleFlag(q.id);
        }
      } else if (key === "Enter") {
        // Safe Enter: move to next question only when not focused on a button (avoid double clicks)
        if (tag === "button") return;
        const q = state.questions[state.currentIndex];
        if (q && state.answers[String(q.id)] && state.currentIndex < state.questions.length - 1) {
          e.preventDefault();
          jumpTo(state.currentIndex + 1);
        }
      }
    };
    window.addEventListener("keydown", state.keydownBound);

    state.onlineBound = () => {
      if (state.saveStatus === "unsynced" || state.saveStatus === "error") {
        API.toast("Đã có kết nối lại — đang tự động đồng bộ bài làm...", "info");
        saveProgress(true);
      }
    };
    window.addEventListener("online", state.onlineBound);
  }

  function toggleKeyboard() {
    state.kbdEnabled = !state.kbdEnabled;
    try { localStorage.setItem(KBD_PREF_KEY, state.kbdEnabled ? "1" : "0"); } catch (_) {}
    API.toast(state.kbdEnabled ? "Đã bật phím tắt bàn phím (← → A-D F)" : "Đã tạm tắt phím tắt bàn phím", "info");
    renderPlayer(false);
  }

  function startTimers() {
    if (state.timerId) clearInterval(state.timerId);
    if (state.saveTimerId) clearInterval(state.saveTimerId);

    if (state.session.time_limit_sec > 0 && state.session.status === "in_progress") {
      state.timerId = setInterval(() => {
        state.remainingSec = Math.max(0, state.remainingSec - 1);
        const tb = document.getElementById("quiz-timer-val");
        if (tb) {
          tb.textContent = API.fmtTime(state.remainingSec);
          tb.parentElement.classList.toggle("urgent", state.remainingSec <= 120);
        }
        if (state.remainingSec <= 0) {
          clearInterval(state.timerId);
          state.timerId = null;
          API.toast("Đã hết thời gian làm bài! Hệ thống tự động nộp bài.", "info");
          submitQuiz(true);
        }
      }, 1000);
    }
    state.saveTimerId = setInterval(() => saveProgress(true), 12000);
  }

  async function saveProgress(silent = false) {
    if (!state.session || state.session.status !== "in_progress") return;
    writeLocalDraft();
    setSaveStatus("saving");
    const res = await API.post(`/api/sessions/${state.session.id}/save`, {
      answers: state.answers,
      flagged: Array.from(state.flagged),
      current_index: state.currentIndex,
      remaining_sec: state.remainingSec,
    });
    if (res.ok) {
      setSaveStatus("saved");
      if (!silent) API.toast("Đã lưu toàn bộ bài làm lên cơ sở dữ liệu!", "ok");
    } else if (res.networkError) {
      setSaveStatus("unsynced");
      if (!silent) API.toast("Đang mất mạng — bài làm đã được lưu tạm cục bộ, sẽ tự đồng bộ khi có mạng!", "info");
    } else {
      setSaveStatus("error");
      if (!silent) API.toast(res.data.error || "Lỗi lưu dữ liệu", "err");
    }
  }

  function bindSwipeHandlers() {
    const card = document.getElementById("quiz-q-card");
    if (!card) return;
    card.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      state.touchStartX = e.touches[0].clientX;
      state.touchStartY = e.touches[0].clientY;
      state.touchActive = true;
    }, { passive: true });

    card.addEventListener("touchend", (e) => {
      if (!state.touchActive || !e.changedTouches.length) return;
      state.touchActive = false;
      const dx = e.changedTouches[0].clientX - state.touchStartX;
      const dy = e.changedTouches[0].clientY - state.touchStartY;
      // Only trigger horizontal swipe when unmistakably horizontal (conflict-free with vertical scroll!)
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.8) {
        if (dx < 0 && state.currentIndex < state.questions.length - 1) {
          jumpTo(state.currentIndex + 1);
        } else if (dx > 0 && state.currentIndex > 0) {
          jumpTo(state.currentIndex - 1);
        }
      }
    }, { passive: true });
  }

  function renderPlayer(animate = true) {
    const root = document.getElementById("page-root");
    const q = state.questions[state.currentIndex];
    if (!q) {
      root.innerHTML = `<div class="empty-state">${Mascots.goat("thinking", 88)}<h3>Phiên làm bài chưa có câu hỏi</h3><button class="btn btn-soft mt-1" onclick="App.go('dashboard')">Về Trang chủ</button></div>`;
      return;
    }

    const s = state.session;
    const isStudy = s.mode === "study";
    const isOrig = s.session_type === "original_exam";
    const sel = state.answers[String(q.id)] || "";
    const revealed = isStudy && Boolean(sel && q.correct_option_key !== undefined);
    const isCorrect = revealed && sel === q.correct_option_key;

    const total = state.questions.length;
    const answeredCount = state.questions.filter((item) => Boolean(state.answers[String(item.id)])).length;
    const unansweredCount = total - answeredCount;
    const flaggedCount = state.flagged.size;

    let goatMood = "exam";
    if (revealed) goatMood = isCorrect ? "happy" : "encourage";

    const modeBadge = isOrig
      ? `<span class="badge badge-red">📜 Original Exam Mode (Đúng thứ tự gốc • Không trộn)</span>`
      : isStudy
        ? `<span class="badge badge-mint">📖 Chế độ Học tập (Study Mode — Giải thích ngay)</span>`
        : `<span class="badge badge-gold">⏱ Chế độ Kiểm tra (Exam Mode — Ẩn đáp án)</span>`;

    const optsHtml = (q.options || []).map((opt) => {
      let cls = "opt-btn";
      if (revealed) {
        if (opt.key === q.correct_option_key) cls += " correct";
        else if (opt.key === sel && sel !== q.correct_option_key) cls += " wrong";
      } else if (sel === opt.key) {
        cls += " selected";
      }
      const optExp = (revealed && q.option_explanations && q.option_explanations[opt.key])
        ? `<div class="text-small mt-1" style="color:inherit;opacity:0.9;">↳ ${API.esc(q.option_explanations[opt.key])}</div>` : "";
      return `
        <button class="${cls}" type="button" aria-pressed="${sel === opt.key ? "true" : "false"}" ${revealed ? "disabled" : ""} onclick="QuizEngine.selectOption(${q.id}, '${opt.key}')">
          <span class="opt-key">${opt.key}</span>
          <div style="flex:1">${API.esc(opt.text)}${optExp}</div>
        </button>`;
    }).join("");

    const explainHtml = revealed ? `
      <div class="explain-box ${isCorrect ? "" : "is-wrong"}">
        <div style="flex-shrink:0">${Mascots.goat(isCorrect ? "happy" : "encourage", 64)}</div>
        <div style="flex:1">
          <div style="font-weight:800;font-size:15px;color:${isCorrect ? "#165B2D" : "var(--tet-red-dark)"}">
            ${isCorrect ? "Chính xác rồi! Giỏi quá đi 🎉" : `Chưa đúng rồi! Đáp án chính xác là ${q.correct_option_key || "(Chưa có đáp án trong đề gốc)"} 💪`}
          </div>
          ${q.explanation ? `<p class="mt-1 mb-1">${API.fmtRich(q.explanation)}</p>` : ""}
          ${q.key_takeaway ? `<div class="badge badge-gold mt-1" style="white-space:normal;text-align:left;padding:6px 10px;">💡 Trọng tâm: ${API.esc(q.key_takeaway)}</div>` : ""}
          <div class="text-small mt-1">📚 <strong>Nguồn kiến thức:</strong> ${API.esc(q.source_reference || q.chapter_name || "Giáo trình Vi sinh YDS")} ${q.chapter_name ? `• ${API.esc(q.chapter_name)}` : ""}</div>
        </div>
      </div>` : "";

    // 5-State Question Navigator Dots
    const navDots = state.questions.map((item, idx) => {
      const a = state.answers[String(item.id)];
      const isFlagged = state.flagged.has(item.id);
      let cls = "nav-dot";
      if (isStudy && a && item.correct_option_key) {
        cls += (a === item.correct_option_key) ? " res-ok" : " res-bad";
        if (isFlagged) cls += " flagged";
      } else if (a && isFlagged) {
        cls += " answered-flagged";
      } else if (a) {
        cls += " answered";
      } else if (isFlagged) {
        cls += " flagged";
      }
      if (idx === state.currentIndex) cls += " current";
      const lblState = a && isFlagged ? "Đã trả lời & đánh dấu" : a ? "Đã trả lời" : isFlagged ? "Đã đánh dấu xem lại" : "Chưa làm";
      return `<button type="button" class="${cls}" title="Câu ${idx + 1}: ${lblState}" aria-label="Câu ${idx + 1}: ${lblState}" onclick="QuizEngine.jumpTo(${idx})">${idx + 1}</button>`;
    }).join("");

    root.innerHTML = `
      <div class="quiz-header-bar">
        <div class="flex-wrap" style="gap:10px">
          <button type="button" class="btn btn-ghost btn-sm" onclick="QuizEngine.exitSession()">← Lưu & Thoát</button>
          <div>
            <div style="font-weight:800;font-size:15px;">${API.esc(s.title)}</div>
            <div class="flex-wrap mt-1" style="gap:6px">${modeBadge}</div>
          </div>
        </div>
        <div class="flex-wrap" style="gap:8px">
          <span id="quiz-save-pill" class="save-pill saved">✓ Đã lưu</span>
          ${s.time_limit_sec > 0 ? `<div class="timer-box ${state.remainingSec <= 120 ? "urgent" : ""}" aria-live="off">⏳ <span id="quiz-timer-val">${API.fmtTime(state.remainingSec)}</span></div>` : ""}
          <button type="button" class="btn btn-primary btn-sm" onclick="QuizEngine.confirmSubmit()">✅ Nộp bài</button>
        </div>
      </div>

      <div class="kbd-bar">
        <div class="kbd-hints">
          <span>⌨️ Phím tắt:</span>
          <span><span class="kbd-key">←</span> Câu trước</span>
          <span><span class="kbd-key">→</span> Câu tiếp</span>
          <span><span class="kbd-key">A</span> <span class="kbd-key">B</span> <span class="kbd-key">C</span> <span class="kbd-key">D</span> Chọn đáp án</span>
          <span><span class="kbd-key">F</span> Đánh dấu xem lại</span>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" style="min-height:28px;padding:3px 10px;font-size:11.8px" onclick="QuizEngine.toggleKeyboard()">
          ${state.kbdEnabled ? "⌨️ Phím tắt: Bật" : "⌨️ Phím tắt: Tắt"}
        </button>
      </div>

      <div class="quiz-layout">
        <div id="quiz-q-card" class="q-card ${animate ? "q-anim" : ""}">
          <div class="flex-between">
            <div class="flex-wrap" style="gap:6px">
              <span class="badge badge-red">Câu ${state.currentIndex + 1} / ${total}</span>
              ${API.sourceBadge(q.source_type)}
              ${API.diffBadge(q.difficulty)}
              ${q.source_year ? `<span class="badge badge-gray">Năm ${q.source_year}</span>` : ""}
            </div>
            <button type="button" class="btn btn-sm ${state.flagged.has(q.id) ? "btn-gold" : "btn-ghost"}" onclick="QuizEngine.toggleFlag(${q.id})">
              ${state.flagged.has(q.id) ? "⚑ Đã đánh dấu xem lại" : "⚐ Đánh dấu xem lại"}
            </button>
          </div>

          <div class="q-stem">${API.fmtRich(q.stem)}</div>
          ${q.image_url ? `
            <div class="q-img-wrap">
              <img src="${API.esc(q.image_url)}" alt="Hình minh họa câu ${state.currentIndex + 1}" class="q-img" loading="lazy"
                   onclick="App.openLightbox('${API.esc(q.image_url)}', 'Hình minh họa • Câu ${state.currentIndex + 1}')" />
              <div class="text-small mt-1">🔍 Nhấn vào hình để phóng to rõ nét</div>
            </div>` : ""}

          <div class="opt-list">${optsHtml}</div>
          ${explainHtml}

          <div class="quiz-footer-nav">
            <button type="button" class="btn btn-soft" ${state.currentIndex === 0 ? "disabled" : ""} onclick="QuizEngine.jumpTo(${state.currentIndex - 1})">← Câu trước</button>
            <div class="badge badge-gray" style="font-size:12.5px;padding:6px 12px">Câu ${state.currentIndex + 1} / ${total}</div>
            ${state.currentIndex < total - 1
              ? `<button type="button" class="btn btn-mint" onclick="QuizEngine.jumpTo(${state.currentIndex + 1})">Câu tiếp theo →</button>`
              : `<button type="button" class="btn btn-primary" onclick="QuizEngine.confirmSubmit()">🏁 Nộp bài & Chấm điểm</button>`
            }
          </div>
        </div>

        <aside class="card" style="position:sticky;top:80px;" aria-label="Bảng điều hướng câu hỏi">
          <div class="flex-between mb-1">
            <div>
              <strong style="font-size:14px;">Bảng điều hướng</strong>
              <div class="text-small">Đã làm ${answeredCount} • Chưa ${unansweredCount} • ⚑ ${flaggedCount}</div>
            </div>
            ${Mascots.goat(goatMood, 48)}
          </div>
          <div class="progress-track mb-2" role="progressbar" aria-valuenow="${answeredCount}" aria-valuemin="0" aria-valuemax="${total}">
            <div class="progress-fill" style="width:${Math.round(100 * answeredCount / Math.max(1, total))}%"></div>
          </div>
          <div class="nav-grid">${navDots}</div>
          <div class="nav-legend">
            <div class="nav-legend-item"><span class="nav-swatch unseen"></span>Chưa làm (${unansweredCount})</div>
            <div class="nav-legend-item"><span class="nav-swatch ans"></span>Đã trả lời (${answeredCount})</div>
            <div class="nav-legend-item"><span class="nav-swatch cur"></span>Đang xem</div>
            <div class="nav-legend-item"><span class="nav-swatch flg"></span>Đánh dấu (${flaggedCount})</div>
            <div class="nav-legend-item" style="grid-column:1/-1"><span class="nav-swatch ansflg"></span>Đã trả lời & cần xem lại</div>
          </div>
          <button type="button" class="btn btn-primary mt-2" style="width:100%" onclick="QuizEngine.confirmSubmit()">✅ Nộp bài chấm điểm</button>
        </aside>
      </div>`;

    setSaveStatus(state.saveStatus);
    bindSwipeHandlers();
  }

  async function selectOption(qid, key) {
    state.answers[String(qid)] = key;
    writeLocalDraft();
    if (state.session.mode === "study") {
      setSaveStatus("saving");
      const res = await API.post(`/api/sessions/${state.session.id}/check`, {
        question_id: qid,
        selected_key: key,
      });
      if (res.ok) {
        setSaveStatus("saved");
        const q = state.questions.find((x) => x.id === qid);
        if (q) {
          q.correct_option_key = res.data.correct_option_key;
          q.explanation = res.data.explanation;
          q.option_explanations = res.data.option_explanations;
          q.key_takeaway = res.data.key_takeaway;
          q.source_reference = res.data.source_reference;
        }
      } else {
        setSaveStatus(res.networkError ? "unsynced" : "error");
      }
      renderPlayer(false);
    } else {
      renderPlayer(false);
      saveProgress(true);
    }
  }

  function jumpTo(idx) {
    if (idx < 0 || idx >= state.questions.length) return;
    state.currentIndex = idx;
    renderPlayer(true);
    saveProgress(true);
  }

  function toggleFlag(qid) {
    if (state.flagged.has(qid)) state.flagged.delete(qid);
    else state.flagged.add(qid);
    renderPlayer(false);
    saveProgress(true);
  }

  async function exitSession() {
    await saveProgress(false);
    cleanup();
    document.body.classList.remove("focus-mode");
    App.go("dashboard");
  }

  function jumpToFirst(kind) {
    App.closeModal();
    const idx = state.questions.findIndex((q) => {
      if (kind === "blank") return !state.answers[String(q.id)];
      if (kind === "flagged") return state.flagged.has(q.id);
      return false;
    });
    if (idx >= 0) jumpTo(idx);
  }

  function confirmSubmit() {
    const total = state.questions.length;
    const answered = state.questions.filter((q) => Boolean(state.answers[String(q.id)])).length;
    const blank = total - answered;
    const flagged = state.flagged.size;

    App.openModal(`
      <div style="text-align:center">
        ${Mascots.goat("thinking", 88)}
        <h3 style="margin:8px 0 6px">Xác nhận nộp bài chấm điểm</h3>
        <div class="grid grid-3 mt-2 mb-2" style="gap:8px">
          <div style="padding:10px;border-radius:14px;background:var(--mint-soft)">
            <div style="font-size:20px;font-weight:900;color:var(--mint-dark)">${answered}/${total}</div>
            <div class="text-small">Đã trả lời</div>
          </div>
          <div style="padding:10px;border-radius:14px;background:${blank > 0 ? "var(--tet-red-soft)" : "var(--sage-soft)"}">
            <div style="font-size:20px;font-weight:900;color:${blank > 0 ? "var(--tet-red-dark)" : "#1A6E35"}">${blank}</div>
            <div class="text-small">Câu chưa làm</div>
          </div>
          <div style="padding:10px;border-radius:14px;background:${flagged > 0 ? "var(--mai-soft)" : "#F5F0EB"}">
            <div style="font-size:20px;font-weight:900;color:${flagged > 0 ? "var(--mai-text)" : "var(--text-2)"}">${flagged}</div>
            <div class="text-small">Đánh dấu xem lại</div>
          </div>
        </div>
        <p class="text-muted">
          ${blank > 0 || flagged > 0
            ? `Bạn vẫn có thể quay lại rà soát ${blank > 0 ? `<strong>${blank} câu chưa làm</strong>` : ""}${blank > 0 && flagged > 0 ? " và " : ""}${flagged > 0 ? `<strong>${flagged} câu đã đánh dấu</strong>` : ""} trước khi chấm điểm.`
            : "Bạn đã hoàn thành đầy đủ tất cả câu hỏi! Sẵn sàng xem kết quả cùng Bé Dê Yê Xinh chứ?"}
        </p>
        <div class="flex-wrap" style="justify-content:center;margin-top:16px">
          ${blank > 0 ? `<button class="btn btn-soft btn-sm" onclick="QuizEngine.jumpToFirst('blank')">🔎 Đến câu chưa làm</button>` : ""}
          ${flagged > 0 ? `<button class="btn btn-gold btn-sm" onclick="QuizEngine.jumpToFirst('flagged')">⚑ Xem câu đánh dấu</button>` : ""}
          <button class="btn btn-ghost btn-sm" onclick="App.closeModal()">Tiếp tục làm bài</button>
          <button class="btn btn-primary" onclick="App.closeModal(); QuizEngine.submitQuiz(false)">✅ Xác nhận Nộp bài</button>
        </div>
      </div>`);
  }

  async function submitQuiz(auto = false) {
    if (state.submitting) return;
    state.submitting = true;
    cleanup();
    document.body.classList.remove("focus-mode");

    const root = document.getElementById("page-root");
    root.innerHTML = `<div class="loading-box"><div class="spinner"></div><p>Bé Dê đang chấm điểm và phân tích kết quả từng chương...</p></div>`;

    const res = await API.post(`/api/sessions/${state.session.id}/submit`, {
      answers: state.answers,
      remaining_sec: state.remainingSec,
    });
    if (!res.ok) {
      state.submitting = false;
      API.toast(res.data.error || "Lỗi nộp bài", "err");
      renderPlayer(false);
      return;
    }
    clearLocalDraft(state.session.id);
    state.session.status = "submitted";
    state.attempt = res.data.attempt;
    state.questions = res.data.questions;
    state.answers = res.data.answers;
    App.refreshHeaderStats();
    renderResult();
  }

  function renderResult(filter = "all") {
    const root = document.getElementById("page-root");
    const a = state.attempt;
    const total = Math.max(1, a.total_questions || state.questions.length);
    const completionPct = Math.round(100 * (a.correct_count + a.wrong_count) / total);
    const mood = a.score_percent >= 70 ? "celebrate" : (a.score_percent >= 50 ? "happy" : "encourage");
    const praise = a.score_percent >= 85
      ? "Xuất sắc! Phong độ thủ khoa Xuân Đinh Mùi 2027! 🧧🎆"
      : a.score_percent >= 65
        ? "Làm tốt lắm! Ôn kỹ các câu sai bên dưới là vững vàng đi thi ngay! 🌸"
        : "Đừng nản nhé! Bé Dê đã tự động lưu các câu sai vào Sổ Câu Sai để bạn ôn lại siêu nhanh! 💪";

    const breakdownRows = Object.entries(a.chapter_breakdown || {}).map(([name, st]) => `
      <div class="bar-chart-row">
        <div style="font-weight:700;font-size:12.5px;">${API.esc(name)}</div>
        <div class="progress-track"><div class="progress-fill ${st.percent < 60 ? "red" : st.percent < 80 ? "gold" : ""}" style="width:${st.percent}%"></div></div>
        <div style="font-weight:800;text-align:right">${st.correct}/${st.total} (${st.percent}%)</div>
      </div>`).join("");

    const filteredQs = state.questions.map((q, idx) => ({ q, idx })).filter(({ q }) => {
      const sel = state.answers[String(q.id)] || "";
      const ok = sel && sel === q.correct_option_key;
      if (filter === "wrong") return !ok;
      if (filter === "correct") return ok;
      if (filter === "flagged") return state.flagged.has(q.id);
      return true;
    });

    const reviewCards = filteredQs.map(({ q, idx }) => {
      const sel = state.answers[String(q.id)] || "";
      const ok = sel && sel === q.correct_option_key;
      const opts = (q.options || []).map((o) => {
        let cls = "opt-btn";
        if (o.key === q.correct_option_key) cls += " correct";
        else if (o.key === sel && !ok) cls += " wrong";
        return `<div class="${cls}" style="cursor:default;padding:9px 12px;min-height:auto"><span class="opt-key">${o.key}</span><div>${API.esc(o.text)}</div></div>`;
      }).join("");
      return `
        <div class="card mb-2" style="border-color:${ok ? "#BFECE0" : "#F6BCC5"}">
          <div class="flex-between mb-1">
            <div class="flex-wrap" style="gap:6px">
              <span class="badge ${ok ? "badge-sage" : "badge-red"}">Câu ${idx + 1} • ${ok ? "Đúng ✓" : sel ? `Sai (Bạn chọn ${sel})` : "Bỏ trống"}</span>
              ${state.flagged.has(q.id) ? `<span class="badge badge-gold">⚑ Đã đánh dấu</span>` : ""}
              ${API.sourceBadge(q.source_type)}
              ${q.chapter_name ? `<span class="badge badge-gray">${API.esc(q.chapter_name)}</span>` : ""}
            </div>
            <span class="text-small">Đáp án chuẩn: <strong>${q.correct_option_key || "Chưa có"}</strong></span>
          </div>
          <div style="font-weight:700;margin:8px 0 10px">${API.fmtRich(q.stem)}</div>
          ${q.image_url ? `<img src="${API.esc(q.image_url)}" alt="Hình minh họa" class="q-img" loading="lazy" style="max-height:200px" onclick="App.openLightbox('${API.esc(q.image_url)}', 'Câu ${idx + 1}')" />` : ""}
          <div class="opt-list" style="gap:6px">${opts}</div>
          ${q.explanation || q.key_takeaway ? `
            <div class="mt-2" style="background:var(--surface-tint);padding:10px 14px;border-radius:12px;font-size:13px;">
              ${q.explanation ? `<div><strong>Giải thích:</strong> ${API.fmtRich(q.explanation)}</div>` : ""}
              ${q.key_takeaway ? `<div class="mt-1" style="color:var(--mint-dark)"><strong>💡 Trọng tâm:</strong> ${API.esc(q.key_takeaway)}</div>` : ""}
              <div class="text-small mt-1">📚 Nguồn: ${API.esc(q.source_reference || "Giáo trình Vi sinh YDS")}</div>
            </div>` : ""}
        </div>`;
    }).join("");

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="hero-badge">🎉 KẾT QUẢ BÀI LÀM • ${API.esc(a.title)}</div>
          <h1 class="hero-title">Điểm của bạn: ${a.score_10} / 10 (${a.score_percent}%)</h1>
          <p class="hero-desc">${praise}</p>
          <div class="hero-actions">
            ${a.wrong_count + a.blank_count > 0 ? `<button class="btn btn-primary" onclick="App.go('wrong-notebook')">📓 Mở Sổ Câu Hỏi Sai</button>` : ""}
            ${state.session.past_exam_id
              ? `<button class="btn btn-mint" onclick="PagesCore.startPastExam(${state.session.past_exam_id}, true)">🔁 Làm lại đề này</button>`
              : `<button class="btn btn-mint" onclick="App.go('${state.session.session_type === "daily_quiz" ? "daily-quiz" : state.session.session_type === "antibiotic_quiz" ? "antibiotics" : "practice"}')">🔁 Luyện đề tiếp</button>`}
            <button class="btn btn-soft" onclick="App.go('dashboard')">🏠 Về Trang chủ</button>
          </div>
        </div>
        <div class="hero-art">${Mascots.goat(mood, 118)}</div>
      </div>

      <div class="grid grid-4 mb-2">
        <div class="stat-card"><div class="stat-icon mint">✅</div><div><div class="stat-val">${a.correct_count}</div><div class="stat-label">Câu đúng (${a.score_percent}%)</div></div></div>
        <div class="stat-card"><div class="stat-icon red">❌</div><div><div class="stat-val">${a.wrong_count}</div><div class="stat-label">Câu sai</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">⬜</div><div><div class="stat-val">${a.blank_count}</div><div class="stat-label">Bỏ trống • Hoàn thành ${completionPct}%</div></div></div>
        <div class="stat-card"><div class="stat-icon lav">⏱</div><div><div class="stat-val">${API.fmtTime(a.duration_sec)}</div><div class="stat-label">Thời gian làm bài</div></div></div>
      </div>

      <div class="grid grid-2 mb-2">
        <div class="card">
          <h3 style="margin:0 0 12px">📊 Tỷ lệ đúng theo từng Chương</h3>
          ${breakdownRows || "<p class='text-muted'>Không có dữ liệu phân chương.</p>"}
        </div>
        <div class="card card-rose">
          <h3 style="margin:0 0 10px">🎯 Chủ đề cần củng cố ngay</h3>
          ${(a.weak_topics && a.weak_topics.length)
            ? a.weak_topics.map((w) => `
              <div class="flex-between mb-1" style="padding:8px 10px;background:#fff;border-radius:12px;border:1px solid var(--border)">
                <div><strong>${API.esc(w.name)}</strong><div class="text-small">Đạt ${w.percent}% (&lt; 70%)</div></div>
                ${w.chapter_id ? `<button class="btn btn-sm btn-primary" onclick="PagesCore.quickPracticeChapter(${w.chapter_id}, 'study')">Ôn ngay</button>` : ""}
              </div>`).join("")
            : `<p class="text-muted">Tuyệt vời! Bạn đạt ≥ 70% ở tất cả các chương trong bài này! 🌸</p>`}
        </div>
      </div>

      <div class="flex-between mb-2">
        <h2 style="margin:0">📝 Chi tiết đáp án & Giải thích từng câu</h2>
        <div class="tabs" style="margin:0">
          <button class="tab-btn ${filter === "all" ? "active" : ""}" onclick="QuizEngine.renderResult('all')">Tất cả (${state.questions.length})</button>
          <button class="tab-btn ${filter === "wrong" ? "active" : ""}" onclick="QuizEngine.renderResult('wrong')">Sai / Bỏ trống (${a.wrong_count + a.blank_count})</button>
          <button class="tab-btn ${filter === "correct" ? "active" : ""}" onclick="QuizEngine.renderResult('correct')">Đúng (${a.correct_count})</button>
          ${state.flagged.size ? `<button class="tab-btn ${filter === "flagged" ? "active" : ""}" onclick="QuizEngine.renderResult('flagged')">⚑ Đánh dấu (${state.flagged.size})</button>` : ""}
        </div>
      </div>
      ${reviewCards || "<div class='empty-state'><p class='text-muted'>Không có câu hỏi nào trong mục lọc này.</p></div>"}`;
  }

  return {
    openPastExamPreview, openSession, selectOption, jumpTo, jumpToFirst,
    toggleFlag, toggleKeyboard, exitSession, confirmSubmit, submitQuiz, renderResult, cleanup,
  };
})();
