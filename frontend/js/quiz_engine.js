/**
 * YÊ XINH Unified Quiz & Exam Engine — Clean Minimal Edition
 * - Two-Card Mode Selector (Practice Mode vs Exam Mode)
 * - Sticky Right QUESTION NAVIGATOR (Desktop) + Auto-Collapse Drawer (Mobile)
 * - Practice Mode: Instant Green (✓) / Red (✕) + Full Explanations
 * - Exam Mode: Zero answer leakage + Neutral Blue Navigator until submission
 * - Keyboard Navigation (←, →, A–E, F, Enter) + Mobile Swipe + Offline Draft Sync + Donut Result Chart
 */
window.QuizEngine = (() => {
  const KBD_PREF_KEY = "yexinh_kbd_enabled";

  let state = {
    session: null,
    questions: [],
    answers: {},
    practiceResults: {},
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

  function draftKey(sid) { return `yexinh_sess_draft_${sid}`; }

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
    try { const raw = localStorage.getItem(draftKey(sid)); return raw ? JSON.parse(raw) : null; }
    catch (_) { return null; }
  }

  function clearLocalDraft(sid) {
    try { localStorage.removeItem(draftKey(sid)); } catch (_) {}
  }

  function setSaveStatus(status) {
    state.saveStatus = status;
    const el = document.getElementById("quiz-save-pill");
    if (!el) return;
    const map = {
      saving: ["saving", "⏳ Lưu..."],
      saved: ["saved", "✓ Đã lưu"],
      unsynced: ["unsynced", "⚠ Lưu tạm"],
      error: ["error", "✕ Lỗi lưu"],
    };
    const [cls, txt] = map[status] || map.saved;
    el.className = `save-pill ${cls}`;
    el.textContent = txt;
  }

  function cleanup() {
    if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
    if (state.saveTimerId) { clearInterval(state.saveTimerId); state.saveTimerId = null; }
    if (state.keydownBound) { window.removeEventListener("keydown", state.keydownBound); state.keydownBound = null; }
    if (state.onlineBound) { window.removeEventListener("online", state.onlineBound); state.onlineBound = null; }
    state.mobileNavOpen = false;
  }

  /* ================= CLEAN TWO-CARD MODE SELECTOR ================= */
  function buildTwoModeCardsHtml(practiceAction, examAction, examTimeNote = "Đếm ngược") {
    return `
      <div class="mode-picker-grid">
        <div class="mode-card practice">
          <div>
            <div class="flex-between">
              <span class="badge badge-sage">Học & Ghi nhớ</span>
              <span style="font-size:22px">📖</span>
            </div>
            <div class="mode-card-title">Practice Mode</div>
            <ul class="mode-card-list">
              <li><span>✓</span><span>Xem đáp án & giải thích ngay</span></li>
              <li><span>🟢</span><span>Ô câu hỏi hiện Xanh / Đỏ tức thì</span></li>
              <li><span>∞</span><span>Không giới hạn thời gian</span></li>
            </ul>
          </div>
          <button type="button" class="btn btn-mint btn-lg" style="width:100%" onclick="${practiceAction}">
            Bắt đầu Practice Mode →
          </button>
        </div>

        <div class="mode-card exam">
          <div>
            <div class="flex-between">
              <span class="badge badge-sky">Thi thật</span>
              <span style="font-size:22px">⏱</span>
            </div>
            <div class="mode-card-title">Exam Mode</div>
            <ul class="mode-card-list">
              <li><span>🔒</span><span>Ẩn đáp án trong lúc làm</span></li>
              <li><span>⏳</span><span>${API.esc(examTimeNote)}</span></li>
              <li><span>📊</span><span>Chấm điểm & xem lời giải sau khi nộp</span></li>
            </ul>
          </div>
          <button type="button" class="btn btn-primary btn-lg" style="width:100%" onclick="${examAction}">
            Bắt đầu Exam Mode →
          </button>
        </div>
      </div>`;
  }

  function openModeSelector(cfg) {
    cleanup();
    state.pendingLaunch = cfg;
    state.lastLaunch = cfg;
    const root = document.getElementById("page-root");
    document.getElementById("topbar-breadcrumb").textContent = cfg.title || "Chọn chế độ";

    root.innerHTML = `
      <div class="page-head">
        <div>
          <div class="flex-wrap mb-1" style="gap:6px">
            <button type="button" class="btn btn-ghost btn-sm" onclick="App.go('${API.esc(cfg.backRoute || "dashboard")}')">← Quay lại</button>
            ${cfg.countLabel ? `<span class="badge badge-mint">${API.esc(cfg.countLabel)}</span>` : ""}
            ${cfg.timeLabel ? `<span class="badge badge-gold">⏳ ${API.esc(cfg.timeLabel)}</span>` : ""}
          </div>
          <h1 class="page-title">${API.esc(cfg.title || "Chọn chế độ học")}</h1>
        </div>
        ${Mascots.goat("exam", 66)}
      </div>

      ${buildTwoModeCardsHtml(
        "QuizEngine.launchPending('study')",
        "QuizEngine.launchPending('exam')",
        cfg.timeLabel ? `Đếm ngược ${cfg.timeLabel}` : "Đồng hồ đếm ngược"
      )}`;
  }

  async function launchPending(mode) {
    const cfg = state.pendingLaunch;
    if (!cfg) return;
    const root = document.getElementById("page-root");
    root.innerHTML = `<div class="loading-box"><div class="spinner"></div><p class="text-small">Đang tải bộ câu hỏi...</p></div>`;

    const payload = { ...(cfg.payload || {}), mode };
    const res = await API.post(cfg.endpoint, payload);
    if (!res.ok) {
      API.toast(res.data.error || "Không tạo được phiên làm bài", "err");
      openModeSelector(cfg);
      return;
    }
    openSession(res.data.session_id);
  }

  /* ================= PAST EXAM PRE-START ================= */
  async function openPastExamPreview(peId) {
    cleanup();
    const root = document.getElementById("page-root");
    root.innerHTML = API.renderSkeleton();
    const res = await API.get(`/api/past-exams/${peId}/preview`);
    if (!res.ok) {
      root.innerHTML = API.renderError(res.data.error || "Không tải được đề thi.", `QuizEngine.openPastExamPreview(${peId})`);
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
    document.getElementById("topbar-breadcrumb").textContent = ex.title;

    root.innerHTML = `
      <div class="page-head">
        <div>
          <div class="flex-wrap mb-1" style="gap:6px">
            <button type="button" class="btn btn-ghost btn-sm" onclick="App.go('past-exams')">← Đề các năm</button>
            <span class="badge badge-mint">${ex.year}</span>
            <span class="badge badge-red">${ex.total_questions} câu</span>
            <span class="badge badge-gold">⏳ ${ex.time_limit_min}p</span>
            ${attempts.length ? `<span class="badge badge-sage">★ ${Math.max(...attempts.map((a) => a.score_10))}/10</span>` : ""}
          </div>
          <h1 class="page-title">${API.esc(ex.title)}</h1>
        </div>
        <div class="flex gap-sm">
          ${active ? `<button type="button" class="btn btn-gold btn-sm" onclick="QuizEngine.openSession(${active.id})">⚡ Tiếp tục (${active.answered}/${ex.total_questions})</button>` : ""}
          ${Mascots.goat("exam", 62)}
        </div>
      </div>

      ${buildTwoModeCardsHtml(
        `PagesCore.startPastExam(${ex.id}, true, 'study')`,
        `PagesCore.startPastExam(${ex.id}, true, 'exam')`,
        `Đếm ngược ${ex.time_limit_min} phút`
      )}

      ${chaps.length || attempts.length ? `
        <div class="grid grid-2 mt-3">
          ${chaps.length ? `
            <div class="card">
              <h3 class="section-title mb-2">Phân bố chương</h3>
              <div class="flex-wrap" style="gap:7px">
                ${chaps.map((c) => `<span class="badge badge-sky">${API.esc(c.chapter_name)}: ${c.cnt}</span>`).join("")}
              </div>
            </div>` : ""}
          ${attempts.length ? `
            <div class="card">
              <h3 class="section-title mb-2">Lịch sử (${attempts.length} lần)</h3>
              <div class="table-wrap">
                <table class="yx-table">
                  <thead><tr><th>Lần</th><th>Điểm</th><th>Đúng</th><th>Ngày</th></tr></thead>
                  <tbody>
                    ${attempts.slice(0, 5).map((a, idx) => `
                      <tr style="cursor:pointer" onclick="QuizEngine.openSession(${a.session_id})">
                        <td>#${attempts.length - idx}</td>
                        <td><span class="badge ${a.score_percent >= 70 ? "badge-sage" : "badge-red"}">${a.score_10}/10</span></td>
                        <td>${a.correct_count}/${a.total_questions}</td>
                        <td class="text-small">${API.esc((a.completed_at || "").slice(5, 16))}</td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>` : ""}
        </div>` : ""}`;
  }

  /* ================= OPEN ACTIVE OR SUBMITTED SESSION ================= */
  async function openSession(sessionId) {
    cleanup();
    const root = document.getElementById("page-root");
    root.innerHTML = `<div class="loading-box"><div class="spinner"></div><p class="text-small">Đang mở bài...</p></div>`;
    const res = await API.get(`/api/sessions/${sessionId}`);
    if (!res.ok) {
      root.innerHTML = API.renderError(res.data.error || "Không mở được phiên làm bài.", `QuizEngine.openSession(${sessionId})`);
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

    if (state.session.status === "in_progress") {
      const draft = readLocalDraft(sessionId);
      if (draft && draft.answers) {
        const draftCount = Object.keys(draft.answers).filter((k) => draft.answers[k]).length;
        const serverCount = Object.keys(state.answers).filter((k) => state.answers[k]).length;
        if (draftCount > serverCount) {
          state.answers = { ...state.answers, ...draft.answers };
          if (Array.isArray(draft.flagged)) draft.flagged.forEach((id) => state.flagged.add(id));
          if (draft.elapsed_sec > state.elapsedSec) state.elapsedSec = draft.elapsed_sec;
          API.toast("Đã khôi phục đáp án lưu tạm!", "info");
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

    document.body.classList.toggle("focus-mode", state.session.mode === "exam");
    bindKeyboardAndOnline();
    startTimers();
    renderPlayer(false);
  }

  function bindKeyboardAndOnline() {
    state.keydownBound = (e) => {
      if (!state.session || state.session.status !== "in_progress") return;
      if (e.key === "Escape" && state.mobileNavOpen) { toggleMobileNav(false); return; }
      if (!state.kbdEnabled || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;

      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || document.activeElement?.isContentEditable) return;
      if (!document.getElementById("modal-root")?.classList.contains("hidden")) return;
      if (!document.getElementById("lightbox-root")?.classList.contains("hidden")) return;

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
        if ((q.options || []).some((o) => o.key === up)) {
          e.preventDefault();
          selectOption(q.id, up);
        }
      } else if (key === "f" || key === "F") {
        const q = state.questions[state.currentIndex];
        if (q) { e.preventDefault(); toggleFlag(q.id); }
      } else if (key === "Enter" && tag !== "button") {
        const q = state.questions[state.currentIndex];
        if (q && state.answers[String(q.id)] && state.currentIndex < state.questions.length - 1) {
          e.preventDefault();
          jumpTo(state.currentIndex + 1);
        }
      }
    };
    window.addEventListener("keydown", state.keydownBound);

    state.onlineBound = () => {
      if (state.saveStatus === "unsynced" || state.saveStatus === "error") saveProgress(true);
    };
    window.addEventListener("online", state.onlineBound);
  }

  function toggleKeyboard() {
    state.kbdEnabled = !state.kbdEnabled;
    try { localStorage.setItem(KBD_PREF_KEY, state.kbdEnabled ? "1" : "0"); } catch (_) {}
    API.toast(state.kbdEnabled ? "Phím tắt: Bật" : "Phím tắt: Tắt", "info");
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
            API.toast("Hết giờ! Đang tự động nộp bài.", "info");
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
      if (!silent) API.toast("Đã lưu tiến độ!", "ok");
    } else if (res.networkError) {
      setSaveStatus("unsynced");
    } else {
      setSaveStatus("error");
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
      if (isOk) { cls += " res-ok"; stateLabel = "Đúng"; }
      else if (isBad) { cls += " res-bad"; stateLabel = "Sai"; }
      else { cls += " answered"; stateLabel = "Đã chọn"; }
    } else if (ans) {
      cls += " answered";
      stateLabel = "Đã trả lời";
    }
    if (isFlagged) { cls += " flagged"; stateLabel += " • Đánh dấu"; }
    if (isCurrent) { cls += " current"; stateLabel += " (Đang xem)"; }
    return { cls, stateLabel };
  }

  function renderPlayer(animate = true) {
    const root = document.getElementById("page-root");
    const q = state.questions[state.currentIndex];
    if (!q) {
      root.innerHTML = `<div class="empty-state">${Mascots.goat("thinking", 76)}<h3>Chưa có câu hỏi</h3><button class="btn btn-soft mt-1" onclick="App.go('dashboard')">Trang chủ</button></div>`;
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
    const flaggedCount = state.flagged.size;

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

    const optsHtml = (q.options || []).map((opt) => {
      let cls = "opt-btn";
      if (revealed && hasKey) {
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
      <div class="explain-box ${hasKey && !isCorrect ? "is-wrong" : ""}">
        <div style="flex-shrink:0">${Mascots.goat(hasKey ? (isCorrect ? "happy" : "encourage") : "reading", 52)}</div>
        <div style="flex:1">
          <div style="font-weight:700;font-size:14.5px;color:${!hasKey ? "var(--text)" : isCorrect ? "#12632E" : "var(--tet-red-dark)"}">
            ${!hasKey
              ? "Đã ghi nhận (Đề gốc chưa có đáp án)"
              : isCorrect
                ? `✓ Chính xác — Đáp án ${q.correct_option_key}`
                : `✕ Chưa đúng — Đáp án đúng là ${q.correct_option_key}`}
          </div>
          ${q.explanation ? `<p class="mt-1 mb-1" style="font-size:13.8px">${API.fmtRich(q.explanation)}</p>` : ""}
          ${q.key_takeaway ? `<div class="badge badge-gold mt-1" style="white-space:normal;text-align:left;padding:5px 10px;">💡 ${API.esc(q.key_takeaway)}</div>` : ""}
          <div class="text-small mt-1">📚 ${API.esc(q.source_reference || q.chapter_name || "Giáo trình Vi sinh YDS")}</div>
        </div>
      </div>` : "";

    const navDots = state.questions.map((item, idx) => {
      const { cls, stateLabel } = getNavCellMeta(item, idx, isPractice);
      return `<button type="button" id="qnav-dot-${idx}" class="${cls}" title="Câu ${idx + 1}: ${stateLabel}" aria-label="Câu ${idx + 1}: ${stateLabel}" onclick="QuizEngine.jumpTo(${idx}, true)">${idx + 1}</button>`;
    }).join("");

    const legendHtml = isPractice ? `
      <div class="nav-legend">
        <span class="nav-legend-item"><span class="nav-swatch cur"></span>Đang xem</span>
        <span class="nav-legend-item"><span class="nav-swatch ok">✓</span>Đúng</span>
        <span class="nav-legend-item"><span class="nav-swatch bad">✕</span>Sai</span>
        <span class="nav-legend-item"><span class="nav-swatch flg">⚑</span>Đánh dấu</span>
      </div>` : `
      <div class="nav-legend">
        <span class="nav-legend-item"><span class="nav-swatch cur"></span>Đang xem</span>
        <span class="nav-legend-item"><span class="nav-swatch ans"></span>Đã làm</span>
        <span class="nav-legend-item"><span class="nav-swatch unseen"></span>Chưa</span>
        <span class="nav-legend-item"><span class="nav-swatch flg">⚑</span>Đánh dấu</span>
      </div>`;

    const submitBtnText = isPractice ? "🏁 Tổng kết" : "✅ Nộp bài";

    root.innerHTML = `
      <div class="quiz-header-bar">
        <div class="flex gap-sm" style="min-width:0">
          <button type="button" class="btn btn-ghost btn-sm" onclick="QuizEngine.exitSession()">← Thoát</button>
          <span style="font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${API.esc(s.title)}</span>
          <span class="badge ${isPractice ? "badge-sage" : "badge-sky"}">${isPractice ? "Practice" : "Exam"}</span>
        </div>
        <div class="flex-wrap" style="gap:8px">
          <span id="quiz-save-pill" class="save-pill saved">✓ Đã lưu</span>
          <button type="button" class="btn btn-ghost btn-sm" title="Bật/tắt phím tắt" onclick="QuizEngine.toggleKeyboard()" style="padding:5px 9px;min-height:30px">⌨ ${state.kbdEnabled ? "ON" : "OFF"}</button>
          ${s.time_limit_sec > 0
            ? `<div class="timer-box ${state.remainingSec <= 120 ? "urgent" : ""}">⏳ <span id="quiz-timer-val">${API.fmtTime(state.remainingSec)}</span></div>`
            : `<div class="timer-box practice-clock">⏱ <span id="quiz-timer-val">${API.fmtTime(state.elapsedSec)}</span></div>`}
          <button type="button" class="btn btn-primary btn-sm" onclick="QuizEngine.confirmSubmit()">${submitBtnText}</button>
        </div>
      </div>

      <div class="qnav-mobile-bar">
        <span style="font-size:13px;font-weight:600">Câu <strong>${state.currentIndex + 1}/${total}</strong> · ${answeredCount} đã làm ${flaggedCount ? `· ⚑ ${flaggedCount}` : ""}</span>
        <button type="button" class="btn btn-soft btn-sm" onclick="QuizEngine.toggleMobileNav(true)">📋 Câu hỏi</button>
      </div>

      <div id="qnav-drawer-backdrop" class="qnav-drawer-backdrop ${state.mobileNavOpen ? "open" : ""}" onclick="QuizEngine.toggleMobileNav(false)"></div>

      <div class="quiz-layout">
        <!-- LEFT: QUESTION AREA -->
        <div>
          <div id="quiz-q-card" class="q-card ${animate ? "q-anim" : ""}">
            <div class="flex-between">
              <div class="flex-wrap" style="gap:6px">
                <span class="badge badge-red">Câu ${state.currentIndex + 1}/${total}</span>
                ${API.diffBadge(q.difficulty)}
                ${q.source_year ? `<span class="badge badge-gray">${q.source_year}</span>` : ""}
              </div>
              <button type="button" class="btn btn-sm ${state.flagged.has(q.id) ? "btn-gold" : "btn-ghost"}" onclick="QuizEngine.toggleFlag(${q.id})">
                ${state.flagged.has(q.id) ? "⚑ Đã đánh dấu" : "⚐ Đánh dấu"}
              </button>
            </div>

            <div class="q-stem">${API.fmtRich(q.stem)}</div>
            ${q.image_url ? `
              <div class="q-img-wrap">
                <img src="${API.esc(q.image_url)}" alt="Hình câu ${state.currentIndex + 1}" class="q-img" loading="lazy"
                     onclick="App.openLightbox('${API.esc(q.image_url)}', 'Câu ${state.currentIndex + 1}')" />
              </div>` : ""}

            <div class="opt-list">${optsHtml}</div>
            ${explainHtml}

            <div class="quiz-footer-nav">
              <button type="button" class="btn btn-soft" ${state.currentIndex === 0 ? "disabled" : ""} onclick="QuizEngine.jumpTo(${state.currentIndex - 1})">← Trước</button>
              <span class="text-small">${state.currentIndex + 1} / ${total}</span>
              ${state.currentIndex < total - 1
                ? `<button type="button" class="btn btn-mint" onclick="QuizEngine.jumpTo(${state.currentIndex + 1})">Tiếp theo →</button>`
                : `<button type="button" class="btn btn-primary" onclick="QuizEngine.confirmSubmit()">${submitBtnText}</button>`}
            </div>
          </div>

          <div class="kbd-subtle">
            <span><span class="kbd-key">←</span> <span class="kbd-key">→</span> chuyển câu</span>
            <span><span class="kbd-key">A–D</span> chọn đáp án</span>
            <span><span class="kbd-key">F</span> đánh dấu</span>
          </div>
        </div>

        <!-- RIGHT: QUESTION NAVIGATOR -->
        <aside id="qnav-panel" class="qnav-panel ${state.mobileNavOpen ? "open" : ""}" aria-label="QUESTION NAVIGATOR">
          <div class="qnav-head">
            <span class="qnav-title">QUESTION NAVIGATOR</span>
            <div class="flex gap-sm">
              ${Mascots.goat(goatMood, 34)}
              <button type="button" class="btn btn-ghost btn-sm qnav-close-btn" onclick="QuizEngine.toggleMobileNav(false)" aria-label="Đóng">✕</button>
            </div>
          </div>

          <div class="qnav-mini-stats">
            <span>Đã làm <strong>${answeredCount}/${total}</strong></span>
            <span>${flaggedCount ? `⚑ ${flaggedCount}` : `Còn ${total - answeredCount}`}</span>
          </div>

          ${isPractice ? `
            <div class="qnav-practice-tally">
              <div class="qnav-tally-pill ok">✓ ${liveCorrect}</div>
              <div class="qnav-tally-pill bad">✕ ${liveWrong}</div>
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
      renderPlayer(false);
      saveProgress(true);
    }
  }

  function jumpTo(idx, fromNav = false) {
    if (idx < 0 || idx >= state.questions.length) return;
    state.currentIndex = idx;
    if (fromNav && state.mobileNavOpen) state.mobileNavOpen = false;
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
    const idx = state.questions.findIndex((q) => (kind === "blank" ? !state.answers[String(q.id)] : state.flagged.has(q.id)));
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
        ${Mascots.goat("thinking", 76)}
        <h3 style="margin:8px 0 12px">${isPractice ? "Xem bảng tổng kết?" : "Xác nhận nộp bài?"}</h3>
        <div class="grid grid-3 mb-2" style="gap:8px">
          <div style="padding:10px;border-radius:12px;background:var(--sky-soft)"><div style="font-size:19px;font-weight:900;color:#135891">${answered}/${total}</div><div class="text-small">Đã làm</div></div>
          <div style="padding:10px;border-radius:12px;background:${blank > 0 ? "var(--tet-red-soft)" : "var(--sage-soft)"}"><div style="font-size:19px;font-weight:900;color:${blank > 0 ? "var(--tet-red-dark)" : "#1A6E35"}">${blank}</div><div class="text-small">Chưa làm</div></div>
          <div style="padding:10px;border-radius:12px;background:${flagged > 0 ? "var(--mai-soft)" : "#F5F0EB"}"><div style="font-size:19px;font-weight:900;color:${flagged > 0 ? "var(--mai-text)" : "var(--text-2)"}">${flagged}</div><div class="text-small">Đánh dấu</div></div>
        </div>
        <div class="flex-wrap" style="justify-content:center;margin-top:16px">
          ${blank > 0 ? `<button class="btn btn-soft btn-sm" onclick="QuizEngine.jumpToFirst('blank')">Đến câu trống</button>` : ""}
          ${flagged > 0 ? `<button class="btn btn-gold btn-sm" onclick="QuizEngine.jumpToFirst('flagged')">Câu đánh dấu</button>` : ""}
          <button class="btn btn-ghost btn-sm" onclick="App.closeModal()">Làm tiếp</button>
          <button class="btn btn-primary" onclick="App.closeModal(); QuizEngine.submitQuiz(false)">${isPractice ? "Tổng kết" : "Nộp bài"}</button>
        </div>
      </div>`);
  }

  async function submitQuiz(auto = false) {
    if (state.submitting) return;
    state.submitting = true;
    cleanup();
    document.body.classList.remove("focus-mode");

    const root = document.getElementById("page-root");
    root.innerHTML = `<div class="loading-box"><div class="spinner"></div><p class="text-small">Đang chấm điểm...</p></div>`;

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
    if (state.session?.past_exam_id) { openPastExamPreview(state.session.past_exam_id); return; }
    if (state.lastLaunch && state.lastLaunch.endpoint) { openModeSelector(state.lastLaunch); return; }
    const st = state.session?.session_type;
    if (st === "daily_quiz") App.go("daily-quiz");
    else if (st === "antibiotic_quiz") App.go("antibiotics");
    else if (st === "mock_exam") App.go("mock-exam");
    else App.go("practice");
  }

  function scrollToReviewQuestion(idx) {
    let target = document.getElementById(`review-q-${idx}`);
    if (!target) { renderResult("all"); target = document.getElementById(`review-q-${idx}`); }
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.style.boxShadow = "0 0 0 3px rgba(217, 59, 78, 0.3)";
      setTimeout(() => { target.style.boxShadow = ""; }, 1200);
    }
  }

  function buildDonutSvg(correct, wrong, blank, pct) {
    const total = Math.max(1, correct + wrong + blank);
    const r = 44;
    const C = 2 * Math.PI * r;
    const lenOk = (correct / total) * C;
    const lenBad = (wrong / total) * C;
    const lenBlank = (blank / total) * C;
    return `
      <div class="result-donut" aria-label="Tỷ lệ đúng ${pct}%">
        <svg width="118" height="118" viewBox="0 0 118 118" style="transform:rotate(-90deg)">
          <circle cx="59" cy="59" r="${r}" fill="none" stroke="#EFEAE4" stroke-width="12" />
          ${lenOk > 0 ? `<circle cx="59" cy="59" r="${r}" fill="none" stroke="#27A554" stroke-width="12" stroke-dasharray="${lenOk} ${C}" stroke-dashoffset="0" />` : ""}
          ${lenBad > 0 ? `<circle cx="59" cy="59" r="${r}" fill="none" stroke="#D93B4E" stroke-width="12" stroke-dasharray="${lenBad} ${C}" stroke-dashoffset="${-lenOk}" />` : ""}
          ${lenBlank > 0 ? `<circle cx="59" cy="59" r="${r}" fill="none" stroke="#CFC4B8" stroke-width="12" stroke-dasharray="${lenBlank} ${C}" stroke-dashoffset="${-(lenOk + lenBad)}" />` : ""}
        </svg>
        <div class="result-donut-label">
          <div class="result-donut-pct">${pct}%</div>
          <div class="result-donut-sub">Đúng</div>
        </div>
      </div>`;
  }

  function renderResult(filter = "all") {
    const root = document.getElementById("page-root");
    const a = state.attempt;
    const total = Math.max(1, a.total_questions || state.questions.length);
    const mood = a.score_percent >= 70 ? "celebrate" : (a.score_percent >= 50 ? "happy" : "encourage");
    const modeLbl = state.session?.mode === "study" ? "Practice" : "Exam";

    const resultNavDots = state.questions.map((q, idx) => {
      const sel = state.answers[String(q.id)] || "";
      const key = q.correct_option_key || "";
      let cls = "nav-dot";
      if (sel && key && sel === key) cls += " res-ok";
      else if (sel && key && sel !== key) cls += " res-bad";
      if (state.flagged.has(q.id)) cls += " flagged";
      return `<button type="button" class="${cls}" title="Câu ${idx + 1}" onclick="QuizEngine.scrollToReviewQuestion(${idx})">${idx + 1}</button>`;
    }).join("");

    const breakdownRows = Object.entries(a.chapter_breakdown || {}).map(([name, st]) => `
      <div class="bar-chart-row">
        <div style="font-weight:600;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${API.esc(name)}</div>
        <div class="progress-track"><div class="progress-fill ${st.percent < 60 ? "red" : st.percent < 80 ? "gold" : ""}" style="width:${st.percent}%"></div></div>
        <div style="font-weight:700;text-align:right;font-size:12.5px">${st.correct}/${st.total} (${st.percent}%)</div>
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
        <div id="review-q-${idx}" class="card mb-2" style="border-color:${ok ? "#A8E4C0" : "#F4B3BD"}">
          <div class="flex-between mb-1">
            <div class="flex-wrap" style="gap:6px">
              <span class="badge ${ok ? "badge-sage" : "badge-red"}">Câu ${idx + 1} · ${ok ? "Đúng ✓" : sel ? `Chọn ${sel}` : "Bỏ trống"}</span>
              ${state.flagged.has(q.id) ? `<span class="badge badge-gold">⚑</span>` : ""}
              ${API.diffBadge(q.difficulty)}
            </div>
            <span class="text-small">Đáp án: <strong>${q.correct_option_key || "—"}</strong></span>
          </div>
          <div style="font-weight:600;margin:8px 0 10px">${API.fmtRich(q.stem)}</div>
          ${q.image_url ? `<img src="${API.esc(q.image_url)}" alt="Hình minh họa" class="q-img" loading="lazy" style="max-height:190px" onclick="App.openLightbox('${API.esc(q.image_url)}', 'Câu ${idx + 1}')" />` : ""}
          <div class="opt-list" style="gap:6px">${opts}</div>
          ${q.explanation || q.key_takeaway ? `
            <div class="mt-2" style="background:var(--surface-tint);padding:10px 14px;border-radius:12px;font-size:13px;">
              ${q.explanation ? `<div>${API.fmtRich(q.explanation)}</div>` : ""}
              ${q.key_takeaway ? `<div class="mt-1" style="color:var(--mint-dark)"><strong>💡 ${API.esc(q.key_takeaway)}</strong></div>` : ""}
              <div class="text-small mt-1">📚 ${API.esc(q.source_reference || "Giáo trình Vi sinh YDS")}</div>
            </div>` : ""}
        </div>`;
    }).join("");

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="flex-wrap mb-1" style="gap:6px">
            <span class="badge badge-mint">${modeLbl}</span>
            <span class="text-small">${API.esc(a.title)}</span>
          </div>
          <h1 class="hero-title">${a.score_10} / 10 điểm · ${a.score_percent}%</h1>
          <div class="hero-actions mt-2">
            <button type="button" class="btn btn-mint" onclick="QuizEngine.retryCurrentQuiz()">🔁 Làm lại</button>
            ${a.wrong_count + a.blank_count > 0 ? `<button type="button" class="btn btn-primary" onclick="App.go('wrong-notebook')">📓 Sổ câu sai</button>` : ""}
            <button type="button" class="btn btn-soft" onclick="App.go('dashboard')">🏠 Trang chủ</button>
          </div>
        </div>
        <div class="hero-art">
          ${buildDonutSvg(a.correct_count, a.wrong_count, a.blank_count, a.score_percent)}
          ${Mascots.goat(mood, 94)}
        </div>
      </div>

      <div class="grid grid-4 mb-2">
        <div class="stat-card"><div class="stat-icon mint">✓</div><div><div class="stat-val">${a.correct_count}/${total}</div><div class="stat-label">Đúng</div></div></div>
        <div class="stat-card"><div class="stat-icon red">✕</div><div><div class="stat-val">${a.wrong_count}</div><div class="stat-label">Sai</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">⬜</div><div><div class="stat-val">${a.blank_count}</div><div class="stat-label">Bỏ trống</div></div></div>
        <div class="stat-card"><div class="stat-icon lav">⏱</div><div><div class="stat-val">${API.fmtTime(a.duration_sec)}</div><div class="stat-label">Thời gian</div></div></div>
      </div>

      <div class="grid grid-2 mb-3">
        <div class="card">
          <h3 class="section-title mb-2">Bảng câu hỏi</h3>
          <div class="nav-grid" style="grid-template-columns:repeat(auto-fill, minmax(40px, 1fr));max-height:220px">${resultNavDots}</div>
        </div>

        <div class="card">
          <h3 class="section-title mb-2">Theo chương</h3>
          ${breakdownRows || "<p class='text-small'>Không có dữ liệu.</p>"}
          ${(a.weak_topics && a.weak_topics.length) ? `
            <div class="flex-wrap mt-2" style="gap:6px">
              ${a.weak_topics.map((w) => w.chapter_id ? `<button class="btn btn-sm btn-danger" onclick="PagesCore.quickPracticeChapter(${w.chapter_id})">Ôn ${API.esc(w.name.split(':')[0])} (${w.percent}%)</button>` : "").join("")}
            </div>` : ""}
        </div>
      </div>

      <div class="flex-between mb-2">
        <h3 class="section-title">Lời giải chi tiết</h3>
        <div class="tabs" style="margin:0">
          <button class="tab-btn ${filter === "all" ? "active" : ""}" onclick="QuizEngine.renderResult('all')">Tất cả (${state.questions.length})</button>
          <button class="tab-btn ${filter === "wrong" ? "active" : ""}" onclick="QuizEngine.renderResult('wrong')">Sai (${a.wrong_count + a.blank_count})</button>
          <button class="tab-btn ${filter === "correct" ? "active" : ""}" onclick="QuizEngine.renderResult('correct')">Đúng (${a.correct_count})</button>
          ${state.flagged.size ? `<button class="tab-btn ${filter === "flagged" ? "active" : ""}" onclick="QuizEngine.renderResult('flagged')">⚑ (${state.flagged.size})</button>` : ""}
        </div>
      </div>
      ${reviewCards || "<div class='empty-state'><p class='text-small'>Không có câu hỏi nào.</p></div>"}`;
  }

  return {
    openModeSelector, launchPending, openPastExamPreview,
    openSession, selectOption, jumpTo, jumpToFirst,
    toggleFlag, toggleKeyboard, toggleMobileNav,
    exitSession, confirmSubmit, submitQuiz,
    retryCurrentQuiz, scrollToReviewQuestion, renderResult, cleanup,
  };
})();
