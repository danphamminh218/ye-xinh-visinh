/**
 * YÊ XINH Unified Quiz & Exam Engine v3
 * - Two-Card Pre-Start Mode Selector (Practice Mode vs Exam Mode) across ALL 6 modules
 * - Sticky Right-Side QUESTION NAVIGATOR (Desktop 308px) + Auto-Collapse Slide-Out Drawer (Mobile/iPhone)
 * - Practice Mode: Instant answer check + immediate Green (✓) / Red (✕) Navigator updates + persisted on back/F5
 * - Exam Mode: Zero answer leakage + neutral Sky-Blue answered Navigator dots until submission
 * - Keyboard Navigation (←, →, A-E, F, Enter) in BOTH modes + Mobile Swipe + Offline Draft Sync + Donut Result Chart
 */
window.QuizEngine = (() => {
  const KBD_PREF_KEY = "yexinh_kbd_enabled";

  let state = {
    session: null,
    questions: [],
    answers: {},
    practiceResults: {}, // { [qid]: true | false | null } — ONLY populated in Practice Mode or after submit!
    flagged: new Set(),
    currentIndex: 0,
    remainingSec: 0,
    elapsedSec: 0,
    timerId: null,
    saveTimerId: null,
    attempt: null,
    submitting: false,
    saveStatus: "saved",
    kbdEnabled: true,
    keydownBound: null,
    onlineBound: null,
    mobileNavOpen: false,
    touchStartX: 0,
    touchStartY: 0,
    touchActive: false,
    pendingLaunch: null,
    lastLaunch: null,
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
        elapsed_sec: state.elapsedSec,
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
      unsynced: ["unsynced", "⚠ Chưa đồng bộ (lưu tạm)"],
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
    state.mobileNavOpen = false;
  }

  /* ================= SHARED TWO-CARD MODE SELECTOR UI ================= */
  function buildTwoModeCardsHtml(practiceAction, examAction, examTimeNote = "Có đồng hồ đếm ngược") {
    return `
      <div class="mode-picker-grid">
        <div class="mode-card practice">
          <div>
            <div class="flex-between">
              <span class="badge badge-sage">Học và ghi nhớ</span>
              <span style="font-size:22px">📖</span>
            </div>
            <div class="mode-card-title">MODE 1: PRACTICE MODE</div>
            <div style="font-weight:700;font-size:13.5px;color:#12632E;margin-bottom:6px">Ôn tập có đáp án ngay</div>
            <ul class="mode-card-list">
              <li>Chọn A, B, C, D → <strong>chấm đúng/sai ngay lập tức</strong> kèm đáp án chuẩn và giải thích chi tiết từng phương án.</li>
              <li><strong>QUESTION NAVIGATOR</strong> đổi ngay sang <span style="color:#12632E;font-weight:800">Xanh lá (✓)</span> khi đúng hoặc <span style="color:#B52234;font-weight:800">Đỏ (✕)</span> khi sai.</li>
              <li>Quay lại câu cũ vẫn giữ nguyên đáp án, trạng thái màu & lời giải — làm hết đề có biểu đồ tổng kết % đúng.</li>
            </ul>
          </div>
          <button type="button" class="btn btn-mint btn-lg" style="width:100%" onclick="${practiceAction}">
            📖 Bắt đầu Practice Mode (Đáp án ngay)
          </button>
        </div>

        <div class="mode-card exam">
          <div>
            <div class="flex-between">
              <span class="badge badge-sky">Mô phỏng thi thật</span>
              <span style="font-size:22px">⏱</span>
            </div>
            <div class="mode-card-title">MODE 2: EXAM MODE</div>
            <div style="font-weight:700;font-size:13.5px;color:#196499;margin-bottom:6px">Chế độ kiểm tra • ${API.esc(examTimeNote)}</div>
            <ul class="mode-card-list">
              <li><strong>Ẩn hoàn toàn</strong> đáp án đúng, lời giải và trạng thái đúng/sai trong suốt quá trình làm bài.</li>
              <li><strong>QUESTION NAVIGATOR</strong> chỉ hiện màu trung tính (Xám chưa làm / Xanh dương đã chọn / ⚑ đánh dấu) — không tiết lộ kết quả.</li>
              <li>Tự do đổi đáp án, nhảy giữa các câu và chỉ chấm điểm + mở lời giải sau khi xác nhận nộp bài.</li>
            </ul>
          </div>
          <button type="button" class="btn btn-primary btn-lg" style="width:100%" onclick="${examAction}">
            ⏱ Bắt đầu Exam Mode (Mô phỏng thi thật)
          </button>
        </div>
      </div>`;
  }

  /**
   * Unified Pre-Start Mode Selection Screen for ALL modules:
   * Practice by Lesson, Past Exam Practice, Daily Quiz, Mock Exam, Antibiotic Quiz, AI Questions, Wrong Notebook!
   */
  function openModeSelector(cfg) {
    cleanup();
    state.pendingLaunch = cfg;
    state.lastLaunch = cfg;
    const root = document.getElementById("page-root");
    document.getElementById("topbar-breadcrumb").textContent = `Chọn chế độ • ${cfg.title || "Làm bài trắc nghiệm"}`;

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="flex-wrap mb-1" style="gap:6px">
            <button type="button" class="btn btn-ghost btn-sm" onclick="App.go('${API.esc(cfg.backRoute || "dashboard")}')">← Quay lại</button>
            <span class="badge badge-red">${API.esc(cfg.badge || "CHỌN CHẾ ĐỘ LÀM BÀI")}</span>
            ${cfg.countLabel ? `<span class="badge badge-mint">📝 ${API.esc(cfg.countLabel)}</span>` : ""}
            ${cfg.timeLabel ? `<span class="badge badge-gold">⏳ ${API.esc(cfg.timeLabel)}</span>` : ""}
          </div>
          <h1 class="hero-title">${API.esc(cfg.title || "Chọn chế độ làm bài")}</h1>
          <p class="hero-desc">${API.esc(cfg.subtitle || "Chọn Practice Mode để kiểm tra đáp án & giải thích ngay sau từng câu, hoặc Exam Mode để mô phỏng kỳ thi thật không lộ đáp án.")}</p>
        </div>
        <div class="hero-art">${Mascots.goat("exam", 108)}</div>
      </div>

      ${buildTwoModeCardsHtml(
        "QuizEngine.launchPending('study')",
        "QuizEngine.launchPending('exam')",
        cfg.timeLabel || "Có đồng hồ đếm ngược"
      )}

      <div class="card card-soft mt-3" style="padding:14px 18px">
        <div class="text-small">
          ⌨️ <strong>Điều hướng mượt trên mọi thiết bị:</strong> Desktop có bảng <strong>QUESTION NAVIGATOR</strong> cố định bên phải kèm phím tắt
          <span class="kbd-key">←</span> <span class="kbd-key">→</span> <span class="kbd-key">A</span>–<span class="kbd-key">D</span> <span class="kbd-key">F</span>;
          trên iPhone/điện thoại bảng điều hướng thu gọn thành ngăn kéo trượt tiện lợi & tự đóng sau khi chọn câu.
        </div>
      </div>`;
  }

  async function launchPending(mode) {
    const cfg = state.pendingLaunch;
    if (!cfg) return;
    const root = document.getElementById("page-root");
    root.innerHTML = `<div class="loading-box"><div class="spinner"></div><p>Bé Dê đang chuẩn bị bộ câu hỏi ở chế độ <strong>${mode === "study" ? "Practice Mode" : "Exam Mode"}</strong>...</p></div>`;

    const payload = { ...(cfg.payload || {}), mode };
    const res = await API.post(cfg.endpoint, payload);
    if (!res.ok) {
      API.toast(res.data.error || "Không tạo được phiên làm bài", "err");
      openModeSelector(cfg);
      return;
    }
    openSession(res.data.session_id);
  }

  /* ================= PAST EXAM PRE-START OVERVIEW WITH TWO MODE CARDS ================= */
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
    state.lastLaunch = {
      type: "past_exam",
      peId,
      title: ex.title,
      endpoint: `/api/past-exams/${peId}/start`,
      payload: { force_new: true },
      backRoute: "past-exams",
      countLabel: `${ex.total_questions} câu`,
      timeLabel: `${ex.time_limit_min} phút`,
    };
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
            <button type="button" class="btn btn-ghost btn-sm" onclick="App.go('past-exams')">← Quay lại danh sách đề</button>
            <span class="badge badge-mint">Năm ${ex.year}</span>
            ${ex.exam_code ? `<span class="badge badge-gray">Mã đề: ${API.esc(ex.exam_code)}</span>` : ""}
            ${kindBadge}
          </div>
          <h1 class="hero-title">${API.esc(ex.title)}</h1>
          <p class="hero-desc">${API.esc(ex.source_note || "Giữ nguyên 100% thứ tự câu hỏi và phương án A, B, C, D ban đầu — chọn chế độ Practice Mode hoặc Exam Mode bên dưới để bắt đầu!")}</p>
          ${active ? `
            <div class="hero-actions">
              <button type="button" class="btn btn-gold" onclick="QuizEngine.openSession(${active.id})">⚡ Tiếp tục bài đang làm dở (${active.answered}/${ex.total_questions} câu)</button>
            </div>` : ""}
        </div>
        <div class="hero-art">${Mascots.goat("exam", 112)}</div>
      </div>

      <div class="grid grid-4 mb-2">
        <div class="stat-card"><div class="stat-icon red">📝</div><div><div class="stat-val">${ex.total_questions}</div><div class="stat-label">Tổng số câu hỏi</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">⏳</div><div><div class="stat-val">${ex.time_limit_min} phút</div><div class="stat-label">Thời gian chuẩn Exam Mode</div></div></div>
        <div class="stat-card"><div class="stat-icon mint">🔁</div><div><div class="stat-val">${attempts.length} lần</div><div class="stat-label">Lượt thi của bạn</div></div></div>
        <div class="stat-card"><div class="stat-icon lav">🏆</div><div><div class="stat-val">${attempts.length ? Math.max(...attempts.map((a) => a.score_10)) + "/10" : "Chưa có"}</div><div class="stat-label">Điểm cao nhất</div></div></div>
      </div>

      ${buildTwoModeCardsHtml(
        `PagesCore.startPastExam(${ex.id}, true, 'study')`,
        `PagesCore.startPastExam(${ex.id}, true, 'exam')`,
        `Đếm ngược ${ex.time_limit_min} phút`
      )}

      <div class="grid grid-2 mt-3">
        <div class="card">
          <h3 style="margin:0 0 10px">📋 Phân bố phạm vi kiến thức & Lưu ý đề gốc</h3>
          <ul style="margin:0;padding-left:18px;color:var(--text-2);font-size:13.5px;line-height:1.7">
            <li>Giữ nguyên <strong>đúng thứ tự câu hỏi gốc</strong> và <strong>phương án A, B, C, D</strong> trong cả hai chế độ.</li>
            <li>Tự động lưu liên tục vào cơ sở dữ liệu (an toàn khi nhấn F5 làm mới trang).</li>
            <li>Phiên Practice Mode và Exam Mode lưu độc lập hoàn toàn — kết quả Practice không bao giờ lộ sang Exam Mode.</li>
          </ul>
          ${chaps.length ? `
            <div class="flex-wrap mt-2" style="gap:6px">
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
              <p class="text-muted" style="margin:8px 0 0">Chưa có lịch sử cho đề này. Chọn <strong>Practice Mode</strong> hoặc <strong>Exam Mode</strong> ở trên để bắt đầu!</p>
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
    state.practiceResults = { ...(res.data.session.practice_results || {}) };
    state.flagged = new Set(res.data.session.flagged || []);
    state.currentIndex = Math.min(res.data.session.current_index || 0, Math.max(0, state.questions.length - 1));
    state.remainingSec = res.data.session.remaining_sec || 0;
    state.elapsedSec = res.data.session.elapsed_sec || 0;
    state.attempt = res.data.attempt || null;
    state.submitting = false;
    state.saveStatus = "saved";
    state.mobileNavOpen = false;

    // Merge local offline draft ONLY if it has more answers (e.g. brief disconnect in Exam Mode)
    if (state.session.status === "in_progress") {
      const draft = readLocalDraft(sessionId);
      if (draft && draft.answers) {
        const draftCount = Object.keys(draft.answers).filter((k) => draft.answers[k]).length;
        const serverCount = Object.keys(state.answers).filter((k) => state.answers[k]).length;
        if (draftCount > serverCount) {
          state.answers = { ...state.answers, ...draft.answers };
          if (Array.isArray(draft.flagged)) draft.flagged.forEach((id) => state.flagged.add(id));
          if (draft.elapsed_sec > state.elapsedSec) state.elapsedSec = draft.elapsed_sec;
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
    } else {
      document.body.classList.remove("focus-mode");
    }

    bindKeyboardAndOnline();
    startTimers();
    renderPlayer(false);
  }

  function bindKeyboardAndOnline() {
    state.keydownBound = (e) => {
      if (!state.session || state.session.status !== "in_progress") return;
      if (e.key === "Escape" && state.mobileNavOpen) {
        toggleMobileNav(false);
        return;
      }
      if (!state.kbdEnabled) return;
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Never trigger shortcuts while typing in inputs or when a modal/lightbox is open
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
        const isPracticeLocked = state.session.mode === "study" && Boolean(state.answers[String(q.id)] && q.correct_option_key !== undefined);
        if (isPracticeLocked) return;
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

  function toggleMobileNav(force) {
    state.mobileNavOpen = force !== undefined ? Boolean(force) : !state.mobileNavOpen;
    document.getElementById("qnav-panel")?.classList.toggle("open", state.mobileNavOpen);
    document.getElementById("qnav-drawer-backdrop")?.classList.toggle("open", state.mobileNavOpen);
  }

  function startTimers() {
    if (state.timerId) clearInterval(state.timerId);
    if (state.saveTimerId) clearInterval(state.saveTimerId);

    if (state.session.status === "in_progress") {
      state.timerId = setInterval(() => {
        state.elapsedSec += 1;
        if (state.session.time_limit_sec > 0) {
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
        } else {
          const tb = document.getElementById("quiz-timer-val");
          if (tb) tb.textContent = API.fmtTime(state.elapsedSec);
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
      elapsed_sec: state.elapsedSec,
    });
    if (res.ok) {
      setSaveStatus("saved");
      if (!silent) API.toast("Đã lưu toàn bộ tiến độ bài làm lên máy chủ!", "ok");
    } else if (res.networkError) {
      setSaveStatus("unsynced");
      if (!silent) API.toast("Đang mất mạng — bài làm đã được lưu tạm cục bộ!", "info");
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
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.8) {
        if (dx < 0 && state.currentIndex < state.questions.length - 1) jumpTo(state.currentIndex + 1);
        else if (dx > 0 && state.currentIndex > 0) jumpTo(state.currentIndex - 1);
      }
    }, { passive: true });
  }

  function getNavCellMeta(item, idx, isPractice) {
    const qkey = String(item.id);
    const ans = state.answers[qkey];
    const isFlagged = state.flagged.has(item.id);
    const isCurrent = idx === state.currentIndex;

    let cls = "nav-dot";
    let stateLabel = "Chưa làm";

    if (isPractice && ans) {
      const pr = state.practiceResults[qkey];
      const knownKey = item.correct_option_key;
      const isOk = pr === true || (pr === undefined && knownKey && ans === knownKey);
      const isBad = pr === false || (pr === undefined && knownKey && ans !== knownKey);
      if (isOk) {
        cls += " res-ok";
        stateLabel = "Trả lời đúng";
      } else if (isBad) {
        cls += " res-bad";
        stateLabel = "Trả lời sai";
      } else {
        cls += " answered";
        stateLabel = "Đã chọn (chưa có đáp án gốc)";
      }
    } else if (ans) {
      // EXAM MODE: STRICTLY NEUTRAL BLUE — NEVER GREEN OR RED!
      cls += " answered";
      stateLabel = "Đã trả lời";
    }

    if (isFlagged) {
      cls += " flagged";
      stateLabel += " • Đánh dấu xem lại";
    }
    if (isCurrent) {
      cls += " current";
      stateLabel += " (Đang xem)";
    }
    return { cls, stateLabel };
  }

  function renderPlayer(animate = true) {
    const root = document.getElementById("page-root");
    const q = state.questions[state.currentIndex];
    if (!q) {
      root.innerHTML = `<div class="empty-state">${Mascots.goat("thinking", 88)}<h3>Phiên làm bài chưa có câu hỏi</h3><button class="btn btn-soft mt-1" onclick="App.go('dashboard')">Về Trang chủ</button></div>`;
      return;
    }

    const s = state.session;
    const isPractice = s.mode === "study";
    const sel = state.answers[String(q.id)] || "";
    const revealed = isPractice && Boolean(sel && q.correct_option_key !== undefined);
    const hasKey = Boolean((q.correct_option_key || "").trim());
    const isCorrect = revealed && hasKey && sel === q.correct_option_key;

    const total = state.questions.length;
    const answeredCount = state.questions.filter((item) => Boolean(state.answers[String(item.id)])).length;
    const unansweredCount = total - answeredCount;
    const flaggedCount = state.flagged.size;

    // Practice Mode live tallies (NEVER computed/shown in Exam Mode!)
    let liveCorrect = 0;
    let liveWrong = 0;
    if (isPractice) {
      state.questions.forEach((item) => {
        const qk = String(item.id);
        if (!state.answers[qk]) return;
        const pr = state.practiceResults[qk];
        if (pr === true || (pr === undefined && item.correct_option_key && state.answers[qk] === item.correct_option_key)) liveCorrect += 1;
        else if (pr === false || (pr === undefined && item.correct_option_key && state.answers[qk] !== item.correct_option_key)) liveWrong += 1;
      });
    }

    let goatMood = "exam";
    if (revealed && hasKey) goatMood = isCorrect ? "happy" : "encourage";

    const modeBadge = isPractice
      ? `<span class="badge badge-sage">📖 PRACTICE MODE — Ôn tập có đáp án ngay</span>`
      : `<span class="badge badge-sky">⏱ EXAM MODE — Mô phỏng thi thật (Ẩn đáp án)</span>`;

    const optsHtml = (q.options || []).map((opt) => {
      let cls = "opt-btn";
      if (revealed && hasKey) {
        if (opt.key === q.correct_option_key) cls += " correct";
        else if (opt.key === sel && sel !== q.correct_option_key) cls += " wrong";
      } else if (sel === opt.key) {
        cls += " selected";
      }
      const optExp = (revealed && q.option_explanations && q.option_explanations[opt.key])
        ? `<div class="text-small mt-1" style="color:inherit;opacity:0.92;">↳ ${API.esc(q.option_explanations[opt.key])}</div>` : "";
      return `
        <button class="${cls}" type="button" aria-pressed="${sel === opt.key ? "true" : "false"}" ${revealed ? "disabled" : ""} onclick="QuizEngine.selectOption(${q.id}, '${opt.key}')">
          <span class="opt-key">${opt.key}</span>
          <div style="flex:1">${API.esc(opt.text)}${optExp}</div>
        </button>`;
    }).join("");

    const explainHtml = revealed ? `
      <div class="explain-box ${hasKey && !isCorrect ? "is-wrong" : ""}">
        <div style="flex-shrink:0">${Mascots.goat(hasKey ? (isCorrect ? "happy" : "encourage") : "reading", 64)}</div>
        <div style="flex:1">
          <div style="font-weight:800;font-size:15px;color:${!hasKey ? "var(--text)" : isCorrect ? "#12632E" : "var(--tet-red-dark)"}">
            ${!hasKey
              ? "Đã ghi nhận lựa chọn (Đề gốc sưu tầm chưa có đáp án chuẩn cho câu này)"
              : isCorrect
                ? `✓ Chính xác! Đáp án đúng là ${q.correct_option_key}`
                : `✕ Chưa đúng! Bạn chọn ${sel} — Đáp án chính xác là ${q.correct_option_key}`}
          </div>
          ${q.explanation ? `<p class="mt-1 mb-1">${API.fmtRich(q.explanation)}</p>` : ""}
          ${q.key_takeaway ? `<div class="badge badge-gold mt-1" style="white-space:normal;text-align:left;padding:6px 10px;">💡 Trọng tâm cần nhớ: ${API.esc(q.key_takeaway)}</div>` : ""}
          <div class="text-small mt-1">📚 <strong>Nguồn:</strong> ${API.esc(q.source_reference || q.chapter_name || "Giáo trình Vi sinh YDS")} ${q.chapter_name ? `• ${API.esc(q.chapter_name)}` : ""}</div>
        </div>
      </div>` : "";

    const navDots = state.questions.map((item, idx) => {
      const { cls, stateLabel } = getNavCellMeta(item, idx, isPractice);
      return `<button type="button" id="qnav-dot-${idx}" class="${cls}" title="Câu ${idx + 1}: ${stateLabel}" aria-label="Câu ${idx + 1}: ${stateLabel}" onclick="QuizEngine.jumpTo(${idx}, true)">${idx + 1}</button>`;
    }).join("");

    const legendHtml = isPractice ? `
      <div class="nav-legend">
        <div class="nav-legend-item"><span class="nav-swatch cur"></span>Đang xem</div>
        <div class="nav-legend-item"><span class="nav-swatch unseen"></span>Chưa làm</div>
        <div class="nav-legend-item"><span class="nav-swatch ok">✓</span>Trả lời đúng</div>
        <div class="nav-legend-item"><span class="nav-swatch bad">✕</span>Trả lời sai</div>
        <div class="nav-legend-item" style="grid-column:1/-1"><span class="nav-swatch flg">⚑</span>Đánh dấu xem lại</div>
      </div>` : `
      <div class="nav-legend">
        <div class="nav-legend-item"><span class="nav-swatch cur"></span>Đang xem</div>
        <div class="nav-legend-item"><span class="nav-swatch unseen"></span>Chưa làm</div>
        <div class="nav-legend-item"><span class="nav-swatch ans"></span>Đã trả lời</div>
        <div class="nav-legend-item"><span class="nav-swatch flg">⚑</span>Đánh dấu xem lại</div>
      </div>`;

    const submitBtnText = isPractice ? "🏁 Hoàn thành & Tổng kết" : "✅ Nộp bài chấm điểm";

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
          ${s.time_limit_sec > 0
            ? `<div class="timer-box ${state.remainingSec <= 120 ? "urgent" : ""}" title="Thời gian còn lại">⏳ <span id="quiz-timer-val">${API.fmtTime(state.remainingSec)}</span></div>`
            : `<div class="timer-box practice-clock" title="Thời gian đã học">⏱ <span id="quiz-timer-val">${API.fmtTime(state.elapsedSec)}</span></div>`}
          <button type="button" class="btn btn-primary btn-sm" onclick="QuizEngine.confirmSubmit()">${isPractice ? "🏁 Tổng kết" : "✅ Nộp bài"}</button>
        </div>
      </div>

      <!-- Mobile Compact Navigator Bar (visible <= 960px) -->
      <div class="qnav-mobile-bar">
        <div style="font-size:13px;font-weight:700">
          Câu <strong>${state.currentIndex + 1}/${total}</strong> • Đã làm ${answeredCount}/${total} ${flaggedCount ? `• ⚑ ${flaggedCount}` : ""}
        </div>
        <button type="button" class="btn btn-soft btn-sm" onclick="QuizEngine.toggleMobileNav(true)">
          📋 Bảng câu hỏi
        </button>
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

      <div id="qnav-drawer-backdrop" class="qnav-drawer-backdrop ${state.mobileNavOpen ? "open" : ""}" onclick="QuizEngine.toggleMobileNav(false)"></div>

      <div class="quiz-layout">
        <!-- LEFT: QUESTION AREA -->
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
              : `<button type="button" class="btn btn-primary" onclick="QuizEngine.confirmSubmit()">${submitBtnText}</button>`
            }
          </div>
        </div>

        <!-- RIGHT: QUESTION NAVIGATOR (Sticky Desktop / Slide-Out Drawer Mobile) -->
        <aside id="qnav-panel" class="qnav-panel ${state.mobileNavOpen ? "open" : ""}" aria-label="QUESTION NAVIGATOR">
          <div class="qnav-head">
            <div>
              <div class="qnav-title">QUESTION NAVIGATOR</div>
              <div class="text-small">${isPractice ? "Chế độ Practice • Chấm tức thì" : "Chế độ Exam • Ẩn đúng/sai"}</div>
            </div>
            <div class="flex gap-sm">
              ${Mascots.goat(goatMood, 42)}
              <button type="button" class="btn btn-ghost btn-sm qnav-close-btn" onclick="QuizEngine.toggleMobileNav(false)" aria-label="Đóng bảng câu hỏi">✕</button>
            </div>
          </div>

          <div class="qnav-stats-grid">
            <div class="qnav-stat"><span>Tổng câu</span><strong>${total}</strong></div>
            <div class="qnav-stat"><span>Đã trả lời</span><strong>${answeredCount}</strong></div>
            <div class="qnav-stat"><span>Chưa làm</span><strong>${unansweredCount}</strong></div>
            <div class="qnav-stat"><span>Đánh dấu ⚑</span><strong>${flaggedCount}</strong></div>
          </div>

          ${isPractice ? `
            <div class="qnav-practice-tally">
              <div class="qnav-tally-pill ok">✓ Đúng: ${liveCorrect}</div>
              <div class="qnav-tally-pill bad">✕ Sai: ${liveWrong}</div>
            </div>` : ""}

          <div class="progress-track" role="progressbar" aria-valuenow="${answeredCount}" aria-valuemin="0" aria-valuemax="${total}">
            <div class="progress-fill" style="width:${Math.round(100 * answeredCount / Math.max(1, total))}%"></div>
          </div>

          <div class="nav-grid" id="qnav-grid">${navDots}</div>
          ${legendHtml}

          <button type="button" class="btn btn-primary mt-2" style="width:100%" onclick="QuizEngine.confirmSubmit()">${submitBtnText}</button>
        </aside>
      </div>`;

    setSaveStatus(state.saveStatus);
    bindSwipeHandlers();
    // Auto-scroll active question cell into view inside tall 50/100-question navigators
    const activeDot = document.getElementById(`qnav-dot-${state.currentIndex}`);
    if (activeDot && typeof activeDot.scrollIntoView === "function") {
      activeDot.scrollIntoView({ block: "nearest", behavior: "auto" });
    }
  }

  async function selectOption(qid, key) {
    state.answers[String(qid)] = key;
    writeLocalDraft();

    if (state.session.mode === "study") {
      setSaveStatus("saving");
      const res = await API.post(`/api/sessions/${state.session.id}/check`, {
        question_id: qid,
        selected_key: key,
        elapsed_sec: state.elapsedSec,
      });
      if (res.ok) {
        setSaveStatus("saved");
        state.practiceResults[String(qid)] = res.data.has_key ? Boolean(res.data.is_correct) : null;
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
      // Exam Mode: update neutral selection immediately & save in background
      renderPlayer(false);
      saveProgress(true);
    }
  }

  function jumpTo(idx, fromNav = false) {
    if (idx < 0 || idx >= state.questions.length) return;
    state.currentIndex = idx;
    if (fromNav && state.mobileNavOpen) {
      state.mobileNavOpen = false;
    }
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
    toggleMobileNav(false);
    const total = state.questions.length;
    const answered = state.questions.filter((q) => Boolean(state.answers[String(q.id)])).length;
    const blank = total - answered;
    const flagged = state.flagged.size;
    const isPractice = state.session?.mode === "study";

    App.openModal(`
      <div style="text-align:center">
        ${Mascots.goat("thinking", 88)}
        <h3 style="margin:8px 0 6px">${isPractice ? "Hoàn thành & Xem bảng tổng kết" : "Xác nhận nộp bài chấm điểm"}</h3>
        <div class="grid grid-3 mt-2 mb-2" style="gap:8px">
          <div style="padding:10px;border-radius:14px;background:var(--sky-soft)">
            <div style="font-size:20px;font-weight:900;color:#135891">${answered}/${total}</div>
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
            ? `Bạn vẫn có thể quay lại rà soát ${blank > 0 ? `<strong>${blank} câu chưa làm</strong>` : ""}${blank > 0 && flagged > 0 ? " và " : ""}${flagged > 0 ? `<strong>${flagged} câu đã đánh dấu</strong>` : ""} trước khi tổng kết.`
            : "Bạn đã hoàn thành đầy đủ tất cả câu hỏi! Sẵn sàng xem biểu đồ kết quả cùng Bé Dê Yê Xinh chứ?"}
        </p>
        <div class="flex-wrap" style="justify-content:center;margin-top:16px">
          ${blank > 0 ? `<button class="btn btn-soft btn-sm" onclick="QuizEngine.jumpToFirst('blank')">🔎 Đến câu chưa làm</button>` : ""}
          ${flagged > 0 ? `<button class="btn btn-gold btn-sm" onclick="QuizEngine.jumpToFirst('flagged')">⚑ Xem câu đánh dấu</button>` : ""}
          <button class="btn btn-ghost btn-sm" onclick="App.closeModal()">Tiếp tục làm bài</button>
          <button class="btn btn-primary" onclick="App.closeModal(); QuizEngine.submitQuiz(false)">✅ Xác nhận ${isPractice ? "Tổng kết" : "Nộp bài"}</button>
        </div>
      </div>`);
  }

  async function submitQuiz(auto = false) {
    if (state.submitting) return;
    state.submitting = true;
    cleanup();
    document.body.classList.remove("focus-mode");

    const root = document.getElementById("page-root");
    root.innerHTML = `<div class="loading-box"><div class="spinner"></div><p>Bé Dê đang chấm điểm và vẽ biểu đồ tổng kết kết quả...</p></div>`;

    const durationSec = state.session.time_limit_sec > 0
      ? Math.max(0, state.session.time_limit_sec - state.remainingSec)
      : state.elapsedSec;

    const res = await API.post(`/api/sessions/${state.session.id}/submit`, {
      answers: state.answers,
      remaining_sec: state.remainingSec,
      duration_sec: durationSec,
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

  function retryCurrentQuiz() {
    if (state.session?.past_exam_id) {
      openPastExamPreview(state.session.past_exam_id);
      return;
    }
    if (state.lastLaunch && state.lastLaunch.endpoint) {
      openModeSelector(state.lastLaunch);
      return;
    }
    const st = state.session?.session_type;
    if (st === "daily_quiz") App.go("daily-quiz");
    else if (st === "antibiotic_quiz") App.go("antibiotics");
    else if (st === "mock_exam") App.go("mock-exam");
    else if (st === "ai_exam") App.go("ai-generator");
    else App.go("practice");
  }

  function scrollToReviewQuestion(idx) {
    let target = document.getElementById(`review-q-${idx}`);
    if (!target) {
      renderResult("all");
      target = document.getElementById(`review-q-${idx}`);
    }
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.style.boxShadow = "0 0 0 3px rgba(217, 59, 78, 0.35)";
      setTimeout(() => { target.style.boxShadow = ""; }, 1400);
    }
  }

  function buildDonutSvg(correct, wrong, blank, pct) {
    const total = Math.max(1, correct + wrong + blank);
    const r = 48;
    const C = 2 * Math.PI * r;
    const lenOk = (correct / total) * C;
    const lenBad = (wrong / total) * C;
    const lenBlank = (blank / total) * C;
    return `
      <div class="result-donut" aria-label="Biểu đồ tỷ lệ đúng ${pct}%">
        <svg width="128" height="128" viewBox="0 0 128 128" style="transform:rotate(-90deg)">
          <circle cx="64" cy="64" r="${r}" fill="none" stroke="#EFEAE4" stroke-width="14" />
          ${lenOk > 0 ? `<circle cx="64" cy="64" r="${r}" fill="none" stroke="#27A554" stroke-width="14" stroke-dasharray="${lenOk} ${C}" stroke-dashoffset="0" />` : ""}
          ${lenBad > 0 ? `<circle cx="64" cy="64" r="${r}" fill="none" stroke="#D93B4E" stroke-width="14" stroke-dasharray="${lenBad} ${C}" stroke-dashoffset="${-lenOk}" />` : ""}
          ${lenBlank > 0 ? `<circle cx="64" cy="64" r="${r}" fill="none" stroke="#CFC4B8" stroke-width="14" stroke-dasharray="${lenBlank} ${C}" stroke-dashoffset="${-(lenOk + lenBad)}" />` : ""}
        </svg>
        <div class="result-donut-label">
          <div class="result-donut-pct">${pct}%</div>
          <div class="result-donut-sub">Tỷ lệ đúng</div>
        </div>
      </div>`;
  }

  function renderResult(filter = "all") {
    const root = document.getElementById("page-root");
    const a = state.attempt;
    const total = Math.max(1, a.total_questions || state.questions.length);
    const mood = a.score_percent >= 70 ? "celebrate" : (a.score_percent >= 50 ? "happy" : "encourage");
    const modeLbl = state.session?.mode === "study" ? "Practice Mode" : "Exam Mode";
    const praise = a.score_percent >= 85
      ? "Xuất sắc! Phong độ thủ khoa Xuân Đinh Mùi 2027! 🧧🎆"
      : a.score_percent >= 65
        ? "Làm tốt lắm! Nhấn trực tiếp vào các ô màu đỏ trên bảng câu hỏi để xem lại lời giải nhé! 🌸"
        : "Đừng nản nhé! Bé Dê đã tự động lưu toàn bộ câu sai vào Sổ Câu Sai để bạn ôn lại siêu nhanh! 💪";

    const resultNavDots = state.questions.map((q, idx) => {
      const sel = state.answers[String(q.id)] || "";
      const key = q.correct_option_key || "";
      let cls = "nav-dot";
      if (sel && key && sel === key) cls += " res-ok";
      else if (sel && key && sel !== key) cls += " res-bad";
      if (state.flagged.has(q.id)) cls += " flagged";
      return `<button type="button" class="${cls}" title="Xem lời giải câu ${idx + 1}" onclick="QuizEngine.scrollToReviewQuestion(${idx})">${idx + 1}</button>`;
    }).join("");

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
        <div id="review-q-${idx}" class="card mb-2" style="border-color:${ok ? "#9EE0BC" : "#F4A9B4"}">
          <div class="flex-between mb-1">
            <div class="flex-wrap" style="gap:6px">
              <span class="badge ${ok ? "badge-sage" : "badge-red"}">Câu ${idx + 1} • ${ok ? "Đúng ✓" : sel ? `Sai (Bạn chọn ${sel})` : "Chưa làm"}</span>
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
          <div class="hero-badge">🎉 TỔNG KẾT BÀI LÀM • ${API.esc(modeLbl)} • ${API.esc(a.title)}</div>
          <h1 class="hero-title">Tỷ lệ đúng: ${a.score_percent}% (${a.score_10} / 10 điểm)</h1>
          <p class="hero-desc">${praise}</p>
          <div class="hero-actions">
            <button type="button" class="btn btn-mint" onclick="QuizEngine.retryCurrentQuiz()">🔁 Làm lại đề</button>
            ${a.wrong_count + a.blank_count > 0 ? `<button type="button" class="btn btn-primary" onclick="App.go('wrong-notebook')">📓 Mở Sổ Câu Hỏi Sai</button>` : ""}
            <button type="button" class="btn btn-soft" onclick="App.go('dashboard')">🏠 Quay về Trang chủ</button>
          </div>
        </div>
        <div class="hero-art">
          ${buildDonutSvg(a.correct_count, a.wrong_count, a.blank_count, a.score_percent)}
          ${Mascots.goat(mood, 108)}
        </div>
      </div>

      <div class="grid grid-4 mb-2">
        <div class="stat-card"><div class="stat-icon mint">✅</div><div><div class="stat-val">${a.correct_count}/${total}</div><div class="stat-label">Số câu đúng (${a.score_percent}%)</div></div></div>
        <div class="stat-card"><div class="stat-icon red">❌</div><div><div class="stat-val">${a.wrong_count}</div><div class="stat-label">Số câu sai</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">⬜</div><div><div class="stat-val">${a.blank_count}</div><div class="stat-label">Số câu chưa làm</div></div></div>
        <div class="stat-card"><div class="stat-icon lav">⏱</div><div><div class="stat-val">${API.fmtTime(a.duration_sec)}</div><div class="stat-label">Thời gian hoàn thành</div></div></div>
      </div>

      <div class="grid grid-2 mb-2">
        <div class="card">
          <div class="flex-between mb-1">
            <h3 style="margin:0">🗺 QUESTION NAVIGATOR — Kết quả từng câu</h3>
            <span class="text-small">Nhấn vào số câu (đặc biệt ô đỏ) để nhảy tới lời giải</span>
          </div>
          <div class="nav-grid" style="grid-template-columns:repeat(auto-fill, minmax(42px, 1fr));max-height:240px">${resultNavDots}</div>
          <div class="nav-legend">
            <div class="nav-legend-item"><span class="nav-swatch ok">✓</span>Trả lời đúng (${a.correct_count})</div>
            <div class="nav-legend-item"><span class="nav-swatch bad">✕</span>Trả lời sai (${a.wrong_count})</div>
            <div class="nav-legend-item"><span class="nav-swatch unseen"></span>Chưa làm (${a.blank_count})</div>
            <div class="nav-legend-item"><span class="nav-swatch flg">⚑</span>Đánh dấu (${state.flagged.size})</div>
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 12px">📊 Phân tích năng lực theo Chương</h3>
          ${breakdownRows || "<p class='text-muted'>Không có dữ liệu phân chương.</p>"}
          ${(a.weak_topics && a.weak_topics.length) ? `
            <div class="mt-2" style="padding-top:10px;border-top:1px dashed var(--border)">
              <strong style="font-size:13px;color:var(--tet-red-dark)">🎯 Chủ đề nên ôn lại ngay:</strong>
              ${a.weak_topics.map((w) => `
                <div class="flex-between mt-1" style="padding:7px 10px;background:#FFF5F6;border-radius:10px;border:1px solid #F6BCC5">
                  <span style="font-size:12.5px"><strong>${API.esc(w.name)}</strong> (${w.percent}%)</span>
                  ${w.chapter_id ? `<button class="btn btn-sm btn-primary" onclick="PagesCore.quickPracticeChapter(${w.chapter_id}, 'study')">Ôn ngay</button>` : ""}
                </div>`).join("")}
            </div>` : `<div class="badge badge-sage mt-2">🌸 Bạn đạt ≥ 70% ở tất cả các chương!</div>`}
        </div>
      </div>

      <div class="flex-between mb-2">
        <h2 style="margin:0">📝 Chi tiết đáp án & Giải thích từng câu</h2>
        <div class="tabs" style="margin:0">
          <button class="tab-btn ${filter === "all" ? "active" : ""}" onclick="QuizEngine.renderResult('all')">Tất cả (${state.questions.length})</button>
          <button class="tab-btn ${filter === "wrong" ? "active" : ""}" onclick="QuizEngine.renderResult('wrong')">Sai / Chưa làm (${a.wrong_count + a.blank_count})</button>
          <button class="tab-btn ${filter === "correct" ? "active" : ""}" onclick="QuizEngine.renderResult('correct')">Đúng (${a.correct_count})</button>
          ${state.flagged.size ? `<button class="tab-btn ${filter === "flagged" ? "active" : ""}" onclick="QuizEngine.renderResult('flagged')">⚑ Đánh dấu (${state.flagged.size})</button>` : ""}
        </div>
      </div>
      ${reviewCards || "<div class='empty-state'><p class='text-muted'>Không có câu hỏi nào trong mục lọc này.</p></div>"}`;
  }

  return {
    openModeSelector, launchPending, openPastExamPreview,
    openSession, selectOption, jumpTo, jumpToFirst,
    toggleFlag, toggleKeyboard, toggleMobileNav,
    exitSession, confirmSubmit, submitQuiz,
    retryCurrentQuiz, scrollToReviewQuestion, renderResult, cleanup,
  };
})();
