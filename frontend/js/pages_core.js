/**
 * YÊ XINH Core Learning Pages — Minimal & Visual-First
 * 1. Dashboard   2. Past Exams   3. Practice by Lesson   4. Daily Quiz   5. Mock Exam
 */
window.PagesCore = (() => {
  function shortChapter(name) {
    return String(name || "").replace(/\s*\([^)]*\)/g, "").replace(/\s*—\s*/g, " · ");
  }

  /* ==================== 1. DASHBOARD ==================== */
  async function renderDashboard() {
    const root = document.getElementById("page-root");
    const res = await API.get("/api/dashboard");
    if (!res.ok) { root.innerHTML = API.renderError(res.data.error || "Không tải được Trang chủ."); return; }

    const { user, stats, antibiotics_summary: abx, chapter_stats, daily_trend, active_sessions, recent_attempts } = res.data;
    const maxDay = Math.max(10, ...daily_trend.map((d) => d.questions + d.abx_reviews));

    const resumeHtml = active_sessions.length ? `
      <div class="card card-gold mb-2" style="padding:14px 18px">
        <div class="flex-between mb-1">
          <span style="font-weight:700;font-size:13.5px">⚡ Đang làm dở</span>
          <span class="text-small">${active_sessions.length} phiên</span>
        </div>
        <div class="grid grid-2" style="gap:10px">
          ${active_sessions.map((s) => `
            <div class="flex-between" style="background:#fff;padding:10px 12px;border-radius:12px;border:1px solid var(--border);min-width:0;max-width:100%;flex-wrap:nowrap">
              <div style="flex:1;min-width:0">
                <div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${API.esc(s.title)}</div>
                <div class="text-small">${s.answered}/${s.total} câu</div>
              </div>
              <div class="flex gap-sm" style="flex-shrink:0">
                <button class="btn btn-primary btn-sm" onclick="QuizEngine.openSession(${s.id})">Tiếp tục</button>
                <button class="btn btn-ghost btn-sm" title="Hủy" aria-label="Hủy phiên" onclick="PagesCore.discardSession(${s.id})">✕</button>
              </div>
            </div>`).join("")}
        </div>
      </div>` : "";

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <h1 class="hero-title">Chào ${API.esc(user?.display_name || "bạn")} 👋</h1>
          <div class="flex-wrap mb-2" style="gap:6px">
            <span class="badge badge-red">${stats.total_questions} câu hỏi</span>
            <span class="badge badge-gold">${stats.hard_questions || 0} nâng cao</span>
            <span class="badge badge-mint">${abx.total_drugs} kháng sinh</span>
          </div>
          <div class="hero-actions">
            <button class="btn btn-primary" onclick="App.go('daily-quiz')">🔥 Daily Quiz 50</button>
            <button class="btn btn-gold" onclick="PagesCore.startHardPack('hard', 50)">💀 Luyện Bộ Vận Dụng Cao</button>
            <button class="btn btn-mint" onclick="App.go('antibiotics')">💊 Kháng sinh</button>
          </div>
        </div>
        <div class="hero-art">${Mascots.goat("welcome", 94)}</div>
      </div>

      ${resumeHtml}

      <div class="grid grid-4 mb-2">
        <div class="stat-card"><div class="stat-icon red">📚</div><div><div class="stat-val">${stats.total_questions}</div><div class="stat-label">Câu hỏi</div></div></div>
        <div class="stat-card"><div class="stat-icon mint">🎯</div><div><div class="stat-val">${stats.accuracy}%</div><div class="stat-label">Độ chính xác</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">🧧</div><div><div class="stat-val">${stats.streak_days}</div><div class="stat-label">Chuỗi ngày</div></div></div>
        <div class="stat-card"><div class="stat-icon lav">💊</div><div><div class="stat-val">${abx.mastered_drugs}/${abx.total_drugs}</div><div class="stat-label">Kháng sinh</div></div></div>
      </div>

      <div class="grid grid-2 mb-2">
        <div class="card">
          <div class="flex-between mb-2">
            <h3 class="section-title">Tiến độ theo bài</h3>
            <button class="btn btn-ghost btn-sm" onclick="App.go('practice')">Xem tất cả →</button>
          </div>
          ${chapter_stats.map((c) => {
            const pct = c.accuracy === null ? 0 : c.accuracy;
            const barCls = c.accuracy === null ? "gold" : (pct < 65 ? "red" : pct < 80 ? "gold" : "");
            return `
              <div style="margin-bottom:14px;cursor:pointer" onclick="PagesCore.quickPracticeChapter(${c.id})">
                <div class="flex-between" style="margin-bottom:5px">
                  <div class="flex gap-sm" style="min-width:0">
                    ${Mascots.microbe(c.icon, 24)}
                    <span style="font-weight:600;font-size:13.2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${API.esc(shortChapter(c.name))}</span>
                  </div>
                  <span class="badge ${c.accuracy === null ? "badge-gray" : pct >= 80 ? "badge-sage" : pct >= 60 ? "badge-gold" : "badge-red"}">
                    ${c.accuracy === null ? `0/${c.total_questions}` : `${pct}%`}
                  </span>
                </div>
                <div class="progress-track"><div class="progress-fill ${barCls}" style="width:${c.accuracy === null ? Math.round(100 * c.answered_unique / Math.max(1, c.total_questions)) : pct}%"></div></div>
              </div>`;
          }).join("")}
        </div>

        <div class="card">
          <div class="flex-between mb-1">
            <h3 class="section-title">7 ngày qua</h3>
            <span class="text-small">${stats.exams_completed} đề hoàn thành</span>
          </div>
          <div class="mini-bars">
            ${daily_trend.map((d) => {
              const tot = d.questions + d.abx_reviews;
              const h = Math.max(6, Math.round(86 * tot / maxDay));
              return `
                <div class="mini-bar-col" title="${d.full_date}: ${tot} lượt">
                  <span class="text-small">${tot || ""}</span>
                  <div class="mini-bar-stick" style="height:${h}px"></div>
                  <span class="mini-bar-lbl">${d.date}</span>
                </div>`;
            }).join("")}
          </div>
          <div class="flex-between mt-2" style="padding:11px 14px;border-radius:12px;background:var(--mint-soft)">
            <div>
              <div style="font-weight:700;font-size:13px;color:var(--mint-dark)">💊 Thuốc Kháng Sinh</div>
              <div class="text-small">${abx.mastered_groups}/${abx.total_groups} nhóm • ${abx.needs_review} cần ôn</div>
            </div>
            <button class="btn btn-mint btn-sm" onclick="App.go('antibiotics')">Ôn ngay</button>
          </div>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="grid grid-2" style="gap:12px;align-content:start">
          <button class="action-tile" onclick="App.go('past-exams')">
            <div class="stat-icon gold">📜</div>
            <div><div class="action-tile-title">Đề thi các năm</div><div class="action-tile-meta">${stats.past_exams_count} đề Y20–Y25</div></div>
          </button>
          <button class="action-tile" onclick="PagesCore.startHardPack('van_dung_cao', 40)">
            <div class="stat-icon red">💀</div>
            <div><div class="action-tile-title">Vận dụng cao</div><div class="action-tile-meta">${stats.very_hard_questions || 0} câu cực khó</div></div>
          </button>
          <button class="action-tile" onclick="App.go('wrong-notebook')">
            <div class="stat-icon lav">📓</div>
            <div><div class="action-tile-title">Sổ câu sai</div><div class="action-tile-meta">${stats.wrong_active} câu tồn đọng</div></div>
          </button>
          <button class="action-tile" onclick="App.go('mock-exam')">
            <div class="stat-icon mint">🧪</div>
            <div><div class="action-tile-title">Thi thử</div><div class="action-tile-meta">Tùy chỉnh đề</div></div>
          </button>
        </div>

        <div class="card">
          <h3 class="section-title mb-2">Lịch sử gần đây</h3>
          ${recent_attempts.length ? `
            <div class="table-wrap"><table class="yx-table">
              <thead><tr><th>Bài thi</th><th>Điểm</th><th>Đúng</th></tr></thead>
              <tbody>
                ${recent_attempts.slice(0, 5).map((a) => `
                  <tr style="cursor:pointer" onclick="QuizEngine.openSession(${a.session_id})">
                    <td><strong>${API.esc(a.title)}</strong></td>
                    <td><span class="badge ${a.score_percent >= 70 ? "badge-sage" : "badge-red"}">${a.score_10}/10</span></td>
                    <td>${a.correct_count}/${a.total_questions}</td>
                  </tr>`).join("")}
              </tbody>
            </table></div>` : `<div style="text-align:center;padding:20px">${Mascots.goat("reading", 60)}<p class="text-small" style="margin:6px 0 0">Chưa có bài làm nào</p></div>`}
        </div>
      </div>`;
  }

  async function discardSession(sid) {
    const res = await API.del(`/api/sessions/${sid}`);
    if (res.ok) {
      try { localStorage.removeItem(`yexinh_sess_draft_${sid}`); } catch (_) {}
      API.toast("Đã hủy phiên.", "ok");
      renderDashboard();
    } else {
      API.toast(res.data.error || "Không hủy được phiên", "err");
    }
  }

  function handleRecAction(act) {
    if (act === "hard-pack") startHardPack("hard", 50);
    else if (act.startsWith("practice:")) quickPracticeChapter(Number(act.split(":")[1]), "study");
    else App.go(act);
  }

  function startHardPack(filterType = "hard", count = 50) {
    const isExtreme = filterType === "van_dung_cao";
    QuizEngine.openModeSelector({
      title: isExtreme ? `Vận dụng cao (${count} câu)` : `Vận dụng & Vận dụng cao (${count} câu)`,
      badge: isExtreme ? "VẬN DỤNG CAO" : "NÂNG CAO",
      countLabel: `${count} câu`,
      timeLabel: `${Math.max(15, Math.round(count * 0.8))} phút`,
      backRoute: "practice",
      endpoint: "/api/practice/lesson",
      payload: { chapter_id: null, filter_type: filterType, count },
    });
  }

  /* ==================== 2. PAST EXAMS ==================== */
  async function renderPastExams() {
    const root = document.getElementById("page-root");
    const [peRes, curRes] = await Promise.all([API.get("/api/past-exams"), API.get("/api/curriculum")]);
    if (!peRes.ok) { root.innerHTML = API.renderError(peRes.data.error || "Không tải được danh sách đề."); return; }

    const exams = peRes.data.past_exams || [];
    const years = [...new Set(exams.map((e) => e.year))].sort((a, b) => b - a);
    const chapters = (curRes.data.subjects?.[0]?.chapters) || [];

    root.innerHTML = `
      <div class="page-head">
        <div class="page-head-left">
          <h1 class="page-title">Đề thi các năm</h1>
          <span class="badge badge-gold">${exams.length} đề</span>
        </div>
        ${Mascots.goat("exam", 56)}
      </div>

      <div class="tabs" id="pe-year-tabs">
        <button class="tab-btn active" onclick="PagesCore.filterPastExams('all', this)">Tất cả</button>
        ${years.map((y) => `<button class="tab-btn" onclick="PagesCore.filterPastExams('${y}', this)">${y}</button>`).join("")}
      </div>

      <div id="pe-cards-grid" class="grid grid-2 mb-3">
        ${exams.length ? exams.map((ex) => `
          <div class="card card-interactive pe-card" data-year="${ex.year}" onclick="QuizEngine.openPastExamPreview(${ex.id})">
            <div class="flex-between mb-1">
              <div class="flex-wrap" style="gap:6px">
                <span class="badge badge-mint">${ex.year}</span>
                ${ex.best_score_10 !== null ? `<span class="badge badge-sage">★ ${ex.best_score_10}/10</span>` : ""}
              </div>
              <span class="text-small">${ex.total_questions} câu · ${ex.time_limit_min}p</span>
            </div>
            <h3 style="margin:6px 0 12px;font-size:15.5px">${API.esc(ex.title)}</h3>
            <div class="flex-between" onclick="event.stopPropagation()">
              <span class="text-small">${ex.attempt_count ? `${ex.attempt_count} lần làm` : "Chưa làm"}</span>
              <div class="flex gap-sm">
                ${ex.active_session_id ? `<button class="btn btn-gold btn-sm" onclick="QuizEngine.openSession(${ex.active_session_id})">Tiếp tục</button>` : ""}
                <button class="btn btn-primary btn-sm" onclick="QuizEngine.openPastExamPreview(${ex.id})">Làm bài →</button>
              </div>
            </div>
          </div>`).join("") : `<div class="empty-state" style="grid-column:1/-1">${Mascots.goat("reading", 72)}<p class="text-muted">Chưa có đề thi</p></div>`}
      </div>

      <details class="clean-details">
        <summary>🎯 Trộn câu hỏi từ nhiều năm thi</summary>
        <div class="grid grid-3 mt-2">
          <div class="field">
            <label>Chọn năm</label>
            <div id="pep-years" class="flex-wrap" style="gap:8px;padding-top:4px">
              ${years.map((y) => `<label style="font-size:13px;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" value="${y}" checked /> ${y}</label>`).join("")}
            </div>
          </div>
          <div class="field">
            <label>Chương</label>
            <select id="pep-chap" class="select">
              <option value="">Tất cả chương</option>
              ${chapters.map((c) => `<option value="${c.id}">${API.esc(shortChapter(c.name))}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Số câu</label>
            <input id="pep-count" type="number" class="input" value="25" min="5" max="100" />
          </div>
        </div>
        <div class="flex-between mt-1">
          <div class="flex-wrap" style="gap:14px">
            <label style="display:inline-flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" id="pep-wrong" /> Chỉ câu từng sai</label>
            <label style="display:inline-flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" id="pep-freq" /> Câu lặp nhiều năm</label>
          </div>
          <button class="btn btn-mint btn-sm" onclick="PagesCore.startPastPractice()">Bắt đầu →</button>
        </div>
      </details>`;
  }

  function filterPastExams(year, btn) {
    document.querySelectorAll("#pe-year-tabs .tab-btn").forEach((b) => b.classList.remove("active"));
    if (btn) btn.classList.add("active");
    document.querySelectorAll(".pe-card").forEach((c) => {
      c.style.display = (year === "all" || c.dataset.year === String(year)) ? "" : "none";
    });
  }

  async function startPastExam(peId, forceNew = false, mode = "exam") {
    const res = await API.post(`/api/past-exams/${peId}/start`, { force_new: forceNew, mode });
    if (!res.ok) { API.toast(res.data.error || "Không mở được đề", "err"); return; }
    QuizEngine.openSession(res.data.session_id);
  }

  function startPastPractice() {
    const years = Array.from(document.querySelectorAll("#pep-years input:checked")).map((i) => Number(i.value));
    const chap = document.getElementById("pep-chap")?.value || "";
    const count = Number(document.getElementById("pep-count")?.value || 25);
    const wrong_only = document.getElementById("pep-wrong")?.checked || false;
    const frequent_only = document.getElementById("pep-freq")?.checked || false;
    QuizEngine.openModeSelector({
      title: `Luyện đề cũ (${count} câu)`,
      badge: years.length ? years.join(" · ") : "ĐỀ CŨ",
      countLabel: `${count} câu`,
      timeLabel: `${Math.max(10, count)} phút`,
      backRoute: "past-exams",
      endpoint: "/api/past-exams/practice",
      payload: { years, chapter_ids: chap ? [Number(chap)] : [], count, wrong_only, frequent_only },
    });
  }

  /* ==================== 3. PRACTICE BY LESSON ==================== */
  async function renderPractice() {
    const root = document.getElementById("page-root");
    const res = await API.get("/api/curriculum");
    if (!res.ok) { root.innerHTML = API.renderError(res.data.error || "Không tải được bài học."); return; }

    const chaps = res.data.subjects?.[0]?.chapters || [];

    root.innerHTML = `
      <div class="page-head">
        <div class="page-head-left">
          <h1 class="page-title">Ôn tập theo bài</h1>
          <span class="badge badge-mint">${chaps.length} bài</span>
        </div>
        <div class="flex-wrap">
          <button class="btn btn-primary btn-sm" onclick="PagesCore.startHardPack('hard', 50)">🔥 Bộ Vận dụng cao (50)</button>
          <button class="btn btn-gold btn-sm" onclick="PagesCore.startHardPack('van_dung_cao', 40)">💀 Cực khó (40)</button>
        </div>
      </div>

      <div class="grid grid-2">
        ${chaps.map((c) => `
          <div class="card">
            <div class="flex gap-sm mb-2">
              ${Mascots.microbe(c.icon, 42)}
              <div style="min-width:0;flex:1">
                <h3 style="margin:0;font-size:15.5px">${API.esc(shortChapter(c.name))}</h3>
                <div class="flex-wrap mt-1" style="gap:5px">
                  <span class="badge badge-mint">${c.question_count} câu</span>
                  <span class="badge badge-lav">${c.ai_count} nâng cao</span>
                  ${c.wrong_count > 0 ? `<span class="badge badge-red">${c.wrong_count} sai</span>` : ""}
                </div>
              </div>
            </div>

            <details class="clean-details mb-2">
              <summary>Nội dung bài (${(c.lessons || []).length} mục)</summary>
              <div class="mt-1" style="display:flex;flex-direction:column;gap:5px">
                ${(c.lessons || []).map((l) => `
                  <div class="text-small"><strong style="color:var(--text)">${API.esc(l.name)}</strong> · ${(l.topics || []).map((t) => API.esc(t.name)).join(" • ")}</div>`).join("")}
              </div>
            </details>

            <div class="flex gap-sm mb-2">
              <select id="prac-filter-${c.id}" class="select" style="flex:1;font-size:13px">
                <option value="all">Toàn bộ câu hỏi</option>
                <option value="hard">🔥 Vận dụng & Vận dụng cao</option>
                <option value="van_dung_cao">💀 Chỉ Vận dụng cao</option>
                <option value="original">Đề thi cũ & Sách</option>
                <option value="random">Trộn ngẫu nhiên</option>
                <option value="wrong">Câu từng sai</option>
                <option value="application">Vận dụng lâm sàng</option>
                <option value="distinction">Phân biệt dễ nhầm</option>
              </select>
              <input id="prac-cnt-${c.id}" type="number" class="input" value="25" min="5" max="150" style="width:74px;font-size:13px" aria-label="Số câu" />
            </div>
            <button class="btn btn-primary" style="width:100%" onclick="PagesCore.startLessonPractice(${c.id}, '${API.esc(shortChapter(c.name))}')">Bắt đầu ôn →</button>
          </div>`).join("")}
      </div>`;
  }

  function startLessonPractice(chapterId, chapterName = "Ôn theo bài") {
    const filter_type = document.getElementById(`prac-filter-${chapterId}`)?.value || "all";
    const count = Number(document.getElementById(`prac-cnt-${chapterId}`)?.value || 25);
    QuizEngine.openModeSelector({
      title: chapterName,
      badge: "ÔN THEO BÀI",
      countLabel: `Tối đa ${count} câu`,
      timeLabel: `${Math.max(10, Math.round(count * 0.8))} phút`,
      backRoute: "practice",
      endpoint: "/api/practice/lesson",
      payload: { chapter_id: chapterId, filter_type, count },
    });
  }

  function quickPracticeChapter(chapterId) {
    QuizEngine.openModeSelector({
      title: "Ôn nhanh theo bài",
      badge: "ÔN NHANH",
      countLabel: "20 câu",
      timeLabel: "16 phút",
      backRoute: "practice",
      endpoint: "/api/practice/lesson",
      payload: { chapter_id: chapterId, filter_type: "all", count: 20 },
    });
  }

  /* ==================== 4. DAILY QUIZ ==================== */
  async function renderDailyQuiz() {
    const root = document.getElementById("page-root");
    const [dqRes, curRes] = await Promise.all([API.get("/api/daily-quiz"), API.get("/api/curriculum")]);
    if (!dqRes.ok) { root.innerHTML = API.renderError(dqRes.data.error || "Không tạo được Daily Quiz."); return; }

    const { daily_quiz: dq, session, attempt } = dqRes.data;
    const chaps = curRes.data.subjects?.[0]?.chapters || [];
    const n = dq.question_ids.length;

    root.innerHTML = `
      <div class="hero-banner daily-hero">
        <div>
          <div class="flex-wrap mb-1" style="gap:6px">
            <span class="badge badge-red">${API.esc(dq.quiz_date)}</span>
            <span class="badge badge-gold">${n} câu</span>
            ${attempt ? `<span class="badge badge-sage">✓ ${attempt.score_10}/10</span>` : ""}
          </div>
          <h1 class="hero-title">Daily Quiz hôm nay</h1>
          <div class="hero-actions mt-2">
            ${session && session.status === "in_progress" && session.answered_count > 0
              ? `<button class="btn btn-gold btn-lg" onclick="QuizEngine.openSession(${session.id})">⚡ Tiếp tục (${session.answered_count}/${n})</button>` : ""}
            <button class="btn btn-mint btn-lg" onclick="PagesCore.startDailyMode('study')">📖 Practice Mode</button>
            <button class="btn btn-primary btn-lg" onclick="PagesCore.startDailyMode('exam')">⏱ Exam Mode</button>
            ${attempt ? `<button class="btn btn-soft btn-lg" onclick="QuizEngine.openSession(${session.id})">Xem kết quả</button>` : ""}
          </div>
        </div>
        <div class="hero-art">${Mascots.goat(attempt ? "celebrate" : "welcome", 98)}</div>
      </div>

      <details class="clean-details">
        <summary>⚙️ Tùy chỉnh phạm vi & số câu hôm nay</summary>
        <div class="grid grid-3 mt-2">
          <div class="field">
            <label>Chọn bài</label>
            <div id="dq-chaps" style="display:flex;flex-direction:column;gap:5px">
              ${chaps.map((c) => `<label style="font-size:13px;display:flex;gap:6px"><input type="checkbox" value="${c.id}" checked /> ${API.esc(shortChapter(c.name))}</label>`).join("")}
            </div>
          </div>
          <div class="field">
            <label>Số câu</label>
            <select id="dq-count" class="select">
              <option value="20">20 câu</option>
              <option value="30">30 câu</option>
              <option value="50" selected>50 câu</option>
              <option value="100">100 câu</option>
            </select>
          </div>
          <div class="field" style="justify-content:flex-end">
            <button class="btn btn-gold" onclick="PagesCore.regenDailyQuiz()">🔄 Tạo lại đề</button>
          </div>
        </div>
      </details>`;
  }

  async function startDailyMode(mode) {
    const res = await API.post("/api/daily-quiz/start", { mode, force_new: false });
    if (!res.ok) { API.toast(res.data.error || "Không mở được Daily Quiz", "err"); return; }
    QuizEngine.openSession(res.data.session_id);
  }

  function regenDailyQuiz() {
    const chaps = Array.from(document.querySelectorAll("#dq-chaps input:checked")).map((i) => Number(i.value));
    const count = Number(document.getElementById("dq-count")?.value || 50);
    QuizEngine.openModeSelector({
      title: `Daily Quiz (${count} câu)`,
      badge: "DAILY QUIZ",
      countLabel: `${count} câu`,
      timeLabel: `${Math.max(20, Math.round(count * 0.7))} phút`,
      backRoute: "daily-quiz",
      endpoint: "/api/daily-quiz/regenerate",
      payload: { chapter_ids: chaps, count },
    });
  }

  /* ==================== 5. MOCK EXAM ==================== */
  async function renderMockExam() {
    const root = document.getElementById("page-root");
    const curRes = await API.get("/api/curriculum");
    const chaps = curRes.data.subjects?.[0]?.chapters || [];

    root.innerHTML = `
      <div class="page-head">
        <div class="page-head-left">
          <h1 class="page-title">Thi thử</h1>
        </div>
        ${Mascots.goat("thinking", 54)}
      </div>

      <div class="grid grid-3 mb-3">
        <div class="card card-rose card-interactive" role="button" tabindex="0" onclick="PagesCore.quickMock(50, 35, 'Thử thách Vận dụng cao (50 câu)', ['van_dung', 'van_dung_cao'], 0)">
          <span class="badge badge-red">🔥 Khó</span>
          <h3 style="margin:10px 0 4px;font-size:16px">Vận dụng cao</h3>
          <div class="text-small">50 câu · 35 phút</div>
        </div>
        <div class="card card-gold card-interactive" role="button" tabindex="0" onclick="PagesCore.quickMock(50, 35, 'Đề Cuối kỳ chuẩn (50 câu)')">
          <span class="badge badge-gold">📜 Chuẩn</span>
          <h3 style="margin:10px 0 4px;font-size:16px">Cuối kỳ chuẩn</h3>
          <div class="text-small">50 câu · 35 phút</div>
        </div>
        <div class="card card-mint card-interactive" role="button" tabindex="0" onclick="PagesCore.quickMock(100, 60, 'Tổng ôn 100 câu')">
          <span class="badge badge-mint">⚡ Tổng ôn</span>
          <h3 style="margin:10px 0 4px;font-size:16px">Tổng ôn 100 câu</h3>
          <div class="text-small">100 câu · 60 phút</div>
        </div>
      </div>

      <div class="card">
        <h3 class="section-title mb-2">Tạo đề tùy chỉnh</h3>
        <div class="grid grid-2">
          <div>
            <div class="field">
              <label>Tên đề</label>
              <input id="mk-title" class="input" value="Đề Thi Thử Vi Sinh Y1" />
            </div>
            <div class="grid grid-2">
              <div class="field"><label>Số câu</label><input id="mk-count" type="number" class="input" value="50" min="10" max="120" /></div>
              <div class="field"><label>Thời gian (phút)</label><input id="mk-time" type="number" class="input" value="35" min="5" max="180" /></div>
            </div>
            <div class="field">
              <label>Tỷ lệ đề cũ: <strong id="mk-ratio-lbl">50%</strong></label>
              <input id="mk-ratio" type="range" min="0" max="100" value="50" oninput="document.getElementById('mk-ratio-lbl').textContent=this.value+'%'" />
            </div>
          </div>
          <div>
            <div class="field">
              <label>Phạm vi bài</label>
              <div id="mk-chaps" style="display:flex;flex-direction:column;gap:6px;background:var(--surface-tint);padding:10px 12px;border-radius:12px">
                ${chaps.map((c) => `<label style="font-size:13px;display:flex;gap:6px"><input type="checkbox" value="${c.id}" checked /> ${API.esc(shortChapter(c.name))} <span class="text-small">(${c.question_count})</span></label>`).join("")}
              </div>
            </div>
            <div class="field">
              <label>Độ khó</label>
              <div id="mk-diffs" class="flex-wrap">
                <label style="font-size:13px"><input type="checkbox" value="nhan_biet" checked /> Nhận biết</label>
                <label style="font-size:13px"><input type="checkbox" value="thong_hieu" checked /> Thông hiểu</label>
                <label style="font-size:13px"><input type="checkbox" value="van_dung" checked /> Vận dụng</label>
                <label style="font-size:13px"><input type="checkbox" value="van_dung_cao" checked /> Vận dụng cao</label>
              </div>
            </div>
          </div>
        </div>
        <button class="btn btn-primary mt-2" onclick="PagesCore.createCustomMock()">Tạo đề & Bắt đầu →</button>
      </div>`;
  }

  function quickMock(count, time_limit_min, title, difficulties = [], original_ratio = 50) {
    QuizEngine.openModeSelector({
      title,
      badge: "THI THỬ",
      countLabel: `${count} câu`,
      timeLabel: `${time_limit_min} phút`,
      backRoute: "mock-exam",
      endpoint: "/api/mock-exam/create",
      payload: { title, count, time_limit_min, original_ratio, difficulties },
    });
  }

  function createCustomMock() {
    const title = document.getElementById("mk-title")?.value.trim() || "Đề Thi Thử Vi Sinh";
    const count = Number(document.getElementById("mk-count")?.value || 50);
    const time_limit_min = Number(document.getElementById("mk-time")?.value || 35);
    const original_ratio = Number(document.getElementById("mk-ratio")?.value || 50);
    const chapter_ids = Array.from(document.querySelectorAll("#mk-chaps input:checked")).map((i) => Number(i.value));
    const difficulties = Array.from(document.querySelectorAll("#mk-diffs input:checked")).map((i) => i.value);
    QuizEngine.openModeSelector({
      title,
      badge: "TÙY CHỈNH",
      countLabel: `${count} câu`,
      timeLabel: `${time_limit_min} phút`,
      backRoute: "mock-exam",
      endpoint: "/api/mock-exam/create",
      payload: { title, count, time_limit_min, original_ratio, chapter_ids, difficulties },
    });
  }

  return {
    renderDashboard, discardSession, handleRecAction, startHardPack,
    renderPastExams, filterPastExams, startPastExam, startPastPractice,
    renderPractice, startLessonPractice, quickPracticeChapter,
    renderDailyQuiz, startDailyMode, regenDailyQuiz,
    renderMockExam, quickMock, createCustomMock,
  };
})();
