/**
 * YÊ XINH Dedicated Antibiotic Study Center (Section IX — 100% Grounded in Provided YDS Files!)
 * Tabs:
 *  1. Hệ thống hóa kiến thức (22 nhóm, 105 thuốc, sơ đồ thực tế Slide 2026 & Giáo trình)
 *  2. Flashcards 8 dạng (3D flip + SM-2 Spaced Repetition)
 *  3. Active Recall (ĐỦ CẢ 7 DẠNG kiểm tra chủ động + chấm & ghi nhận Mastery thật!)
 *  4. Trắc nghiệm Kháng sinh (10 / 20 / 50 / 100 câu theo nhóm/khía cạnh)
 *  5. 5 Bảng Tổng hợp Ghi nhớ (có chế độ Ẩn/Hiện cột tự nhẩm!)
 *  6. Daily Antibiotic Review & Theo dõi Tiến độ Ghi nhớ Nghiêm ngặt
 */
window.PagesAntibiotics = (() => {
  let cache = null;
  let activeTab = "overview";

  // Flashcard state
  let fcList = [];
  let fcIdx = 0;
  let fcFlipped = false;
  let fcTypeFilter = "all";
  let fcGroupFilter = "";
  let fcOnlyDue = false;
  let fcKeyHandler = null;

  function cleanup() {
    if (fcKeyHandler) {
      window.removeEventListener("keydown", fcKeyHandler);
      fcKeyHandler = null;
    }
  }

  // Active Recall state
  let arMode = "identify";
  let arData = [];
  let arState = {};

  // Comparison table state
  let cmpTableIdx = 1;
  let cmpHideCol = false;

  function statusBadge(st) {
    const map = {
      unseen: ["Chưa học", "badge-gray"],
      learning: ["Đang học", "badge-sky"],
      needs_review: ["Cần ôn lại", "badge-red"],
      mastered: ["Đã ghi nhớ ✓", "badge-sage"],
    };
    const [lbl, cls] = map[st] || map.unseen;
    return `<span class="badge ${cls}">${lbl}</span>`;
  }

  function normText(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  async function render(tab = null) {
    cleanup();
    if (tab) activeTab = tab;
    const root = document.getElementById("page-root");
    const res = await API.get("/api/antibiotics/overview");
    if (!res.ok) { root.innerHTML = API.renderError(res.data.error || "Không tải được dữ liệu Thuốc Kháng Sinh."); return; }
    cache = res.data;
    const st = cache.stats;

    root.innerHTML = `
      <div class="hero-banner abx-hero">
        <div>
          <div class="hero-badge">💊 CHUYÊN KHU HỌC THUỘC KHÁNG SINH • 100% TỪ FILE ĐÃ CUNG CẤP</div>
          <h1 class="hero-title">Góc Dược Lý Kháng Sinh — Bé Dê Học Thuộc Siêu Nhanh</h1>
          <p class="hero-desc">
            Hệ thống hóa trọn vẹn <strong>${st.total_groups} nhóm/phân nhóm</strong>, <strong>${st.total_drugs} thuốc đại diện</strong>
            và <strong>${st.total_flashcards} flashcard 8 dạng</strong> trích nguyên bản từ <em>Slide Thuốc Kháng Sinh Y1 2026</em>,
            <em>Giáo trình Vi sinh YDS (tr. 31–67)</em> và <em>Bảng Simson</em>. Không bịa thuốc ngoài tài liệu!
          </p>
          <div class="flex-wrap" style="gap:8px">
            <span class="badge badge-sage">Đã thuộc: ${st.group_statuses.mastered}/${st.total_groups} nhóm • ${st.drug_statuses.mastered}/${st.total_drugs} thuốc</span>
            <span class="badge badge-sky">Đang học: ${st.group_statuses.learning} nhóm</span>
            <span class="badge badge-red">Cần ôn lại: ${st.group_statuses.needs_review} nhóm</span>
            <span class="badge badge-gold">Độ chính xác ôn: ${st.review_accuracy}% (${st.total_reviews} lượt)</span>
          </div>
        </div>
        <div class="hero-art">${Mascots.goat("antibiotic", 116)}</div>
      </div>

      <div class="tabs">
        <button class="tab-btn ${activeTab === "overview" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('overview')">📚 1. Hệ thống hóa (${st.total_groups} nhóm)</button>
        <button class="tab-btn ${activeTab === "flashcards" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('flashcards')">🃏 2. Flashcards (${st.total_flashcards} thẻ • 8 dạng)</button>
        <button class="tab-btn ${activeTab === "recall" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('recall')">🧠 3. Active Recall (7 dạng)</button>
        <button class="tab-btn ${activeTab === "quiz" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('quiz')">📝 4. Trắc nghiệm KS</button>
        <button class="tab-btn ${activeTab === "tables" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('tables')">📊 5. 5 Bảng So sánh</button>
        <button class="tab-btn ${activeTab === "daily" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('daily')">📅 6. Ôn hằng ngày & Tiến độ</button>
      </div>

      <div id="abx-tab-body"></div>`;

    await renderTabBody();
  }

  async function switchTab(tab) {
    activeTab = tab;
    render(tab);
  }

  async function renderTabBody() {
    const body = document.getElementById("abx-tab-body");
    if (!body || !cache) return;
    if (activeTab === "overview") renderOverviewTab(body);
    else if (activeTab === "flashcards") await renderFlashcardsTab(body);
    else if (activeTab === "recall") await renderActiveRecallTab(body);
    else if (activeTab === "quiz") renderQuizTab(body);
    else if (activeTab === "tables") renderTablesTab(body);
    else if (activeTab === "daily") await renderDailyTab(body);
  }

  /* ==================== TAB 1: SYSTEMATIZED EXPLORER ==================== */
  function renderOverviewTab(body) {
    const targetOpts = [
      ["all", "Tất cả 5 đích tác động"],
      ["vach", "1. Ức chế tổng hợp vách (Peptidoglycan)"],
      ["mang", "2. Tác động màng tế bào chất"],
      ["protein_30s", "3A. Ức chế Protein — 30S"],
      ["protein_50s", "3B. Ức chế Protein — 50S"],
      ["acid_nucleic", "4. Ức chế Acid Nucleic (DNA/RNA)"],
      ["bien_duong", "5. Ức chế Biến dưỡng (Folic) & Khác"],
    ];

    const figs = [
      ["/assets/study_figs/bai3_fig1_targets.jpg", "5 Đích tác động kháng sinh (Slide 2026 tr. 7)"],
      ["/assets/study_figs/bai3_fig2_betalactam.jpg", "Cây phân loại & Vòng β-lactam (Slide 2026 tr. 8)"],
      ["/assets/study_figs/bai3_fig4_cellwall_mech.jpg", "β-lactam vs Vancomycin (Slide 2026 tr. 75)"],
      ["/assets/study_figs/bai3_fig5_protein_mech.jpg", "Vị trí gắn 30S & 50S (Slide 2026 tr. 74)"],
      ["/assets/study_figs/bai3_fig3_cefiderocol.jpg", "Cefiderocol Siderophore 2026 (Slide tr. 14)"],
      ["/assets/study_figs/bai3_fig6_resistance.jpg", "Đích tác động vs 4 Cơ chế kháng (Slide tr. 66)"],
    ];

    body.innerHTML = `
      <div class="card card-soft mb-2">
        <div class="flex-between mb-1">
          <strong>📂 Nguồn tài liệu kháng sinh đang đồng bộ (100% từ thư mục của bạn):</strong>
          <span class="badge badge-mint">Không dùng dữ liệu ngoài tài liệu</span>
        </div>
        <div class="grid grid-3">
          ${cache.materials.map((m) => `
            <div style="background:#fff;padding:10px 12px;border-radius:12px;border:1px solid var(--border)">
              <div style="font-weight:700;font-size:13px">📄 ${API.esc(m.title)}</div>
              <div class="text-small">${API.esc(m.filename)} • Đồng bộ: ${API.esc((m.synced_at || "").slice(0, 10))}</div>
            </div>`).join("")}
        </div>
      </div>

      <div class="card mb-2">
        <div class="flex-between mb-1">
          <h3 style="margin:0">🖼 Sơ đồ trực quan trích từ Slide Thuốc Kháng Sinh 2026</h3>
          <span class="text-small">Nhấn vào hình để phóng to</span>
        </div>
        <div class="grid grid-3">
          ${figs.map(([src, cap]) => `
            <div class="card-interactive" style="cursor:zoom-in;border:1px solid var(--border);border-radius:14px;padding:8px;background:#fff;text-align:center" onclick="PagesAntibiotics.zoomFigure('${src}', '${API.esc(cap)}')">
              <img src="${src}" alt="${API.esc(cap)}" loading="lazy" style="width:100%;height:125px;object-fit:contain;border-radius:8px" />
              <div class="text-small mt-1" style="font-weight:700">${API.esc(cap)}</div>
            </div>`).join("")}
        </div>
      </div>

      <div class="card mb-2">
        <div class="grid grid-2">
          <input id="abx-search" class="input" placeholder="🔍 Tìm tên thuốc, nhóm thuốc, phổ vi khuẩn (MRSA, ESBL, Pseudomonas...), tác dụng phụ..." oninput="PagesAntibiotics.filterGroups()" />
          <select id="abx-target-sel" class="select" onchange="PagesAntibiotics.filterGroups()">
            ${targetOpts.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}
          </select>
        </div>
      </div>

      <div id="abx-groups-list" style="display:flex;flex-direction:column;gap:14px">
        ${cache.groups.map((g) => `
          <div class="card abx-group-card" data-target="${g.target_mechanism}" data-search="${API.esc((g.group_name + ' ' + g.subgroup_name + ' ' + g.spectrum + ' ' + g.adverse_effects + ' ' + g.drugs.map(d => d.drug_name).join(' ')).toLowerCase())}">
            <div class="flex-between mb-1">
              <div>
                <div class="flex-wrap" style="gap:6px;margin-bottom:4px">
                  <span class="badge badge-mint">${API.esc(g.target_label)}</span>
                  <span class="badge ${g.action_type.includes("Diệt") ? "badge-red" : "badge-gold"}">${API.esc(g.action_type)}</span>
                  ${statusBadge(g.progress.status)}
                </div>
                <h3 style="margin:0;font-size:16.5px">${API.esc(g.group_name)}</h3>
                <div class="text-small">${API.esc(g.subgroup_name)} • 📚 <em>${API.esc(g.source_ref)}</em></div>
              </div>
              <div class="flex-wrap">
                <button class="btn btn-soft btn-sm" onclick="PagesAntibiotics.openGroupFlashcards(${g.id})">🃏 Thẻ nhóm này</button>
              </div>
            </div>

            <div class="grid grid-2 mt-2" style="gap:12px">
              <div style="background:var(--surface-tint);padding:12px;border-radius:14px">
                <div style="font-weight:800;font-size:13px;color:var(--mint-dark)">⚙️ Cơ chế tác dụng</div>
                <div style="font-size:13.2px;margin-top:4px">${API.fmtRich(g.mechanism_detail)}</div>
                <div style="font-weight:800;font-size:13px;color:#1C6EA4;margin-top:10px">🦠 Phổ kháng khuẩn</div>
                <div style="font-size:13.2px;margin-top:4px">${API.fmtRich(g.spectrum)}</div>
              </div>
              <div style="background:#FFF6F7;padding:12px;border-radius:14px">
                <div style="font-weight:800;font-size:13px;color:var(--tet-red-dark)">⚠️ Tác dụng không mong muốn (ADR)</div>
                <div style="font-size:13.2px;margin-top:4px">${API.fmtRich(g.adverse_effects)}</div>
                <div style="font-weight:800;font-size:13px;color:var(--mai-text);margin-top:10px">🎯 Điểm phân biệt & Bẫy thi</div>
                <div style="font-size:13.2px;margin-top:4px">${API.fmtRich(g.distinction_points)}</div>
                ${g.slide_vs_book_note ? `<div class="text-small mt-1" style="background:#FFF7DC;padding:6px 8px;border-radius:8px;color:var(--mai-text)">📌 <strong>Slide 2026 vs Sách:</strong> ${API.esc(g.slide_vs_book_note)}</div>` : ""}
              </div>
            </div>

            <div class="mt-2">
              <strong style="font-size:13px">💊 Các thuốc đại diện trong tài liệu (${g.drugs.length} thuốc):</strong>
              <div class="table-wrap mt-1">
                <table class="yx-table">
                  <thead><tr><th>Tên thuốc</th><th>Phân nhóm / Thế hệ</th><th>Đường dùng</th><th>Điểm nổi bật & ADR</th><th>Trạng thái</th></tr></thead>
                  <tbody>
                    ${g.drugs.map((d) => `
                      <tr>
                        <td><strong>${API.esc(d.drug_name)}</strong> ${d.is_highlighted_slide ? `<span class="badge badge-red" title="Được khoanh đỏ / nhấn mạnh trên Slide 2026">Slide★</span>` : ""}</td>
                        <td>${API.esc(d.generation_or_subgroup)}</td>
                        <td>${API.esc(d.route)}</td>
                        <td><div>${API.esc(d.key_feature)}</div><div class="text-small" style="color:var(--tet-red-dark)">ADR: ${API.esc(d.adr_note)}</div></td>
                        <td>${statusBadge(d.progress.status)}</td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </div>`).join("")}
      </div>`;
  }

  function zoomFigure(src, cap) {
    App.openLightbox(src, cap);
  }

  function filterGroups() {
    const q = (document.getElementById("abx-search")?.value || "").toLowerCase().trim();
    const tgt = document.getElementById("abx-target-sel")?.value || "all";
    document.querySelectorAll(".abx-group-card").forEach((el) => {
      const okT = tgt === "all" || el.dataset.target === tgt;
      const okQ = !q || el.dataset.search.includes(q);
      el.style.display = (okT && okQ) ? "" : "none";
    });
  }

  function openGroupFlashcards(groupId) {
    fcGroupFilter = String(groupId);
    fcTypeFilter = "all";
    switchTab("flashcards");
  }

  /* ==================== TAB 2: 8-TYPE FLASHCARDS (3D FLIP) ==================== */
  async function renderFlashcardsTab(body) {
    const qs = new URLSearchParams();
    if (fcTypeFilter !== "all") qs.set("card_type", fcTypeFilter);
    if (fcGroupFilter) qs.set("group_id", fcGroupFilter);
    if (fcOnlyDue) qs.set("only_due", "1");

    const res = await API.get(`/api/antibiotics/flashcards?${qs.toString()}`);
    fcList = res.data.flashcards || [];
    if (fcIdx >= fcList.length) fcIdx = 0;
    fcFlipped = false;

    const types = [
      ["all", "Tất cả 8 dạng thẻ"],
      ["group_to_drugs", "1. Tên nhóm → Thuốc đại diện"],
      ["drug_to_group", "2. Tên thuốc → Nhóm thuốc"],
      ["group_to_mech", "3. Nhóm thuốc → Cơ chế"],
      ["mech_to_group", "4. Cơ chế → Nhóm kháng sinh"],
      ["group_to_spectrum", "5. Nhóm thuốc → Phổ kháng khuẩn"],
      ["adr_to_group", "6. Tác dụng phụ (ADR) → Nhóm thuốc"],
      ["feature_to_group", "7. Đặc điểm riêng → Tên nhóm"],
      ["distinction_pair", "8. Phân biệt 2 nhóm dễ nhầm"],
    ];

    body.innerHTML = `
      <div class="card mb-2">
        <div class="grid grid-3">
          <div class="field" style="margin:0">
            <label>Dạng Flashcard (8 dạng chuẩn)</label>
            <select class="select" onchange="PagesAntibiotics.setFcFilter(this.value, null, null)">
              ${types.map(([v, l]) => `<option value="${v}" ${fcTypeFilter === v ? "selected" : ""}>${l}</option>`).join("")}
            </select>
          </div>
          <div class="field" style="margin:0">
            <label>Lọc theo Nhóm kháng sinh</label>
            <select class="select" onchange="PagesAntibiotics.setFcFilter(null, this.value, null)">
              <option value="">Tất cả 22 nhóm</option>
              ${cache.groups.map((g) => `<option value="${g.id}" ${fcGroupFilter === String(g.id) ? "selected" : ""}>${API.esc(g.group_name)}</option>`).join("")}
            </select>
          </div>
          <div class="field" style="margin:0;justify-content:flex-end">
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;margin-top:20px">
              <input type="checkbox" ${fcOnlyDue ? "checked" : ""} onchange="PagesAntibiotics.setFcFilter(null, null, this.checked)" />
              <strong>Chỉ hiện thẻ Chưa nhớ / Đến hạn ôn</strong>
            </label>
          </div>
        </div>
      </div>
      <div class="kbd-bar">
        <div class="kbd-hints">
          <span>⌨️ Phím tắt Flashcard:</span>
          <span><span class="kbd-key">Space</span> Lật thẻ</span>
          <span><span class="kbd-key">←</span> <span class="kbd-key">→</span> Chuyển thẻ</span>
          <span><span class="kbd-key">1</span> Chưa nhớ</span>
          <span><span class="kbd-key">2</span> Cần ôn lại</span>
          <span><span class="kbd-key">3</span> Đã nhớ</span>
        </div>
      </div>
      <div id="fc-stage"></div>`;
    bindFlashcardKeys();
    drawFlashcard();
  }

  function bindFlashcardKeys() {
    cleanup();
    fcKeyHandler = (e) => {
      if (activeTab !== "flashcards" || !fcList.length) return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (!document.getElementById("modal-root")?.classList.contains("hidden")) return;
      const cur = fcList[fcIdx];
      if (!cur) return;
      if (e.code === "Space") { e.preventDefault(); flipCard(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); moveCard(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); moveCard(-1); }
      else if (e.key === "1") { e.preventDefault(); rateCard(cur.id, "forgot"); }
      else if (e.key === "2") { e.preventDefault(); rateCard(cur.id, "review"); }
      else if (e.key === "3") { e.preventDefault(); rateCard(cur.id, "remembered"); }
    };
    window.addEventListener("keydown", fcKeyHandler);
  }

  function setFcFilter(type, gid, due) {
    if (type !== null) fcTypeFilter = type;
    if (gid !== null) fcGroupFilter = gid;
    if (due !== null) fcOnlyDue = due;
    fcIdx = 0;
    renderTabBody();
  }

  function drawFlashcard() {
    const stage = document.getElementById("fc-stage");
    if (!stage) return;
    if (!fcList.length) {
      stage.innerHTML = `<div class="card" style="text-align:center;padding:36px">${Mascots.goat("celebrate", 96)}<h3>Không còn thẻ nào trong bộ lọc này!</h3><p class="text-muted">Bạn có thể bỏ lọc "Chỉ hiện thẻ đến hạn" hoặc chuyển sang Active Recall để kiểm tra trí nhớ sâu.</p></div>`;
      return;
    }
    const c = fcList[fcIdx];
    stage.innerHTML = `
      <div class="flex-between mb-2" style="max-width:680px;margin:0 auto 12px">
        <span class="badge badge-lav">Thẻ ${fcIdx + 1} / ${fcList.length} • ${API.esc(c.card_type_label)}</span>
        <div class="flex-wrap" style="gap:6px">
          ${statusBadge(c.user_status)}
          <span class="text-small">Chuỗi đúng: ${c.correct_streak}</span>
        </div>
      </div>

      <div class="fc-scene">
        <div id="fc-card-el" class="fc-card ${fcFlipped ? "flipped" : ""}" onclick="PagesAntibiotics.flipCard()">
          <div class="fc-face fc-front">
            <div class="flex-between">
              <span class="badge badge-gold">MẶT TRƯỚC • TỰ NHẨM TRƯỚC KHI LẬT</span>
              <span class="text-small">Nhấn thẻ để lật ↻</span>
            </div>
            <div class="fc-body" style="font-size:18px;font-weight:700;text-align:center">${API.fmtRich(c.front)}</div>
            <div class="flex-between">
              <span class="text-small">💡 Gợi ý: ${API.esc(c.hint || "Hãy thử nhớ lại tên thuốc, cơ chế và đặc điểm riêng!")}</span>
              <span class="text-small">📚 ${API.esc(c.source_ref || "")}</span>
            </div>
          </div>
          <div class="fc-face fc-back">
            <div class="flex-between">
              <span class="badge badge-mint">MẶT SAU • ĐÁP ÁN TỪ TÀI LIỆU GỐC</span>
              <span class="text-small">Nhấn thẻ để lật lại ↻</span>
            </div>
            <div class="fc-body">${API.fmtRich(c.back)}</div>
            <div class="text-small">📚 Nguồn đối chiếu: ${API.esc(c.source_ref || "Slide KS 2026 & Giáo trình YDS")}</div>
          </div>
        </div>
      </div>

      <div class="flex-wrap mt-3" style="justify-content:center;gap:10px">
        <button class="btn btn-ghost" onclick="PagesAntibiotics.moveCard(-1)">← Thẻ trước</button>
        <button class="btn btn-danger" onclick="PagesAntibiotics.rateCard(${c.id}, 'forgot')">❌ Chưa nhớ (Ôn lại sớm)</button>
        <button class="btn btn-gold" onclick="PagesAntibiotics.rateCard(${c.id}, 'review')">🔁 Cần ôn lại</button>
        <button class="btn btn-mint" onclick="PagesAntibiotics.rateCard(${c.id}, 'remembered')">✅ Đã nhớ</button>
        <button class="btn btn-ghost" onclick="PagesAntibiotics.moveCard(1)">Thẻ sau →</button>
      </div>
      <p class="text-small" style="text-align:center;margin-top:8px">
        📌 Quy tắc chặt chẽ: Đánh dấu "Đã nhớ" sẽ nâng lịch ôn ngắt quãng SM-2; để đạt trạng thái <strong>Đã ghi nhớ ✓</strong> cho Nhóm/Thuốc, bạn cần vượt qua kiểm tra chủ động ở tab <strong>Active Recall</strong>!
      </p>`;
  }

  function flipCard() {
    fcFlipped = !fcFlipped;
    document.getElementById("fc-card-el")?.classList.toggle("flipped", fcFlipped);
  }

  function moveCard(delta) {
    if (!fcList.length) return;
    fcIdx = (fcIdx + delta + fcList.length) % fcList.length;
    fcFlipped = false;
    drawFlashcard();
  }

  async function rateCard(fid, rating) {
    const res = await API.post(`/api/antibiotics/flashcards/${fid}/rate`, { rating });
    if (res.ok) {
      fcList[fcIdx].user_status = res.data.status;
      if (rating === "remembered") API.toast("Tuyệt vời! Bé Dê đã cập nhật lịch ôn ngắt quãng SM-2 🐐✨", "ok");
      else API.toast("Đã ghi vào danh sách ưu tiên ôn lại!", "info");
      moveCard(1);
    }
  }

  /* ==================== TAB 3: ALL 7 ACTIVE RECALL DRILLS ==================== */
  async function renderActiveRecallTab(body) {
    const modes = [
      ["blank", "Dạng 1: Điền từ còn thiếu"],
      ["reverse", "Dạng 2: Nhớ ngược (Gõ tên thuốc)"],
      ["identify", "Dạng 3: Nhận diện nhóm thuốc"],
      ["mechanism", "Dạng 4: Nhớ cơ chế tác dụng"],
      ["match", "Dạng 5: Ghép đôi tương tác"],
      ["distinguish", "Dạng 6: Phân biệt 2 nhóm"],
      ["table_cloze", "Dạng 7: Điền khuyết bảng tổng hợp"],
    ];

    const res = await API.get(`/api/antibiotics/active-recall?mode=${arMode}`);
    arData = res.data.exercises || [];
    arState = { idx: 0, results: [], matchLeft: null, matchedIds: new Set(), distIdx: 0 };

    body.innerHTML = `
      <div class="card card-lav mb-2">
        <div class="flex-between mb-2">
          <div>
            <h3 style="margin:0">🧠 Active Recall — 7 Dạng Kiểm Tra Trí Nhớ Chủ Động</h3>
            <p class="text-small" style="margin:2px 0 0">Buộc não bộ tự truy xuất kiến thức trước khi xem đáp án. Vượt qua kiểm tra ở đây sẽ ghi nhận <strong>recall_passes</strong> để mở khóa trạng thái <strong>Đã ghi nhớ ✓</strong>!</p>
          </div>
          <button class="btn btn-soft btn-sm" onclick="PagesAntibiotics.setRecallMode('${arMode}')">🔀 Đổi bộ câu hỏi mới</button>
        </div>
        <div class="flex-wrap" style="gap:6px">
          ${modes.map(([m, lbl]) => `<button class="btn btn-sm ${arMode === m ? "btn-primary" : "btn-ghost"}" onclick="PagesAntibiotics.setRecallMode('${m}')">${lbl}</button>`).join("")}
        </div>
      </div>
      <div id="ar-stage"></div>`;
    drawRecallStage();
  }

  function setRecallMode(m) {
    arMode = m;
    renderTabBody();
  }

  function drawRecallStage() {
    const st = document.getElementById("ar-stage");
    if (!st) return;

    // MODE 1: FILL IN THE BLANK
    if (arMode === "blank") {
      st.innerHTML = `
        <div class="grid grid-2">
          ${arData.map((ex, i) => `
            <div class="card" id="blank-card-${i}">
              <div style="font-weight:700;margin-bottom:8px">${API.fmtRich(ex.prompt)}</div>
              ${ex.fields.map((f) => f.blank
                ? `<div class="field"><label>${API.esc(f.label)} (Điền vào ô trống)</label>
                     <input class="input blank-inp" data-idx="${i}" placeholder="Nhập tên nhóm/phân nhóm..." /></div>`
                : `<div class="text-small mb-1"><strong>${API.esc(f.label)}:</strong> ${API.esc(f.value)}</div>`).join("")}
              <div class="blank-fb mt-1 text-small"></div>
            </div>`).join("")}
        </div>
        <div class="mt-2"><button class="btn btn-primary btn-lg" onclick="PagesAntibiotics.gradeBlank()">✅ Chấm bài Điền từ & Lưu tiến độ</button></div>`;
      return;
    }

    // MODE 2: REVERSE RECALL (Type representative drugs for a group!)
    if (arMode === "reverse") {
      st.innerHTML = `
        <div class="grid grid-2">
          ${arData.map((ex, i) => `
            <div class="card" id="rev-card-${i}">
              <span class="badge badge-mint">${API.esc(ex.target_label)}</span>
              <h3 style="margin:6px 0 4px">${API.esc(ex.group_name)}</h3>
              <p class="text-small">Hãy tự nhớ và nhập ít nhất <strong>${ex.required_count} thuốc đại diện</strong> (cách nhau bằng dấu phẩy):</p>
              <input class="input rev-inp" data-idx="${i}" placeholder="Ví dụ: Vancomycin, Teicoplanin..." />
              <div class="text-small mt-1">💡 ${API.esc(ex.hint)}</div>
              <div class="rev-fb mt-1 text-small"></div>
            </div>`).join("")}
        </div>
        <div class="mt-2"><button class="btn btn-primary btn-lg" onclick="PagesAntibiotics.gradeReverse()">✅ Kiểm tra Nhớ ngược & Lưu tiến độ</button></div>`;
      return;
    }

    // MODE 3 & 4: IDENTIFY GROUP / MECHANISM TO GROUP
    if (arMode === "identify" || arMode === "mechanism") {
      const ex = arData[arState.idx];
      if (!ex) {
        const okCnt = arState.results.filter((r) => r.is_correct).length;
        st.innerHTML = `<div class="card" style="text-align:center;padding:30px">
          ${Mascots.goat(okCnt >= arData.length * 0.7 ? "celebrate" : "encourage", 104)}
          <h2>Hoàn thành ${okCnt} / ${arData.length} câu!</h2>
          <p class="text-muted">Kết quả đã được ghi nhận vào hệ thống theo dõi ghi nhớ nghiêm ngặt (Strict Mastery).</p>
          <button class="btn btn-primary" onclick="PagesAntibiotics.setRecallMode('${arMode}')">🔁 Luyện vòng tiếp theo</button>
        </div>`;
        return;
      }
      st.innerHTML = `
        <div class="card" style="max-width:740px;margin:0 auto">
          <div class="flex-between mb-2">
            <span class="badge badge-red">Câu ${arState.idx + 1} / ${arData.length}</span>
            <span class="text-small">📚 ${API.esc(ex.source_ref || "")}</span>
          </div>
          ${arMode === "identify"
            ? `<div style="text-align:center;padding:12px 0">
                 <div class="text-muted">Thuốc kháng sinh dưới đây thuộc nhóm nào?</div>
                 <h2 style="font-size:24px;color:var(--tet-red);margin:6px 0">${API.esc(ex.drug_name)}</h2>
                 <span class="badge badge-gold">Đường dùng: ${API.esc(ex.route)}</span>
               </div>`
            : `<div style="background:var(--surface-tint);padding:16px;border-radius:14px;margin-bottom:14px">
                 <span class="badge badge-mint mb-1">${API.esc(ex.action_type)}</span>
                 <div style="font-weight:700;font-size:15.5px">"${API.esc(ex.clue)}"</div>
               </div>`}
          <div class="opt-list">
            ${ex.options.map((opt, oi) => `
              <button class="opt-btn ar-mc-btn" onclick="PagesAntibiotics.pickRecallChoice(${oi}, this)">
                <span class="opt-key">${["A", "B", "C", "D"][oi]}</span>
                <div>${API.esc(opt)}</div>
              </button>`).join("")}
          </div>
          <div id="ar-mc-fb" class="mt-2"></div>
        </div>`;
      return;
    }

    // MODE 5: INTERACTIVE MATCHING GAME
    if (arMode === "match") {
      if (!arState.rightShuffled) {
        arState.rightShuffled = [...arData].sort(() => Math.random() - 0.5);
      }
      const done = arState.matchedIds.size >= arData.length;
      st.innerHTML = `
        <div class="card">
          <div class="flex-between mb-2">
            <div><strong>Ghép đúng từng Nhóm kháng sinh (cột trái) với Thuốc đại diện tương ứng (cột phải):</strong></div>
            <span class="badge badge-mint">Đã ghép: ${arState.matchedIds.size} / ${arData.length}</span>
          </div>
          ${done ? `<div class="card-mint mb-2" style="padding:14px;border-radius:14px;text-align:center">
            ${Mascots.goat("celebrate", 76)}
            <h3 style="margin:6px 0">Xuất sắc! Bạn đã ghép đúng 100% các nhóm kháng sinh! 🎉</h3>
            <button class="btn btn-mint btn-sm" onclick="PagesAntibiotics.setRecallMode('match')">🔀 Chơi ván mới</button>
          </div>` : ""}
          <div class="match-grid">
            <div style="display:flex;flex-direction:column;gap:8px">
              ${arData.map((p) => {
                const isM = arState.matchedIds.has(p.group_id);
                const isP = arState.matchLeft === p.group_id;
                return `<button class="match-item ${isM ? "matched" : isP ? "picked" : ""}" ${isM ? "disabled" : ""} onclick="PagesAntibiotics.pickMatch('L', ${p.group_id})">💊 ${API.esc(p.left)}</button>`;
              }).join("")}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${arState.rightShuffled.map((p) => {
                const isM = arState.matchedIds.has(p.group_id);
                return `<button class="match-item ${isM ? "matched" : ""}" ${isM ? "disabled" : ""} onclick="PagesAntibiotics.pickMatch('R', ${p.group_id})">🧪 ${API.esc(p.right)}</button>`;
              }).join("")}
            </div>
          </div>
        </div>`;
      return;
    }

    // MODE 6: DISTINGUISH TWO EASILY CONFUSED GROUPS
    if (arMode === "distinguish") {
      const pair = arData[arState.distIdx || 0] || arData[0];
      st.innerHTML = `
        <div class="tabs">
          ${arData.map((p, i) => `<button class="tab-btn ${(arState.distIdx || 0) === i ? "active" : ""}" onclick="PagesAntibiotics.pickDistPair(${i})">Cặp ${i + 1}: ${API.esc(p.left.split(" ")[0])} vs ${API.esc(p.right.split(" ")[0])}</button>`).join("")}
        </div>
        <div class="card">
          <div class="flex-between mb-2">
            <h3 style="margin:0">⚖️ Phân biệt: <span style="color:var(--tet-red)">${API.esc(pair.left)}</span> vs <span style="color:var(--mint-dark)">${API.esc(pair.right)}</span></h3>
            <span class="text-small">📚 ${API.esc(pair.source_ref)}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${pair.items.map((it, ii) => `
              <div class="flex-between" id="dist-row-${ii}" style="padding:12px 14px;border-radius:14px;background:var(--surface-tint);border:1px solid var(--border)">
                <div style="flex:1;font-weight:600;padding-right:12px">${ii + 1}. ${API.esc(it.text)}</div>
                <div class="flex-wrap" style="gap:6px">
                  <button class="btn btn-sm btn-ghost dist-btn-${ii}" onclick="PagesAntibiotics.answerDist(${ii}, 'left', '${it.ans}')">${API.esc(pair.left.split(" (")[0])}</button>
                  <button class="btn btn-sm btn-ghost dist-btn-${ii}" onclick="PagesAntibiotics.answerDist(${ii}, 'right', '${it.ans}')">${API.esc(pair.right.split(" (")[0])}</button>
                </div>
              </div>`).join("")}
          </div>
        </div>`;
      return;
    }

    // MODE 7: TABLE CLOZE (Hide cells in Master Table for student to recall & type/check!)
    if (arMode === "table_cloze") {
      st.innerHTML = `
        <div class="card">
          <h3 style="margin:0 0 8px">📋 Dạng 7: Kiểm tra Tổng hợp — Tự điền lại ô bị ẩn trong Bảng Kháng Sinh</h3>
          <p class="text-small mb-2">Gõ lại kiến thức bạn nhớ vào các ô trống (hoặc nhấn "Xem gợi ý"), sau đó bấm Chấm điểm để cập nhật mức độ ghi nhớ.</p>
          <div class="table-wrap">
            <table class="yx-table">
              <thead><tr><th>Nhóm kháng sinh</th><th>Thuốc đại diện</th><th>Đích tác động</th><th>ADR kinh điển</th></tr></thead>
              <tbody>
                ${arData.map((row, i) => `
                  <tr>
                    <td><strong>${API.esc(row.group_name)}</strong></td>
                    <td>${row.hidden_col === "drugs"
                      ? `<input class="input tc-inp" data-idx="${i}" placeholder="Gõ 1–2 thuốc đại diện..." /><div class="tc-fb text-small mt-1"></div>`
                      : API.esc(row.drugs)}</td>
                    <td>${row.hidden_col === "target"
                      ? `<input class="input tc-inp" data-idx="${i}" placeholder="VD: vách / màng / 30S / 50S / DNA..." /><div class="tc-fb text-small mt-1"></div>`
                      : API.esc(row.target)}</td>
                    <td>${row.hidden_col === "adr"
                      ? `<input class="input tc-inp" data-idx="${i}" placeholder="Nhập từ khóa ADR chính..." /><div class="tc-fb text-small mt-1"></div>`
                      : API.esc(row.adr)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
          <button class="btn btn-primary btn-lg mt-2" onclick="PagesAntibiotics.gradeTableCloze()">✅ Chấm bảng Tổng hợp & Lưu tiến độ</button>
        </div>`;
    }
  }

  async function gradeBlank() {
    const results = [];
    document.querySelectorAll(".blank-inp").forEach((inp) => {
      const i = Number(inp.dataset.idx);
      const ex = arData[i];
      const field = ex.fields.find((f) => f.blank);
      const userVal = normText(inp.value);
      const expectedList = [field.expected, ...(field.alt_answers || [])].map(normText).filter(Boolean);
      const ok = userVal.length >= 3 && expectedList.some((e) => e.includes(userVal) || userVal.includes(e.split(" ")[0]));
      results.push({ group_id: ex.group_id, drug_id: ex.drug_id, is_correct: ok });
      const fb = document.querySelector(`#blank-card-${i} .blank-fb`);
      fb.innerHTML = ok
        ? `<span class="badge badge-sage">Đúng ✓ — ${API.esc(field.expected)}</span>`
        : `<span class="badge badge-red">Chưa khớp — Đáp án: ${API.esc(field.expected)}</span>`;
    });
    const okCnt = results.filter((r) => r.is_correct).length;
    await API.post("/api/antibiotics/active-recall/submit", { activity_type: "recall_blank", results });
    API.toast(`Hoàn thành Điền từ: ${okCnt}/${results.length} đúng! Đã lưu tiến độ.`, okCnt >= results.length / 2 ? "ok" : "info");
  }

  async function gradeReverse() {
    const results = [];
    document.querySelectorAll(".rev-inp").forEach((inp) => {
      const i = Number(inp.dataset.idx);
      const ex = arData[i];
      const typed = inp.value.split(/[,;\n]+/).map(normText).filter((x) => x.length >= 3);
      const expNorm = ex.expected_drugs.map(normText);
      const matched = new Set();
      typed.forEach((t) => {
        expNorm.forEach((e, idx) => {
          if (e.includes(t) || t.includes(e.split(" ")[0])) matched.add(idx);
        });
      });
      const ok = matched.size >= Math.min(2, ex.required_count);
      results.push({ group_id: ex.group_id, is_correct: ok });
      const fb = document.querySelector(`#rev-card-${i} .rev-fb`);
      fb.innerHTML = `<span class="badge ${ok ? "badge-sage" : "badge-red"}">Khớp ${matched.size}/${ex.expected_drugs.length} thuốc</span>
        <div class="mt-1"><strong>Đầy đủ theo tài liệu:</strong> ${API.esc(ex.expected_drugs.join(", "))}</div>`;
    });
    const okCnt = results.filter((r) => r.is_correct).length;
    await API.post("/api/antibiotics/active-recall/submit", { activity_type: "recall_reverse", results });
    API.toast(`Nhớ ngược: Đạt ${okCnt}/${results.length} nhóm! Đã lưu vào hệ thống Mastery.`, "ok");
  }

  async function pickRecallChoice(optIdx, btn) {
    const ex = arData[arState.idx];
    const picked = ex.options[optIdx];
    const ok = picked === ex.answer;
    document.querySelectorAll(".ar-mc-btn").forEach((b, i) => {
      b.disabled = true;
      if (ex.options[i] === ex.answer) b.classList.add("correct");
      else if (i === optIdx && !ok) b.classList.add("wrong");
    });
    arState.results.push({ group_id: ex.group_id, drug_id: ex.drug_id || null, is_correct: ok });
    await API.post("/api/antibiotics/active-recall/submit", {
      activity_type: arMode === "identify" ? "recall_identify" : "recall_mech",
      results: [{ group_id: ex.group_id, drug_id: ex.drug_id || null, is_correct: ok }],
    });
    const fb = document.getElementById("ar-mc-fb");
    fb.innerHTML = `
      <div class="explain-box ${ok ? "" : "is-wrong"}">
        ${Mascots.goat(ok ? "happy" : "encourage", 56)}
        <div style="flex:1">
          <strong>${ok ? "Chính xác! Đã cộng điểm Mastery ✓" : `Chưa đúng! Đáp án: ${API.esc(ex.answer)}`}</strong>
          <div class="text-small mt-1">${API.esc(ex.detail || ex.full_explanation || "")}</div>
          <button class="btn btn-mint btn-sm mt-2" onclick="PagesAntibiotics.nextRecallChoice()">Câu tiếp theo →</button>
        </div>
      </div>`;
  }

  function nextRecallChoice() {
    arState.idx += 1;
    drawRecallStage();
  }

  async function pickMatch(side, gid) {
    if (side === "L") {
      arState.matchLeft = gid;
      drawRecallStage();
      return;
    }
    if (!arState.matchLeft) {
      API.toast("Hãy chọn một Nhóm kháng sinh ở cột TRÁI trước nhé!", "info");
      return;
    }
    const ok = arState.matchLeft === gid;
    await API.post("/api/antibiotics/active-recall/submit", {
      activity_type: "recall_match",
      results: [{ group_id: arState.matchLeft, is_correct: ok }],
    });
    if (ok) {
      arState.matchedIds.add(gid);
      arState.matchLeft = null;
      API.toast("Ghép chuẩn xác! 🎉", "ok");
    } else {
      API.toast("Chưa khớp rồi, Bé Dê gợi ý thử lại nhé! 💪", "err");
      arState.matchLeft = null;
    }
    drawRecallStage();
  }

  function pickDistPair(i) {
    arState.distIdx = i;
    drawRecallStage();
  }

  function answerDist(rowIdx, chosen, expected) {
    const ok = chosen === expected;
    const row = document.getElementById(`dist-row-${rowIdx}`);
    row.style.background = ok ? "var(--sage-soft)" : "var(--tet-red-soft)";
    row.style.borderColor = ok ? "var(--sage)" : "var(--tet-red)";
    API.toast(ok ? "Phân biệt chuẩn xác! ✓" : "Nhầm bên rồi! Xem lại cặp đối chiếu nhé!", ok ? "ok" : "err");
  }

  async function gradeTableCloze() {
    const results = [];
    document.querySelectorAll(".tc-inp").forEach((inp) => {
      const i = Number(inp.dataset.idx);
      const row = arData[i];
      const expected = row[row.hidden_col];
      const userVal = normText(inp.value);
      const expNorm = normText(expected);
      const tokens = userVal.split(" ").filter((w) => w.length >= 3);
      const ok = tokens.length > 0 && tokens.some((t) => expNorm.includes(t));
      results.push({ group_id: row.group_id, is_correct: ok });
      const fb = inp.parentElement.querySelector(".tc-fb");
      fb.innerHTML = ok
        ? `<span class="badge badge-sage">Đạt ✓</span> <span class="text-small">${API.esc(expected)}</span>`
        : `<span class="badge badge-red">Cần ôn</span> <span class="text-small">${API.esc(expected)}</span>`;
    });
    const okCnt = results.filter((r) => r.is_correct).length;
    await API.post("/api/antibiotics/active-recall/submit", { activity_type: "recall_table", results });
    API.toast(`Bảng tổng hợp: ${okCnt}/${results.length} ô chính xác! Đã cập nhật Mastery.`, "ok");
  }

  /* ==================== TAB 4: DEDICATED ANTIBIOTIC QUIZ ==================== */
  function renderQuizTab(body) {
    body.innerHTML = `
      <div class="card">
        <div class="flex-between mb-2">
          <div>
            <h3 style="margin:0">📝 Trắc Nghiệm Chuyên Sâu Ghi Nhớ Thuốc Kháng Sinh</h3>
            <p class="text-small" style="margin:2px 0 0">Rút trực tiếp từ toàn bộ kho câu hỏi Kháng sinh (Đề cũ Y20–Y25, Clicker YDS, Tự lượng giá Giáo trình & Mở rộng Slide 2026).</p>
          </div>
          ${Mascots.goat("antibiotic", 78)}
        </div>
        <div class="grid grid-3">
          <div class="field">
            <label>Khía cạnh muốn kiểm tra</label>
            <select id="abxq-aspect" class="select">
              <option value="all">Kiểm tra tổng hợp toàn bộ kháng sinh</option>
              <option value="mechanism">Kiểm tra Cơ chế tác dụng (Vách/Màng/30S/50S/DNA)</option>
              <option value="spectrum">Kiểm tra Phổ kháng khuẩn & Tình huống chọn thuốc</option>
              <option value="adr">Kiểm tra Tác dụng không mong muốn (ADR)</option>
              <option value="distinction">Phân biệt nhóm thuốc & Câu hỏi Ngoại trừ</option>
            </select>
          </div>
          <div class="field">
            <label>Lọc từ khóa nhóm thuốc (tùy chọn)</label>
            <input id="abxq-kw" class="input" placeholder="VD: penicillin, cephalosporin, vancomycin, quinolone..." />
          </div>
          <div class="field">
            <label>Số lượng câu hỏi</label>
            <select id="abxq-count" class="select">
              <option value="10">10 câu ôn nhanh</option>
              <option value="20" selected>20 câu tiêu chuẩn</option>
              <option value="50">50 câu chuyên sâu</option>
              <option value="100">100 câu (Toàn bộ kho KS)</option>
            </select>
          </div>
        </div>
        <button class="btn btn-primary btn-lg mt-2" onclick="PagesAntibiotics.startAbxQuiz()">🚀 Chọn chế độ & Bắt đầu Trắc nghiệm Kháng sinh</button>
      </div>`;
  }

  function startAbxQuiz() {
    const aspect = document.getElementById("abxq-aspect")?.value || "all";
    const group_keyword = document.getElementById("abxq-kw")?.value.trim() || "";
    const count = Number(document.getElementById("abxq-count")?.value || 20);
    QuizEngine.openModeSelector({
      title: `Trắc Nghiệm Kháng Sinh (${count} câu${group_keyword ? " • " + group_keyword : ""})`,
      subtitle: "Rút trực tiếp từ kho câu hỏi Thuốc Kháng Sinh 2026 & Giáo trình YDS — chọn Practice Mode hoặc Exam Mode bên dưới.",
      badge: "ANTIBIOTIC QUIZ",
      countLabel: `Tối đa ${count} câu`,
      timeLabel: `~${Math.max(10, Math.round(count * 0.8))} phút (Exam Mode)`,
      backRoute: "antibiotics",
      endpoint: "/api/antibiotics/quiz/start",
      payload: { aspect, group_keyword, count },
    });
  }

  /* ==================== TAB 5: 5 COMPARISON TABLES ==================== */
  function renderTablesTab(body) {
    const allDrugs = cache.groups.flatMap((g) => g.drugs.map((d) => ({ ...d, group_name: g.group_name, target_label: g.target_label, action_type: g.action_type })));
    const cloak = (txt) => cmpHideCol
      ? `<span class="cloze-blur" onclick="this.classList.toggle('revealed')">${API.esc(txt)}</span>`
      : API.esc(txt);

    let tblHtml = "";
    if (cmpTableIdx === 1) {
      tblHtml = `<table class="yx-table">
        <thead><tr><th>Nhóm kháng sinh</th><th>Thuốc đại diện</th><th>Cơ chế & Kiểu</th><th>Đặc điểm cần nhớ</th></tr></thead>
        <tbody>${cache.groups.map((g) => `
          <tr>
            <td><strong>${API.esc(g.group_name)}</strong><div class="text-small">${API.esc(g.source_ref)}</div></td>
            <td>${cloak(g.drugs.map((d) => d.drug_name).join(", "))}</td>
            <td><span class="badge ${g.action_type.includes("Diệt") ? "badge-red" : "badge-gold"}">${API.esc(g.action_type)}</span><div class="text-small mt-1">${API.esc(g.target_label)}</div></td>
            <td>${API.esc(g.clinical_pearls || g.special_features.slice(0, 150))}</td>
          </tr>`).join("")}</tbody></table>`;
    } else if (cmpTableIdx === 2) {
      tblHtml = `<table class="yx-table">
        <thead><tr><th>Tên thuốc</th><th>Nhóm / Phân nhóm</th><th>Đường dùng</th><th>Điểm nhớ cốt lõi</th></tr></thead>
        <tbody>${allDrugs.map((d) => `
          <tr>
            <td><strong>${API.esc(d.drug_name)}</strong> ${d.is_highlighted_slide ? "★" : ""}</td>
            <td>${cloak(d.group_name + " (" + d.generation_or_subgroup + ")")}</td>
            <td>${API.esc(d.route)}</td>
            <td>${API.esc(d.key_feature)}</td>
          </tr>`).join("")}</tbody></table>`;
    } else if (cmpTableIdx === 3) {
      tblHtml = `<table class="yx-table">
        <thead><tr><th>Đích tác động</th><th>Nhóm kháng sinh</th><th>Diệt / Kìm khuẩn</th><th>Cơ chế phân tử chính xác</th></tr></thead>
        <tbody>${cache.groups.map((g) => `
          <tr>
            <td><strong>${API.esc(g.target_label)}</strong></td>
            <td>${cloak(g.group_name)}</td>
            <td><span class="badge ${g.action_type.includes("Diệt") ? "badge-red" : "badge-gold"}">${API.esc(g.action_type)}</span></td>
            <td>${API.esc(g.mechanism_detail)}</td>
          </tr>`).join("")}</tbody></table>`;
    } else if (cmpTableIdx === 4) {
      tblHtml = `<table class="yx-table">
        <thead><tr><th>Nhóm kháng sinh</th><th>Tác dụng không mong muốn (ADR) kinh điển</th><th>Chống chỉ định / Lưu ý</th></tr></thead>
        <tbody>${cache.groups.map((g) => `
          <tr>
            <td><strong>${API.esc(g.group_name)}</strong></td>
            <td>${cloak(g.adverse_effects)}</td>
            <td>${API.esc(g.distinction_points.slice(0, 180))}</td>
          </tr>`).join("")}</tbody></table>`;
    } else {
      tblHtml = `<table class="yx-table">
        <thead><tr><th>Cặp thuốc / Nhóm dễ nhầm lẫn</th><th>Điểm khác biệt cốt lõi (Hay bẫy thi!)</th><th>Nguồn</th></tr></thead>
        <tbody>${cache.distinction_pairs.map((p) => `
          <tr>
            <td><strong style="color:var(--tet-red-dark)">${API.esc(p.title)}</strong></td>
            <td>${API.fmtRich(p.diff)}</td>
            <td class="text-small">${API.esc(p.source_ref)}</td>
          </tr>`).join("")}</tbody></table>`;
    }

    body.innerHTML = `
      <div class="card mb-2">
        <div class="flex-between">
          <div class="flex-wrap" style="gap:6px">
            ${[
              [1, "Bảng 1: So sánh 22 Nhóm"],
              [2, `Bảng 2: ${allDrugs.length} Tên thuốc ↔ Nhóm`],
              [3, "Bảng 3: 5 Cơ chế tác dụng"],
              [4, "Bảng 4: Tác dụng phụ (ADR)"],
              [5, "Bảng 5: 12 Cặp dễ nhầm lẫn"],
            ].map(([idx, lbl]) => `<button class="btn btn-sm ${cmpTableIdx === idx ? "btn-primary" : "btn-ghost"}" onclick="PagesAntibiotics.setCmpTable(${idx})">${lbl}</button>`).join("")}
          </div>
          <label style="font-size:13px;font-weight:700;display:flex;gap:6px;align-items:center;cursor:pointer">
            <input type="checkbox" ${cmpHideCol ? "checked" : ""} onchange="PagesAntibiotics.toggleCmpHide(this.checked)" />
            🙈 Chế độ Tự nhẩm (Ẩn cột đáp án — nhấn vào ô để mở!)
          </label>
        </div>
      </div>
      <div class="table-wrap">${tblHtml}</div>`;
  }

  function setCmpTable(i) { cmpTableIdx = i; renderTabBody(); }
  function toggleCmpHide(v) { cmpHideCol = v; renderTabBody(); }

  async function saveAbxGoal() {
    const val = Number(document.getElementById("abx-goal-inp")?.value || 20);
    const res = await API.post("/api/antibiotics/goal", { abx_daily_goal: val });
    if (res.ok) { API.toast(`Đã đặt mục tiêu ôn Kháng sinh: ${res.data.abx_daily_goal} thẻ/ngày!`, "ok"); renderTabBody(); }
  }

  /* ==================== TAB 6: DAILY ANTIBIOTIC REVIEW & STRICT PROGRESS ==================== */
  async function renderDailyTab(body) {
    const res = await API.get("/api/antibiotics/daily-review");
    const d = res.data;
    const st = cache.stats;

    body.innerHTML = `
      <div class="grid grid-2 mb-2">
        <div class="card card-mint">
          <div class="flex-between mb-1">
            <h3 style="margin:0">📅 Gói Ôn Thuốc Kháng Sinh Hôm Nay (${API.esc(d.date)})</h3>
            <div class="flex gap-sm">
              <input id="abx-goal-inp" type="number" class="input" value="${d.abx_daily_goal || 20}" min="5" max="100" style="width:68px;padding:4px 8px;font-size:12.5px" title="Số thẻ mục tiêu mỗi ngày" />
              <button class="btn btn-soft btn-sm" onclick="PagesAntibiotics.saveAbxGoal()">Lưu mục tiêu</button>
            </div>
          </div>
          <p class="text-small">Mục tiêu hôm nay: <strong>${d.abx_daily_goal || 20} thẻ/ngày</strong> • Ưu tiên <strong>${d.due_flashcards.length} flashcard</strong> chưa nhớ/đến hạn cùng các bài kiểm tra chủ động:</p>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
            <button class="btn btn-primary" onclick="PagesAntibiotics.setFcFilter('all','',true); PagesAntibiotics.switchTab('flashcards')">🃏 Ôn ${d.due_flashcards.length} Flashcard đến hạn hôm nay</button>
            ${d.recommended_drills.map((dr) => `
              <button class="btn btn-soft" style="justify-content:space-between" onclick="PagesAntibiotics.setRecallMode('${dr.mode}'); PagesAntibiotics.switchTab('recall')">
                <span>🧠 ${API.esc(dr.title)}</span><span>→</span>
              </button>`).join("")}
          </div>
        </div>

        <div class="card card-gold">
          <h3 style="margin:0 0 8px">🏅 Tiêu chí Ghi nhớ Nghiêm ngặt (Strict Mastery)</h3>
          <p class="text-small">
            Hệ thống <strong>KHÔNG</strong> đánh dấu "Đã ghi nhớ ✓" chỉ vì bạn mở xem thẻ! Một nhóm thuốc/thuốc chỉ đạt <strong>Đã ghi nhớ ✓</strong> khi bạn vượt qua ít nhất <strong>2 lần kiểm tra Active Recall / Trắc nghiệm đúng liên tiếp</strong>.
          </p>
          <div class="grid grid-2 mt-2" style="gap:10px">
            <div style="background:#fff;padding:10px;border-radius:12px;border:1px solid var(--border)">
              <div class="text-small">Nhóm thuốc (22)</div>
              <div style="font-weight:800;font-size:15px">✓ ${st.group_statuses.mastered} thuộc • 📖 ${st.group_statuses.learning} đang học • 🔁 ${st.group_statuses.needs_review} cần ôn</div>
            </div>
            <div style="background:#fff;padding:10px;border-radius:12px;border:1px solid var(--border)">
              <div class="text-small">Tên thuốc (${st.total_drugs})</div>
              <div style="font-weight:800;font-size:15px">✓ ${st.drug_statuses.mastered} thuộc • 📖 ${st.drug_statuses.learning} đang học • 🔁 ${st.drug_statuses.needs_review} cần ôn</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin:0 0 10px">📋 Bảng theo dõi tiến độ toàn bộ 22 Nhóm Kháng Sinh</h3>
        <div class="table-wrap">
          <table class="yx-table">
            <thead><tr><th>Nhóm thuốc</th><th>Đích tác động</th><th>Lượt đạt Active Recall</th><th>Lần nhầm</th><th>Trạng thái</th><th>Hành động</th></tr></thead>
            <tbody>
              ${cache.groups.map((g) => `
                <tr>
                  <td><strong>${API.esc(g.group_name)}</strong></td>
                  <td class="text-small">${API.esc(g.target_label)}</td>
                  <td><strong>${g.progress.recall_passes || 0}</strong> / 2 đạt chuẩn</td>
                  <td>${g.progress.wrong_count || 0}</td>
                  <td>${statusBadge(g.progress.status)}</td>
                  <td><button class="btn btn-sm btn-soft" onclick="PagesAntibiotics.openGroupFlashcards(${g.id})">Ôn thẻ</button></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  return {
    render, switchTab, cleanup, zoomFigure, filterGroups, openGroupFlashcards,
    setFcFilter, flipCard, moveCard, rateCard,
    setRecallMode, gradeBlank, gradeReverse, pickRecallChoice, nextRecallChoice, pickMatch, pickDistPair, answerDist, gradeTableCloze,
    startAbxQuiz, setCmpTable, toggleCmpHide, saveAbxGoal,
  };
})();
