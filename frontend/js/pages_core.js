/**
 * YÊ XINH Core Learning Pages:
 * 1. Dashboard & Analytics
 * 2. Past Exams (Original Exam Mode + Past Exam Practice)
 * 3. Practice by Lesson (7 filter modes + Study/Exam)
 * 4. Daily Quiz (~50 questions/day personalized Spaced Repetition)
 * 5. Mock Exam & AI Exam Builder
 */
window.PagesCore = (() => {
  /* ==================== 1. DASHBOARD ==================== */
  async function renderDashboard() {
    const root = document.getElementById("page-root");
    const res = await API.get("/api/dashboard");
    if (!res.ok) { root.innerHTML = API.renderError(res.data.error || "Không tải được Trang chủ."); return; }

    const { user, stats, antibiotics_summary: abx, chapter_stats, daily_trend, active_sessions, recent_attempts, recommendations } = res.data;
    const maxDay = Math.max(10, ...daily_trend.map((d) => d.questions + d.abx_reviews));

    const resumeHtml = active_sessions.length ? `
      <div class="card card-gold mb-2">
        <div class="flex-between mb-1">
          <h3 style="margin:0">⚡ Phiên làm bài đang dở — Khôi phục ngay không mất dữ liệu!</h3>
          <span class="badge badge-gold">Auto-saved</span>
        </div>
        <div class="grid grid-2 mt-1">
          ${active_sessions.map((s) => `
            <div class="flex-between" style="background:#fff;padding:10px 14px;border-radius:14px;border:1px solid var(--border)">
              <div>
                <div style="font-weight:700;font-size:13.5px">${API.esc(s.title)}</div>
                <div class="text-small">Đã chọn ${s.answered}/${s.total} câu • Lưu lúc ${API.esc(s.updated_at)}</div>
              </div>
              <div class="flex-wrap" style="gap:6px">
                <button class="btn btn-primary btn-sm" onclick="QuizEngine.openSession(${s.id})">Tiếp tục →</button>
                <button class="btn btn-ghost btn-sm" title="Hủy phiên làm dở này" aria-label="Hủy phiên làm dở" onclick="PagesCore.discardSession(${s.id})">✕</button>
              </div>
            </div>`).join("")}
        </div>
      </div>` : "";

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="hero-badge">🧧 CHÚC MỪNG NĂM MỚI ĐINH MÙI 2027 • YÊ XINH EDTECH</div>
          <h1 class="hero-title">Chào ${API.esc(user?.display_name || "bạn")}, hôm nay ôn Vi sinh thật đỉnh nhé!</h1>
          <p class="hero-desc">
            Ngân hàng <strong>${stats.total_questions} câu hỏi chuẩn YDS</strong> (gồm <strong>${stats.hard_questions || 0} câu Vận dụng & Vận dụng cao</strong> mới biên soạn + đề thi gốc Y20–Y25),
            cùng khu vực chuyên sâu <strong>${abx.total_drugs} thuốc kháng sinh & ${abx.total_flashcards} flashcard</strong> giúp bạn hiểu sâu và nhớ lâu.
          </p>
          <div class="hero-actions">
            <button class="btn btn-primary" onclick="App.go('daily-quiz')">🔥 Làm Daily Quiz 50 câu</button>
            <button class="btn btn-gold" onclick="PagesCore.startHardPack('hard', 50)">💀 Luyện Bộ Vận Dụng Cao</button>
            <button class="btn btn-mint" onclick="App.go('antibiotics')">💊 Học Thuốc Kháng Sinh</button>
            <button class="btn btn-soft" onclick="App.go('past-exams')">📜 Đề thi gốc Y20–25</button>
          </div>
        </div>
        <div class="hero-art">
          ${Mascots.microbe("coccus", 46)}
          ${Mascots.goat("welcome", 112)}
          ${Mascots.microbe("virus", 46)}
        </div>
      </div>

      ${resumeHtml}

      <div class="grid grid-4 mb-2">
        <div class="stat-card"><div class="stat-icon red">📚</div><div><div class="stat-val">${stats.total_questions}</div><div class="stat-label">Câu hỏi chính thức (+${stats.pending_review} chờ duyệt)</div></div></div>
        <div class="stat-card"><div class="stat-icon mint">🎯</div><div><div class="stat-val">${stats.accuracy}%</div><div class="stat-label">Tỷ lệ đúng (${stats.answered_unique} câu đã làm)</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">🧧</div><div><div class="stat-val">${stats.streak_days} ngày</div><div class="stat-label">Chuỗi học liên tiếp • ${stats.exams_completed} đề xong</div></div></div>
        <div class="stat-card"><div class="stat-icon lav">💊</div><div><div class="stat-val">${abx.mastered_drugs}/${abx.total_drugs}</div><div class="stat-label">Thuốc KS đã thuộc • ${abx.completed_flashcards} thẻ xong</div></div></div>
      </div>

      <div class="grid grid-2 mb-2">
        <div class="card">
          <div class="flex-between mb-2">
            <h3 style="margin:0">📊 Năng lực theo từng Bài / Chương</h3>
            <button class="btn btn-ghost btn-sm" onclick="App.go('practice')">Ôn theo bài →</button>
          </div>
          ${chapter_stats.map((c) => {
            const pct = c.accuracy === null ? 0 : c.accuracy;
            const barCls = c.accuracy === null ? "gold" : (pct < 65 ? "red" : pct < 80 ? "gold" : "");
            return `
              <div style="margin-bottom:13px">
                <div class="flex-between" style="margin-bottom:4px">
                  <div class="flex gap-sm">
                    ${Mascots.microbe(c.icon, 26)}
                    <strong style="font-size:13px">${API.esc(c.name)}</strong>
                  </div>
                  <span class="badge ${c.accuracy === null ? "badge-gray" : pct >= 80 ? "badge-sage" : pct >= 60 ? "badge-gold" : "badge-red"}">
                    ${c.accuracy === null ? `Chưa làm (0/${c.total_questions})` : `${pct}% đúng • ${c.answered_unique}/${c.total_questions} câu`}
                  </span>
                </div>
                <div class="progress-track"><div class="progress-fill ${barCls}" style="width:${c.accuracy === null ? Math.round(100 * c.answered_unique / Math.max(1, c.total_questions)) : pct}%"></div></div>
              </div>`;
          }).join("")}
        </div>

        <div class="card">
          <div class="flex-between mb-1">
            <h3 style="margin:0">📈 Tiến bộ 7 ngày gần nhất</h3>
            <span class="text-small">Câu trắc nghiệm + Lượt ôn kháng sinh</span>
          </div>
          <div class="mini-bars">
            ${daily_trend.map((d) => {
              const tot = d.questions + d.abx_reviews;
              const h = Math.max(6, Math.round(92 * tot / maxDay));
              return `
                <div class="mini-bar-col" title="${d.full_date}: ${d.questions} câu hỏi, ${d.abx_reviews} lượt ôn KS">
                  <span class="text-small" style="font-weight:700">${tot || ""}</span>
                  <div class="mini-bar-stick" style="height:${h}px"></div>
                  <span class="mini-bar-lbl">${d.date}</span>
                </div>`;
            }).join("")}
          </div>
          <div class="card-mint mt-2" style="padding:12px 14px;border-radius:14px;border:1px solid #BFECE0">
            <div class="flex-between">
              <div>
                <strong>💊 Tiến độ Thuốc Kháng Sinh</strong>
                <div class="text-small">${abx.mastered_groups}/${abx.total_groups} nhóm đạt chuẩn nhớ • ${abx.needs_review} mục cần ôn lại</div>
              </div>
              <button class="btn btn-mint btn-sm" onclick="App.go('antibiotics')">Ôn ngay</button>
            </div>
          </div>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card card-soft">
          <h3 style="margin:0 0 12px">✨ Bé Dê Gợi Ý Lộ Trình Hôm Nay</h3>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${recommendations.map((r) => `
              <div class="flex-between" style="background:#fff;padding:12px 14px;border-radius:15px;border:1px solid var(--border)">
                <div class="flex gap-sm">
                  ${Mascots.goat(r.icon, 48)}
                  <div>
                    <div style="font-weight:800;font-size:13.8px">${API.esc(r.title)}</div>
                    <div class="text-small">${API.esc(r.desc)}</div>
                  </div>
                </div>
                <button class="btn btn-soft btn-sm" onclick="PagesCore.handleRecAction('${r.action}')">Bắt đầu →</button>
              </div>`).join("")}
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 12px">🏆 Lịch sử làm đề gần đây</h3>
          ${recent_attempts.length ? `
            <div class="table-wrap"><table class="yx-table">
              <thead><tr><th>Bài thi</th><th>Điểm</th><th>Đúng</th><th>Ngày</th></tr></thead>
              <tbody>
                ${recent_attempts.map((a) => `
                  <tr style="cursor:pointer" onclick="QuizEngine.openSession(${a.session_id})">
                    <td><strong>${API.esc(a.title)}</strong></td>
                    <td><span class="badge ${a.score_percent >= 70 ? "badge-sage" : "badge-red"}">${a.score_10}/10</span></td>
                    <td>${a.correct_count}/${a.total_questions}</td>
                    <td class="text-small">${API.esc((a.completed_at || "").slice(5, 16))}</td>
                  </tr>`).join("")}
              </tbody>
            </table></div>` : `<div style="text-align:center;padding:24px">${Mascots.goat("reading", 72)}<p class="text-muted">Chưa có lịch sử làm bài. Hãy bắt đầu bằng Đề thi gốc hoặc Daily Quiz 50 câu nhé!</p></div>`}
        </div>
      </div>`;
  }

  async function discardSession(sid) {
    const res = await API.del(`/api/sessions/${sid}`);
    if (res.ok) {
      try { localStorage.removeItem(`yexinh_sess_draft_${sid}`); } catch (_) {}
      API.toast("Đã hủy phiên làm dở.", "ok");
      renderDashboard();
    } else {
      API.toast(res.data.error || "Không hủy được phiên", "err");
    }
  }

  function handleRecAction(act) {
    if (act === "hard-pack") {
      startHardPack("hard", 50);
    } else if (act.startsWith("practice:")) {
      quickPracticeChapter(Number(act.split(":")[1]), "study");
    } else {
      App.go(act);
    }
  }

  function startHardPack(filterType = "hard", count = 50) {
    const isExtreme = filterType === "van_dung_cao";
    QuizEngine.openModeSelector({
      title: isExtreme ? `Thử thách Vận dụng cao — Cực khó (${count} câu)` : `Bộ Câu Hỏi Khó: Vận dụng & Vận dụng cao (${count} câu)`,
      subtitle: isExtreme
        ? "100% câu hỏi mức Vận dụng cao tích hợp đa cơ chế, tình huống lâm sàng & bẫy đề thi YDS xuyên suốt cả 4 bài."
        : "Tổng hợp câu hỏi mức Vận dụng & Vận dụng cao mới biên soạn bám sát Slide & Giáo trình YDS cả 4 bài (có lời giải chi tiết từng phương án A–D).",
      badge: isExtreme ? "VẬN DỤNG CAO" : "BỘ 300 CÂU NÂNG CAO",
      countLabel: `Tối đa ${count} câu`,
      timeLabel: `~${Math.max(15, Math.round(count * 0.8))} phút (Exam Mode)`,
      backRoute: "practice",
      endpoint: "/api/practice/lesson",
      payload: { chapter_id: null, filter_type: filterType, count },
    });
  }

  /* ==================== 2. PAST EXAMS (TÁI TẠO ĐỀ GỐC) ==================== */
  async function renderPastExams() {
    const root = document.getElementById("page-root");
    const [peRes, curRes] = await Promise.all([API.get("/api/past-exams"), API.get("/api/curriculum")]);
    if (!peRes.ok) { root.innerHTML = API.renderError(peRes.data.error || "Không tải được danh sách đề thi."); return; }

    const exams = peRes.data.past_exams || [];
    const years = [...new Set(exams.map((e) => e.year))].sort((a, b) => b - a);
    const chapters = (curRes.data.subjects?.[0]?.chapters) || [];

    const kindBadge = (k) => {
      if (k === "original_past_exam") return `<span class="badge badge-red">📜 Original Past Exam</span>`;
      if (k === "recreated_exam") return `<span class="badge badge-gold">🔄 Recreated Exam (Từ đề gốc)</span>`;
      return `<span class="badge badge-lav">✨ AI Generated Exam</span>`;
    };

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="hero-badge">📜 CHỨC NĂNG ĐỘC LẬP • ORIGINAL EXAM MODE</div>
          <h1 class="hero-title">Tái Tạo Đề Thi Các Năm Trước (Y20 – Y25)</h1>
          <p class="hero-desc">
            Làm lại nguyên văn đề thi thật của ĐH Y Dược TP.HCM đúng thứ tự câu gốc, không trộn phương án, ẩn đáp án khi thi,
            có đồng hồ đếm ngược và tự động lưu bài. <strong>Tuyệt đối không tự bịa thêm câu thiếu trong bản raw!</strong>
          </p>
        </div>
        <div class="hero-art">${Mascots.goat("exam", 108)}</div>
      </div>

      <div class="tabs" id="pe-year-tabs">
        <button class="tab-btn active" onclick="PagesCore.filterPastExams('all', this)">Tất cả (${exams.length} đề)</button>
        ${years.map((y) => `<button class="tab-btn" onclick="PagesCore.filterPastExams('${y}', this)">Năm ${y}</button>`).join("")}
      </div>

      <div id="pe-cards-grid" class="grid grid-2 mb-3">
        ${exams.length ? exams.map((ex) => `
          <div class="card card-interactive pe-card" data-year="${ex.year}">
            <div class="flex-between mb-1">
              <div class="flex-wrap" style="gap:6px">
                <span class="badge badge-mint">Năm ${ex.year}</span>
                ${kindBadge(ex.exam_kind)}
                ${ex.is_incomplete_raw ? `<span class="badge badge-gray" title="File gốc sưu tầm thiếu một số câu nên hệ thống giữ trung thực, không tự chế thêm">Bản raw trung thực</span>` : ""}
              </div>
              <span class="text-small">Mã: <strong>${API.esc(ex.exam_code)}</strong></span>
            </div>
            <h3 style="margin:6px 0 4px">${API.esc(ex.title)}</h3>
            <p class="text-small" style="margin:0 0 10px">${API.esc(ex.source_note)}</p>
            <div class="flex-wrap mb-2" style="gap:10px;font-size:12.5px;color:var(--text-2)">
              <span>📝 <strong>${ex.total_questions}</strong> câu</span>
              <span>⏳ <strong>${ex.time_limit_min}</strong> phút</span>
              <span>🔁 Đã làm: <strong>${ex.attempt_count}</strong> lần</span>
              ${ex.best_score_10 !== null ? `<span class="badge badge-sage">Cao nhất: ${ex.best_score_10}/10</span>` : ""}
            </div>
            <div class="flex-wrap">
              ${ex.active_session_id
                ? `<button class="btn btn-gold btn-sm" onclick="QuizEngine.openSession(${ex.active_session_id})">⚡ Tiếp tục bài đang làm</button>` : ""}
              <button class="btn btn-primary btn-sm" onclick="QuizEngine.openPastExamPreview(${ex.id})">📋 Xem đề & Bắt đầu thi</button>
            </div>
          </div>`).join("") : `<div class="empty-state" style="grid-column:1/-1">${Mascots.goat("reading", 88)}<h3>Chưa có đề thi nào</h3><p class="text-muted">Quản trị viên có thể tải đề thi lên ở mục Quản lý Tài liệu.</p></div>`}
      </div>

      <div class="card card-mint">
        <div class="flex-between mb-2">
          <div>
            <h3 style="margin:0">🎯 Past Exam Practice — Luyện tập câu hỏi rút từ Đề thi cũ</h3>
            <p class="text-small" style="margin:2px 0 0">Trích lọc câu hỏi thật từ 1 năm hoặc nhiều năm, theo chương hoặc chỉ những câu bạn từng làm sai.</p>
          </div>
          ${Mascots.microbe("bacillus", 46)}
        </div>
        <div class="grid grid-3">
          <div class="field">
            <label>Chọn các năm thi (bỏ trống = tất cả)</label>
            <div class="flex-wrap" id="pep-years">
              ${years.map((y) => `<label style="display:inline-flex;gap:4px;align-items:center;font-weight:600;font-size:13px"><input type="checkbox" value="${y}" checked /> ${y}</label>`).join("")}
            </div>
          </div>
          <div class="field">
            <label>Phạm vi chương</label>
            <select id="pep-chap" class="select">
              <option value="">Tất cả các chương</option>
              ${chapters.map((c) => `<option value="${c.id}">${API.esc(c.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Số lượng câu hỏi</label>
            <input id="pep-count" type="number" class="input" value="25" min="5" max="100" />
          </div>
        </div>
        <div class="flex-between mt-1">
          <div class="flex-wrap" style="gap:14px">
            <label style="display:inline-flex;gap:6px;align-items:center;font-weight:700;font-size:13px">
              <input type="checkbox" id="pep-wrong" /> Chỉ lấy câu đề cũ tôi từng làm SAI
            </label>
            <label style="display:inline-flex;gap:6px;align-items:center;font-weight:700;font-size:13px">
              <input type="checkbox" id="pep-freq" /> 🔥 Chỉ câu TỦ thường lặp lại nhiều năm
            </label>
          </div>
          <button class="btn btn-mint" onclick="PagesCore.startPastPractice()">🚀 Bắt đầu luyện đề cũ</button>
        </div>
      </div>`;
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
      title: `Luyện câu hỏi từ Đề thi cũ (${count} câu)`,
      subtitle: years.length ? `Phạm vi năm: ${years.join(", ")} • Chọn Practice Mode để xem giải thích ngay hoặc Exam Mode để thi thử không lộ đáp án.` : "Chọn chế độ làm bài phù hợp với mục tiêu ôn tập của bạn.",
      badge: "PAST EXAM PRACTICE",
      countLabel: `${count} câu`,
      timeLabel: `~${Math.max(10, count)} phút (Exam Mode)`,
      backRoute: "past-exams",
      endpoint: "/api/past-exams/practice",
      payload: { years, chapter_ids: chap ? [Number(chap)] : [], count, wrong_only, frequent_only },
    });
  }

  /* ==================== 3. PRACTICE BY LESSON (ÔN THEO BÀI) ==================== */
  async function renderPractice() {
    const root = document.getElementById("page-root");
    const res = await API.get("/api/curriculum");
    if (!res.ok) { root.innerHTML = API.renderError(res.data.error || "Không tải được chương trình học."); return; }

    const subjects = res.data.subjects || [];
    const chaps = subjects[0]?.chapters || [];

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="hero-badge">🧬 ÔN TẬP CHỦ ĐỘNG • MÔN → CHƯƠNG → BÀI → CHỦ ĐỀ</div>
          <h1 class="hero-title">Ôn Tập Theo Từng Bài Học Vi Sinh</h1>
          <p class="hero-desc">Chọn chương/bài muốn ôn với đủ 8 chế độ lọc chuyên sâu (bao gồm riêng Bộ Vận dụng & Vận dụng cao, Đề cũ, Câu sai, Lâm sàng, Phân biệt dễ nhầm) cùng Practice Mode & Exam Mode.</p>
          <div class="hero-actions">
            <button class="btn btn-primary" onclick="PagesCore.startHardPack('hard', 50)">🔥 Luyện 50 câu Vận dụng & Vận dụng cao (4 bài)</button>
            <button class="btn btn-gold" onclick="PagesCore.startHardPack('van_dung_cao', 40)">💀 Thử thách 40 câu Vận dụng cao</button>
          </div>
        </div>
        <div class="hero-art">${Mascots.microbe("vibrio", 48)}${Mascots.goat("microscope", 104)}</div>
      </div>

      <div class="grid grid-2">
        ${chaps.map((c) => `
          <div class="card">
            <div class="flex-between mb-1">
              <div class="flex gap-sm">
                ${Mascots.microbe(c.icon, 48)}
                <div>
                  <h3 style="margin:0;font-size:15.5px">${API.esc(c.name)}</h3>
                  <div class="flex-wrap mt-1" style="gap:5px">
                    <span class="badge badge-mint">${c.question_count} câu tổng</span>
                    <span class="badge badge-red">${c.original_count} đề cũ/sách</span>
                    <span class="badge badge-lav">${c.ai_count} mở rộng</span>
                    ${c.wrong_count > 0 ? `<span class="badge badge-gold">${c.wrong_count} câu sai</span>` : ""}
                  </div>
                </div>
              </div>
            </div>
            <p class="text-small" style="margin:6px 0 10px">${API.esc(c.description)}</p>
            <div style="background:var(--surface-tint);padding:10px 12px;border-radius:12px;margin-bottom:12px">
              ${(c.lessons || []).map((l) => `
                <div style="margin-bottom:6px;font-size:12.8px">
                  <strong>• ${API.esc(l.name)}</strong>
                  <div class="text-small" style="padding-left:10px">${(l.topics || []).map((t) => API.esc(t.name)).join(" • ")}</div>
                </div>`).join("")}
            </div>
            <div class="grid grid-2" style="gap:8px;margin-bottom:10px">
              <select id="prac-filter-${c.id}" class="select" style="font-size:12.5px">
                <option value="all">1. Toàn bộ câu hỏi của bài</option>
                <option value="hard">2. 🔥 Chỉ câu Vận dụng & Vận dụng cao (Khó)</option>
                <option value="van_dung_cao">3. 💀 Riêng câu Vận dụng cao (Cực khó)</option>
                <option value="original">4. Chỉ câu hỏi từ Đề thi cũ & Sách</option>
                <option value="random">5. Trộn ngẫu nhiên</option>
                <option value="wrong">6. Câu từng trả lời SAI</option>
                <option value="application">7. Câu hỏi Vận dụng lâm sàng</option>
                <option value="distinction">8. Câu hỏi Phân biệt dễ nhầm</option>
              </select>
              <div class="flex gap-sm">
                <input id="prac-cnt-${c.id}" type="number" class="input" value="25" min="5" max="150" title="Số câu hỏi" style="font-size:12.5px" />
                <span class="text-small" style="white-space:nowrap">câu hỏi</span>
              </div>
            </div>
            <button class="btn btn-primary" style="width:100%" onclick="PagesCore.startLessonPractice(${c.id}, '${API.esc(c.name)}')">🚀 Chọn chế độ & Bắt đầu ôn bài này</button>
          </div>`).join("")}
      </div>`;
  }

  function startLessonPractice(chapterId, chapterName = "Ôn tập theo bài") {
    const filter_type = document.getElementById(`prac-filter-${chapterId}`)?.value || "all";
    const count = Number(document.getElementById(`prac-cnt-${chapterId}`)?.value || 20);
    QuizEngine.openModeSelector({
      title: `${chapterName}`,
      subtitle: "Chọn Practice Mode để xem đáp án & giải thích tức thì trên QUESTION NAVIGATOR (xanh/đỏ), hoặc Exam Mode để tự kiểm tra kiến thức không lộ đáp án.",
      badge: "PRACTICE BY LESSON",
      countLabel: `Tối đa ${count} câu`,
      timeLabel: `~${Math.max(10, Math.round(count * 0.8))} phút (Exam Mode)`,
      backRoute: "practice",
      endpoint: "/api/practice/lesson",
      payload: { chapter_id: chapterId, filter_type, count },
    });
  }

  function quickPracticeChapter(chapterId, defaultMode = null) {
    QuizEngine.openModeSelector({
      title: "Ôn tập củng cố chương",
      subtitle: "Chọn Practice Mode (đáp án & giải thích ngay) hoặc Exam Mode (kiểm tra độc lập).",
      badge: "ÔN TẬP NHANH",
      countLabel: "20 câu",
      timeLabel: "16 phút (Exam Mode)",
      backRoute: "practice",
      endpoint: "/api/practice/lesson",
      payload: { chapter_id: chapterId, filter_type: "all", count: 20 },
    });
  }

  /* ==================== 4. DAILY QUIZ 50 CÂU ==================== */
  async function renderDailyQuiz() {
    const root = document.getElementById("page-root");
    const [dqRes, curRes] = await Promise.all([API.get("/api/daily-quiz"), API.get("/api/curriculum")]);
    if (!dqRes.ok) { root.innerHTML = API.renderError(dqRes.data.error || "Không tạo được Daily Quiz."); return; }

    const { daily_quiz: dq, session, attempt } = dqRes.data;
    const chaps = curRes.data.subjects?.[0]?.chapters || [];

    root.innerHTML = `
      <div class="hero-banner daily-hero">
        <div>
          <div class="hero-badge">🔥 THỬ THÁCH HẰNG NGÀY • SPACED REPETITION SM-2</div>
          <h1 class="hero-title">Daily Quiz ${API.esc(dq.quiz_date)} — ${dq.question_ids.length} Câu Hỏi Cá Nhân Hóa</h1>
          <p class="hero-desc">
            Hệ thống tự động chọn lọc ưu tiên: <strong>câu từng trả lời sai</strong>, <strong>câu đến hạn ôn ngắt quãng</strong>,
            <strong>chủ đề còn yếu</strong> và <strong>câu chưa từng làm</strong> — hạn chế lặp lại câu mới làm đúng trong 48 giờ qua!
          </p>
          <div class="hero-actions">
            ${session && session.status === "in_progress" && session.answered_count > 0
              ? `<button class="btn btn-gold btn-lg" onclick="QuizEngine.openSession(${session.id})">⚡ Tiếp tục bài dở (${session.answered_count}/${dq.question_ids.length} câu • ${session.mode === "study" ? "Practice" : "Exam"})</button>` : ""}
            <button class="btn btn-mint btn-lg" onclick="PagesCore.startDailyMode('study')">📖 Practice Mode (Đáp án ngay)</button>
            <button class="btn btn-primary btn-lg" onclick="PagesCore.startDailyMode('exam')">⏱ Exam Mode (Thi thật ${Math.max(20, Math.round(dq.question_ids.length * 0.7))}p)</button>
          </div>
        </div>
        <div class="hero-art">${Mascots.goat(attempt ? "celebrate" : "welcome", 114)}</div>
      </div>

      ${attempt ? `
        <div class="card card-mint mb-2">
          <div class="flex-between">
            <div>
              <h3 style="margin:0">🎉 Bạn đã hoàn thành Daily Quiz hôm nay!</h3>
              <p class="text-muted" style="margin:4px 0 0">Điểm: <strong>${attempt.score_10}/10 (${attempt.score_percent}%)</strong> • Đúng ${attempt.correct_count}/${attempt.total_questions} câu.</p>
            </div>
            <button class="btn btn-mint" onclick="QuizEngine.openSession(${session.id})">Xem chi tiết lời giải</button>
          </div>
        </div>` : ""}

      <div class="card">
        <h3 style="margin:0 0 10px">⚙️ Tùy chỉnh phạm vi & Tạo lại Daily Quiz hôm nay</h3>
        <div class="grid grid-3">
          <div class="field">
            <label>Chọn chương ôn hôm nay (bỏ trống = Toàn bộ)</label>
            <div id="dq-chaps" style="display:flex;flex-direction:column;gap:5px">
              ${chaps.map((c) => `<label style="font-size:13px;font-weight:600;display:flex;gap:6px"><input type="checkbox" value="${c.id}" checked /> ${API.esc(c.name)}</label>`).join("")}
            </div>
          </div>
          <div class="field">
            <label>Số lượng câu Daily Quiz</label>
            <select id="dq-count" class="select">
              <option value="50" selected>50 câu chuẩn mỗi ngày (Khuyên dùng)</option>
              <option value="30">30 câu ôn nhanh</option>
              <option value="20">20 câu khởi động</option>
              <option value="100">100 câu tổng ôn cường độ cao</option>
            </select>
          </div>
          <div class="field" style="justify-content:flex-end">
            <button class="btn btn-gold" style="margin-top:20px" onclick="PagesCore.regenDailyQuiz()">🔄 Tạo đề Daily Quiz mới & Chọn chế độ</button>
          </div>
        </div>
      </div>`;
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
      title: `Daily Quiz Mới (${count} câu cá nhân hóa)`,
      subtitle: "Ưu tiên câu sai, câu đến hạn Spaced Repetition và kiến thức chưa làm.",
      badge: "DAILY QUIZ",
      countLabel: `${count} câu`,
      timeLabel: `${Math.max(20, Math.round(count * 0.7))} phút (Exam Mode)`,
      backRoute: "daily-quiz",
      endpoint: "/api/daily-quiz/regenerate",
      payload: { chapter_ids: chaps, count },
    });
  }

  /* ==================== 5. MOCK EXAM & AI EXAM BUILDER ==================== */
  async function renderMockExam() {
    const root = document.getElementById("page-root");
    const curRes = await API.get("/api/curriculum");
    const chaps = curRes.data.subjects?.[0]?.chapters || [];

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="hero-badge">🧪 MOCK EXAM BUILDER • ĐỀ LUYỆN TẬP MÔ PHỎNG</div>
          <h1 class="hero-title">Tạo Đề Thi Thử Mô Phỏng Theo Cấu Trúc Thực Tế</h1>
          <p class="hero-desc">
            Tùy chỉnh số lượng câu (20 / 50 / 100 / tùy ý), thời gian đếm ngược, phạm vi chương, tỷ lệ câu gốc vs câu mở rộng và mức độ tư duy Bloom.
            <em>Lưu ý: Đề tạo tại đây luôn ghi rõ là Đề luyện tập, tách biệt hoàn toàn với Đề thi chính thức các năm!</em>
          </p>
        </div>
        <div class="hero-art">${Mascots.goat("thinking", 104)}</div>
      </div>

      <div class="grid grid-3 mb-2">
        <div class="card card-rose card-interactive" role="button" tabindex="0" style="cursor:pointer" onclick="PagesCore.quickMock(50, 35, 'Thử Thách Vận Dụng & Vận Dụng Cao (50 câu / 35 phút)', ['van_dung', 'van_dung_cao'], 0)">
          <span class="badge badge-red">🔥 Preset Khó</span>
          <h3 style="margin:8px 0 4px">Thử thách Vận dụng cao (50 câu)</h3>
          <p class="text-small">35 phút • 100% câu Vận dụng & Vận dụng cao toàn 4 bài.</p>
        </div>
        <div class="card card-gold card-interactive" role="button" tabindex="0" style="cursor:pointer" onclick="PagesCore.quickMock(50, 35, 'Thi thử Cuối kỳ chuẩn (50 câu / 35 phút)')">
          <span class="badge badge-gold">Preset 2</span>
          <h3 style="margin:8px 0 4px">Đề Cuối kỳ chuẩn (50 câu)</h3>
          <p class="text-small">35 phút • Bao phủ đều cả 4 bài Vi sinh đại cương.</p>
        </div>
        <div class="card card-mint card-interactive" role="button" tabindex="0" style="cursor:pointer" onclick="PagesCore.quickMock(100, 60, 'Tổng ôn Đại hội 100 câu (60 phút)')">
          <span class="badge badge-mint">Preset 3</span>
          <h3 style="margin:8px 0 4px">Tổng ôn Siêu tốc (100 câu)</h3>
          <p class="text-small">60 phút • Kiểm tra sức bền & độ phủ toàn môn trước ngày thi.</p>
        </div>
      </div>

      <div class="card">
        <h3 style="margin:0 0 14px">🎛 Cấu hình Đề Thi Thử Tùy Chỉnh</h3>
        <div class="grid grid-2">
          <div>
            <div class="field">
              <label>Tên đề luyện tập</label>
              <input id="mk-title" class="input" value="Đề Thi Thử Tổng Hợp Vi Sinh Y1 — Xuân 2027" />
            </div>
            <div class="grid grid-2">
              <div class="field">
                <label>Số lượng câu hỏi</label>
                <input id="mk-count" type="number" class="input" value="50" min="10" max="120" />
              </div>
              <div class="field">
                <label>Thời gian làm bài (phút)</label>
                <input id="mk-time" type="number" class="input" value="35" min="5" max="180" />
              </div>
            </div>
            <div class="field">
              <label>Tỷ lệ câu Gốc (Đề cũ + Giáo trình): <strong id="mk-ratio-lbl">50%</strong> (còn lại: Bộ Nâng cao / Mở rộng)</label>
              <input id="mk-ratio" type="range" min="0" max="100" value="50" oninput="document.getElementById('mk-ratio-lbl').textContent=this.value+'%'" />
            </div>
          </div>
          <div>
            <div class="field">
              <label>Phạm vi Chương / Bài</label>
              <div id="mk-chaps" style="display:flex;flex-direction:column;gap:6px;background:var(--surface-tint);padding:10px;border-radius:12px">
                ${chaps.map((c) => `<label style="font-size:13px;font-weight:600;display:flex;gap:6px"><input type="checkbox" value="${c.id}" checked /> ${API.esc(c.name)} (${c.question_count} câu)</label>`).join("")}
              </div>
            </div>
            <div class="field">
              <label>Mức độ khó Bloom</label>
              <div id="mk-diffs" class="flex-wrap">
                <label style="font-size:13px;font-weight:600"><input type="checkbox" value="nhan_biet" checked /> Nhận biết</label>
                <label style="font-size:13px;font-weight:600"><input type="checkbox" value="thong_hieu" checked /> Thông hiểu</label>
                <label style="font-size:13px;font-weight:600"><input type="checkbox" value="van_dung" checked /> Vận dụng</label>
                <label style="font-size:13px;font-weight:600"><input type="checkbox" value="van_dung_cao" checked /> Vận dụng cao</label>
              </div>
            </div>
          </div>
        </div>
        <button class="btn btn-primary btn-lg mt-2" onclick="PagesCore.createCustomMock()">🚀 Tạo đề & Chọn chế độ làm bài</button>
      </div>`;
  }

  function quickMock(count, time_limit_min, title, difficulties = [], original_ratio = 50) {
    QuizEngine.openModeSelector({
      title,
      subtitle: "Đề luyện tập mô phỏng — chọn Practice Mode để học & kiểm tra đáp án ngay, hoặc Exam Mode để thi bấm giờ thật.",
      badge: "MOCK EXAM",
      countLabel: `${count} câu`,
      timeLabel: `${time_limit_min} phút (Exam Mode)`,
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
      subtitle: `Đề tùy chỉnh ${count} câu (${original_ratio}% đề gốc + ${100 - original_ratio}% mở rộng/nâng cao) — chọn Practice Mode hoặc Exam Mode bên dưới.`,
      badge: "MOCK EXAM TÙY CHỈNH",
      countLabel: `${count} câu`,
      timeLabel: `${time_limit_min} phút (Exam Mode)`,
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
