/**
 * YÊ XINH Antibiotic Study Center — Clean Visual-First Edition
 * 100% Grounded in YDS Slide 2026, Textbook & Simson (22 groups, 105 drugs, 8-type flashcards, 7 Active Recall drills, 5 tables)
 */
window.PagesAntibiotics = (() => {
  let cache = null;
  let activeTab = "overview";

  let fcList = [];
  let fcIdx = 0;
  let fcFlipped = false;
  let fcTypeFilter = "all";
  let fcGroupFilter = "";
  let fcOnlyDue = false;
  let fcKeyHandler = null;

  let arMode = "identify";
  let arData = [];
  let arState = {};

  let cmpTableIdx = 1;
  let cmpHideCol = false;

  function cleanup() {
    if (fcKeyHandler) { window.removeEventListener("keydown", fcKeyHandler); fcKeyHandler = null; }
  }

  function statusBadge(st) {
    const map = {
      unseen: ["Chưa học", "badge-gray"],
      learning: ["Đang học", "badge-sky"],
      needs_review: ["Cần ôn", "badge-red"],
      mastered: ["Đã thuộc ✓", "badge-sage"],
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
    if (!res.ok) { root.innerHTML = API.renderError(res.data.error || "Không tải được dữ liệu Kháng Sinh."); return; }
    cache = res.data;
    const st = cache.stats;

    root.innerHTML = `
      <div class="page-head">
        <div>
          <h1 class="page-title">Thuốc Kháng Sinh</h1>
          <div class="flex-wrap mt-1" style="gap:6px">
            <span class="badge badge-mint">${st.total_groups} nhóm</span>
            <span class="badge badge-gold">${st.total_drugs} thuốc</span>
            <span class="badge badge-sage">Đã thuộc ${st.drug_statuses.mastered}/${st.total_drugs}</span>
            ${st.review_accuracy ? `<span class="badge badge-sky">${st.review_accuracy}% đúng</span>` : ""}
          </div>
        </div>
        ${Mascots.goat("antibiotic", 60)}
      </div>

      <div class="tabs">
        <button class="tab-btn ${activeTab === "overview" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('overview')">📚 Nhóm thuốc</button>
        <button class="tab-btn ${activeTab === "flashcards" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('flashcards')">🃏 Flashcard (${st.total_flashcards})</button>
        <button class="tab-btn ${activeTab === "recall" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('recall')">🧠 Tự nhớ (7)</button>
        <button class="tab-btn ${activeTab === "quiz" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('quiz')">📝 Trắc nghiệm</button>
        <button class="tab-btn ${activeTab === "tables" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('tables')">📊 Bảng so sánh</button>
        <button class="tab-btn ${activeTab === "daily" ? "active" : ""}" onclick="PagesAntibiotics.switchTab('daily')">📅 Hằng ngày</button>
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

  /* ==================== TAB 1: CLEAN VISUAL GROUP CARDS + DETAIL MODAL ==================== */
  function renderOverviewTab(body) {
    const targetOpts = [
      ["all", "Tất cả 5 đích tác động"],
      ["vach", "1. Vách tế bào"],
      ["mang", "2. Màng tế bào chất"],
      ["protein_30s", "3A. Protein 30S"],
      ["protein_50s", "3B. Protein 50S"],
      ["acid_nucleic", "4. Acid Nucleic"],
      ["bien_duong", "5. Biến dưỡng & Khác"],
    ];

    const figs = [
      ["/assets/study_figs/bai3_fig1_targets.jpg", "5 Đích tác động (Slide tr. 7)"],
      ["/assets/study_figs/bai3_fig2_betalactam.jpg", "Vòng β-lactam (Slide tr. 8)"],
      ["/assets/study_figs/bai3_fig4_cellwall_mech.jpg", "β-lactam vs Vancomycin (tr. 75)"],
      ["/assets/study_figs/bai3_fig5_protein_mech.jpg", "Đích 30S & 50S (tr. 74)"],
      ["/assets/study_figs/bai3_fig3_cefiderocol.jpg", "Cefiderocol 2026 (tr. 14)"],
      ["/assets/study_figs/bai3_fig6_resistance.jpg", "4 Cơ chế đề kháng (tr. 66)"],
    ];

    body.innerHTML = `
      <div class="grid grid-2 mb-2" style="gap:10px">
        <input id="abx-search" class="input" placeholder="🔍 Tìm tên thuốc, nhóm, MRSA, ESBL, ADR..." oninput="PagesAntibiotics.filterGroups()" />
        <select id="abx-target-sel" class="select" onchange="PagesAntibiotics.filterGroups()">
          ${targetOpts.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}
        </select>
      </div>

      <details class="clean-details mb-2">
        <summary>🖼 Sơ đồ Slide Kháng Sinh 2026 (${figs.length} hình)</summary>
        <div class="grid grid-3 mt-2" style="gap:12px">
          ${figs.map(([src, cap]) => `
            <div class="card-interactive" style="cursor:zoom-in;border:1px solid var(--border);border-radius:12px;padding:8px;background:#fff;text-align:center" onclick="PagesAntibiotics.zoomFigure('${src}', '${API.esc(cap)}')">
              <img src="${src}" alt="${API.esc(cap)}" loading="lazy" style="width:100%;height:115px;object-fit:contain;border-radius:6px" />
              <div class="text-small mt-1">${API.esc(cap)}</div>
            </div>`).join("")}
        </div>
      </details>

      <div id="abx-groups-list" class="grid grid-2">
        ${cache.groups.map((g) => {
          const topDrugs = g.drugs.slice(0, 4);
          const extra = g.drugs.length - topDrugs.length;
          return `
            <div class="abx-mini-card abx-group-card" data-target="${g.target_mechanism}" data-search="${API.esc((g.group_name + ' ' + g.subgroup_name + ' ' + g.spectrum + ' ' + g.adverse_effects + ' ' + g.drugs.map(d => d.drug_name).join(' ')).toLowerCase())}" onclick="PagesAntibiotics.openGroupModal(${g.id})">
              <div>
                <div class="flex-between mb-1">
                  <div class="flex-wrap" style="gap:5px">
                    <span class="badge badge-mint">${API.esc(g.target_label)}</span>
                    <span class="badge ${g.action_type.includes("Diệt") ? "badge-red" : "badge-gold"}">${API.esc(g.action_type)}</span>
                  </div>
                  ${statusBadge(g.progress.status)}
                </div>
                <h3 style="margin:6px 0 6px;font-size:15.5px">${API.esc(g.group_name)}</h3>
                <div class="flex-wrap" style="gap:5px">
                  ${topDrugs.map((d) => `<span class="drug-chip ${d.is_highlighted_slide ? "star" : ""}">${API.esc(d.drug_name)}${d.is_highlighted_slide ? " ★" : ""}</span>`).join("")}
                  ${extra > 0 ? `<span class="drug-chip">+${extra}</span>` : ""}
                </div>
              </div>
              <div class="flex-between" style="padding-top:8px;border-top:1px solid var(--border)" onclick="event.stopPropagation()">
                <span class="text-small">${g.drugs.length} thuốc</span>
                <div class="flex gap-sm">
                  <button class="btn btn-soft btn-sm" onclick="PagesAntibiotics.openGroupFlashcards(${g.id})">🃏 Thẻ</button>
                  <button class="btn btn-primary btn-sm" onclick="PagesAntibiotics.openGroupModal(${g.id})">Chi tiết →</button>
                </div>
              </div>
            </div>`;
        }).join("")}
      </div>`;
  }

  function openGroupModal(gid) {
    const g = (cache?.groups || []).find((x) => x.id === gid);
    if (!g) return;
    App.openModal(`
      <div>
        <div class="flex-between mb-2">
          <div>
            <div class="flex-wrap mb-1" style="gap:6px">
              <span class="badge badge-mint">${API.esc(g.target_label)}</span>
              <span class="badge ${g.action_type.includes("Diệt") ? "badge-red" : "badge-gold"}">${API.esc(g.action_type)}</span>
              ${statusBadge(g.progress.status)}
            </div>
            <h3 style="margin:0;font-size:18px">${API.esc(g.group_name)}</h3>
            <div class="text-small">${API.esc(g.subgroup_name)} • 📚 ${API.esc(g.source_ref)}</div>
          </div>
          <button class="btn btn-sm btn-ghost" onclick="App.closeModal()" aria-label="Đóng">✕</button>
        </div>

        <div class="grid grid-2 mb-2" style="gap:10px">
          <div style="background:var(--surface-tint);padding:12px;border-radius:12px">
            <div style="font-weight:700;font-size:12.5px;color:var(--mint-dark)">⚙️ Cơ chế tác dụng</div>
            <div style="font-size:13px;margin-top:4px">${API.fmtRich(g.mechanism_detail)}</div>
            <div style="font-weight:700;font-size:12.5px;color:#1C6EA4;margin-top:10px">🦠 Phổ kháng khuẩn</div>
            <div style="font-size:13px;margin-top:4px">${API.fmtRich(g.spectrum)}</div>
          </div>
          <div style="background:#FFF6F7;padding:12px;border-radius:12px">
            <div style="font-weight:700;font-size:12.5px;color:var(--tet-red-dark)">⚠️ Tác dụng phụ (ADR)</div>
            <div style="font-size:13px;margin-top:4px">${API.fmtRich(g.adverse_effects)}</div>
            <div style="font-weight:700;font-size:12.5px;color:var(--mai-text);margin-top:10px">🎯 Điểm phân biệt</div>
            <div style="font-size:13px;margin-top:4px">${API.fmtRich(g.distinction_points)}</div>
            ${g.slide_vs_book_note ? `<div class="text-small mt-1" style="background:#FFF7DC;padding:6px 8px;border-radius:8px;color:var(--mai-text)">📌 ${API.esc(g.slide_vs_book_note)}</div>` : ""}
          </div>
        </div>

        <div class="table-wrap mb-2">
          <table class="yx-table">
            <thead><tr><th>Thuốc (${g.drugs.length})</th><th>Thế hệ</th><th>Đường</th><th>Đặc điểm & ADR</th></tr></thead>
            <tbody>
              ${g.drugs.map((d) => `
                <tr>
                  <td><strong>${API.esc(d.drug_name)}</strong> ${d.is_highlighted_slide ? `<span class="badge badge-red">★</span>` : ""}</td>
                  <td class="text-small">${API.esc(d.generation_or_subgroup)}</td>
                  <td class="text-small">${API.esc(d.route)}</td>
                  <td><div style="font-size:12.8px">${API.esc(d.key_feature)}</div><div class="text-small" style="color:var(--tet-red-dark)">${API.esc(d.adr_note)}</div></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>

        <div class="flex-between">
          <button class="btn btn-soft btn-sm" onclick="App.closeModal()">Đóng</button>
          <button class="btn btn-mint btn-sm" onclick="App.closeModal(); PagesAntibiotics.openGroupFlashcards(${g.id})">🃏 Luyện Flashcard nhóm này →</button>
        </div>
      </div>`);
  }

  function zoomFigure(src, cap) { App.openLightbox(src, cap); }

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

  /* ==================== TAB 2: 8-TYPE FLASHCARDS ==================== */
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
      ["all", "Tất cả 8 dạng"],
      ["group_to_drugs", "Nhóm → Thuốc"],
      ["drug_to_group", "Thuốc → Nhóm"],
      ["group_to_mech", "Nhóm → Cơ chế"],
      ["mech_to_group", "Cơ chế → Nhóm"],
      ["group_to_spectrum", "Nhóm → Phổ"],
      ["adr_to_group", "ADR → Nhóm"],
      ["feature_to_group", "Đặc điểm → Nhóm"],
      ["distinction_pair", "Phân biệt cặp"],
    ];

    body.innerHTML = `
      <div class="grid grid-3 mb-2" style="gap:10px;align-items:center">
        <select class="select" onchange="PagesAntibiotics.setFcFilter(this.value, null, null)" aria-label="Dạng thẻ">
          ${types.map(([v, l]) => `<option value="${v}" ${fcTypeFilter === v ? "selected" : ""}>${l}</option>`).join("")}
        </select>
        <select class="select" onchange="PagesAntibiotics.setFcFilter(null, this.value, null)" aria-label="Nhóm thuốc">
          <option value="">Tất cả 22 nhóm</option>
          ${cache.groups.map((g) => `<option value="${g.id}" ${fcGroupFilter === String(g.id) ? "selected" : ""}>${API.esc(g.group_name)}</option>`).join("")}
        </select>
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:13px;font-weight:600">
          <input type="checkbox" ${fcOnlyDue ? "checked" : ""} onchange="PagesAntibiotics.setFcFilter(null, null, this.checked)" />
          Chỉ thẻ cần ôn
        </label>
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
      stage.innerHTML = `<div class="empty-state">${Mascots.goat("celebrate", 84)}<h3>Hết thẻ cần ôn!</h3></div>`;
      return;
    }
    const c = fcList[fcIdx];
    stage.innerHTML = `
      <div class="flex-between mb-2" style="max-width:640px;margin:0 auto 12px">
        <span class="badge badge-lav">${fcIdx + 1}/${fcList.length} · ${API.esc(c.card_type_label)}</span>
        ${statusBadge(c.user_status)}
      </div>

      <div class="fc-scene">
        <div id="fc-card-el" class="fc-card ${fcFlipped ? "flipped" : ""}" onclick="PagesAntibiotics.flipCard()">
          <div class="fc-face fc-front">
            <div class="flex-between">
              <span class="badge badge-gold">Câu hỏi</span>
              <span class="text-small">Chạm để lật ↻</span>
            </div>
            <div class="fc-body" style="font-size:18px;font-weight:700;text-align:center">${API.fmtRich(c.front)}</div>
            <div class="text-small">${c.hint ? `💡 ${API.esc(c.hint)}` : ""}</div>
          </div>
          <div class="fc-face fc-back">
            <div class="flex-between">
              <span class="badge badge-mint">Đáp án</span>
              <span class="text-small">Chạm để lật ↻</span>
            </div>
            <div class="fc-body">${API.fmtRich(c.back)}</div>
            <div class="text-small">📚 ${API.esc(c.source_ref || "")}</div>
          </div>
        </div>
      </div>

      <div class="flex-wrap mt-3" style="justify-content:center;gap:10px">
        <button class="btn btn-ghost" onclick="PagesAntibiotics.moveCard(-1)">←</button>
        <button class="btn btn-danger" onclick="PagesAntibiotics.rateCard(${c.id}, 'forgot')">✕ Chưa nhớ</button>
        <button class="btn btn-gold" onclick="PagesAntibiotics.rateCard(${c.id}, 'review')">🔁 Ôn lại</button>
        <button class="btn btn-mint" onclick="PagesAntibiotics.rateCard(${c.id}, 'remembered')">✓ Đã nhớ</button>
        <button class="btn btn-ghost" onclick="PagesAntibiotics.moveCard(1)">→</button>
      </div>
      <div class="kbd-subtle" style="justify-content:center;margin-top:12px">
        <span><span class="kbd-key">Space</span> lật</span>
        <span><span class="kbd-key">←</span> <span class="kbd-key">→</span> chuyển</span>
        <span><span class="kbd-key">1</span> <span class="kbd-key">2</span> <span class="kbd-key">3</span> đánh giá</span>
      </div>`;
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
      moveCard(1);
    }
  }

  /* ==================== TAB 3: 7 ACTIVE RECALL DRILLS ==================== */
  async function renderActiveRecallTab(body) {
    const modes = [
      ["blank", "1. Điền từ"],
      ["reverse", "2. Nhớ ngược"],
      ["identify", "3. Nhận nhóm"],
      ["mechanism", "4. Cơ chế"],
      ["match", "5. Ghép đôi"],
      ["distinguish", "6. Phân biệt"],
      ["table_cloze", "7. Điền bảng"],
    ];

    const res = await API.get(`/api/antibiotics/active-recall?mode=${arMode}`);
    arData = res.data.exercises || [];
    arState = { idx: 0, results: [], matchLeft: null, matchedIds: new Set(), distIdx: 0 };

    body.innerHTML = `
      <div class="flex-between mb-2">
        <div class="flex-wrap" style="gap:6px">
          ${modes.map(([m, lbl]) => `<button class="btn btn-sm ${arMode === m ? "btn-primary" : "btn-soft"}" onclick="PagesAntibiotics.setRecallMode('${m}')">${lbl}</button>`).join("")}
        </div>
        <button class="btn btn-ghost btn-sm" onclick="PagesAntibiotics.setRecallMode('${arMode}')">🔀 Đổi đề</button>
      </div>
      <div id="ar-stage"></div>`;
    drawRecallStage();
  }

  function setRecallMode(m) { arMode = m; renderTabBody(); }

  function drawRecallStage() {
    const st = document.getElementById("ar-stage");
    if (!st) return;

    if (arMode === "blank") {
      st.innerHTML = `
        <div class="grid grid-2">
          ${arData.map((ex, i) => `
            <div class="card" id="blank-card-${i}">
              <div style="font-weight:600;margin-bottom:8px">${API.fmtRich(ex.prompt)}</div>
              ${ex.fields.map((f) => f.blank
                ? `<div class="field"><label>${API.esc(f.label)}</label><input class="input blank-inp" data-idx="${i}" placeholder="Nhập đáp án..." /></div>`
                : `<div class="text-small mb-1"><strong>${API.esc(f.label)}:</strong> ${API.esc(f.value)}</div>`).join("")}
              <div class="blank-fb mt-1 text-small"></div>
            </div>`).join("")}
        </div>
        <div class="mt-2"><button class="btn btn-primary" onclick="PagesAntibiotics.gradeBlank()">Chấm bài ✓</button></div>`;
      return;
    }

    if (arMode === "reverse") {
      st.innerHTML = `
        <div class="grid grid-2">
          ${arData.map((ex, i) => `
            <div class="card" id="rev-card-${i}">
              <span class="badge badge-mint">${API.esc(ex.target_label)}</span>
              <h3 style="margin:6px 0 8px;font-size:15.5px">${API.esc(ex.group_name)}</h3>
              <input class="input rev-inp" data-idx="${i}" placeholder="Nhập ≥ ${ex.required_count} thuốc (ngăn bằng dấu phẩy)..." />
              <div class="text-small mt-1">💡 ${API.esc(ex.hint)}</div>
              <div class="rev-fb mt-1 text-small"></div>
            </div>`).join("")}
        </div>
        <div class="mt-2"><button class="btn btn-primary" onclick="PagesAntibiotics.gradeReverse()">Kiểm tra ✓</button></div>`;
      return;
    }

    if (arMode === "identify" || arMode === "mechanism") {
      const ex = arData[arState.idx];
      if (!ex) {
        const okCnt = arState.results.filter((r) => r.is_correct).length;
        st.innerHTML = `<div class="card" style="text-align:center;padding:30px">
          ${Mascots.goat(okCnt >= arData.length * 0.7 ? "celebrate" : "encourage", 88)}
          <h2 style="margin:10px 0">${okCnt} / ${arData.length} đúng</h2>
          <button class="btn btn-primary" onclick="PagesAntibiotics.setRecallMode('${arMode}')">🔁 Lượt mới</button>
        </div>`;
        return;
      }
      st.innerHTML = `
        <div class="card" style="max-width:680px;margin:0 auto">
          <div class="flex-between mb-2">
            <span class="badge badge-red">${arState.idx + 1}/${arData.length}</span>
            <span class="text-small">${API.esc(ex.source_ref || "")}</span>
          </div>
          ${arMode === "identify"
            ? `<div style="text-align:center;padding:10px 0 16px">
                 <h2 style="font-size:23px;color:var(--tet-red);margin:0 0 6px">${API.esc(ex.drug_name)}</h2>
                 <span class="badge badge-gold">${API.esc(ex.route)}</span>
               </div>`
            : `<div style="background:var(--surface-tint);padding:14px 16px;border-radius:14px;margin-bottom:14px">
                 <span class="badge badge-mint mb-1">${API.esc(ex.action_type)}</span>
                 <div style="font-weight:600;font-size:15px">"${API.esc(ex.clue)}"</div>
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

    if (arMode === "match") {
      if (!arState.rightShuffled) arState.rightShuffled = [...arData].sort(() => Math.random() - 0.5);
      const done = arState.matchedIds.size >= arData.length;
      st.innerHTML = `
        <div class="card">
          <div class="flex-between mb-2">
            <span class="section-title">Ghép nhóm ↔ thuốc</span>
            <span class="badge badge-mint">${arState.matchedIds.size}/${arData.length}</span>
          </div>
          ${done ? `<div class="card-mint mb-2" style="padding:14px;border-radius:14px;text-align:center">
            ${Mascots.goat("celebrate", 66)}
            <div style="font-weight:700;margin:6px 0">Hoàn thành 100%!</div>
            <button class="btn btn-mint btn-sm" onclick="PagesAntibiotics.setRecallMode('match')">🔀 Ván mới</button>
          </div>` : ""}
          <div class="match-grid">
            <div style="display:flex;flex-direction:column;gap:8px">
              ${arData.map((p) => {
                const isM = arState.matchedIds.has(p.group_id);
                const isP = arState.matchLeft === p.group_id;
                return `<button class="match-item ${isM ? "matched" : isP ? "picked" : ""}" ${isM ? "disabled" : ""} onclick="PagesAntibiotics.pickMatch('L', ${p.group_id})">${API.esc(p.left)}</button>`;
              }).join("")}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${arState.rightShuffled.map((p) => {
                const isM = arState.matchedIds.has(p.group_id);
                return `<button class="match-item ${isM ? "matched" : ""}" ${isM ? "disabled" : ""} onclick="PagesAntibiotics.pickMatch('R', ${p.group_id})">${API.esc(p.right)}</button>`;
              }).join("")}
            </div>
          </div>
        </div>`;
      return;
    }

    if (arMode === "distinguish") {
      const pair = arData[arState.distIdx || 0] || arData[0];
      st.innerHTML = `
        <div class="tabs">
          ${arData.map((p, i) => `<button class="tab-btn ${(arState.distIdx || 0) === i ? "active" : ""}" onclick="PagesAntibiotics.pickDistPair(${i})">${API.esc(p.left.split(" ")[0])} vs ${API.esc(p.right.split(" ")[0])}</button>`).join("")}
        </div>
        <div class="card">
          <div class="flex-between mb-2">
            <h3 class="section-title"><span style="color:var(--tet-red)">${API.esc(pair.left)}</span> vs <span style="color:var(--mint-dark)">${API.esc(pair.right)}</span></h3>
            <span class="text-small">${API.esc(pair.source_ref)}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${pair.items.map((it, ii) => `
              <div class="flex-between" id="dist-row-${ii}" style="padding:11px 14px;border-radius:12px;background:var(--surface-tint);border:1px solid var(--border)">
                <div style="flex:1;font-weight:500;padding-right:12px">${ii + 1}. ${API.esc(it.text)}</div>
                <div class="flex-wrap" style="gap:6px">
                  <button class="btn btn-sm btn-ghost dist-btn-${ii}" onclick="PagesAntibiotics.answerDist(${ii}, 'left', '${it.ans}')">${API.esc(pair.left.split(" (")[0])}</button>
                  <button class="btn btn-sm btn-ghost dist-btn-${ii}" onclick="PagesAntibiotics.answerDist(${ii}, 'right', '${it.ans}')">${API.esc(pair.right.split(" (")[0])}</button>
                </div>
              </div>`).join("")}
          </div>
        </div>`;
      return;
    }

    if (arMode === "table_cloze") {
      st.innerHTML = `
        <div class="card">
          <div class="table-wrap">
            <table class="yx-table">
              <thead><tr><th>Nhóm</th><th>Thuốc đại diện</th><th>Đích</th><th>ADR kinh điển</th></tr></thead>
              <tbody>
                ${arData.map((row, i) => `
                  <tr>
                    <td><strong>${API.esc(row.group_name)}</strong></td>
                    <td>${row.hidden_col === "drugs" ? `<input class="input tc-inp" data-idx="${i}" placeholder="Gõ thuốc..." /><div class="tc-fb text-small mt-1"></div>` : API.esc(row.drugs)}</td>
                    <td>${row.hidden_col === "target" ? `<input class="input tc-inp" data-idx="${i}" placeholder="Đích tác động..." /><div class="tc-fb text-small mt-1"></div>` : API.esc(row.target)}</td>
                    <td>${row.hidden_col === "adr" ? `<input class="input tc-inp" data-idx="${i}" placeholder="ADR chính..." /><div class="tc-fb text-small mt-1"></div>` : API.esc(row.adr)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
          <button class="btn btn-primary mt-2" onclick="PagesAntibiotics.gradeTableCloze()">Chấm bảng ✓</button>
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
        ? `<span class="badge badge-sage">✓ ${API.esc(field.expected)}</span>`
        : `<span class="badge badge-red">✕ ${API.esc(field.expected)}</span>`;
    });
    const okCnt = results.filter((r) => r.is_correct).length;
    await API.post("/api/antibiotics/active-recall/submit", { activity_type: "recall_blank", results });
    API.toast(`Điền từ: ${okCnt}/${results.length} đúng`, okCnt >= results.length / 2 ? "ok" : "info");
  }

  async function gradeReverse() {
    const results = [];
    document.querySelectorAll(".rev-inp").forEach((inp) => {
      const i = Number(inp.dataset.idx);
      const ex = arData[i];
      const typed = inp.value.split(/[,;\n]+/).map(normText).filter((x) => x.length >= 3);
      const expNorm = ex.expected_drugs.map(normText);
      const matched = new Set();
      typed.forEach((t) => expNorm.forEach((e, idx) => { if (e.includes(t) || t.includes(e.split(" ")[0])) matched.add(idx); }));
      const ok = matched.size >= Math.min(2, ex.required_count);
      results.push({ group_id: ex.group_id, is_correct: ok });
      const fb = document.querySelector(`#rev-card-${i} .rev-fb`);
      fb.innerHTML = `<span class="badge ${ok ? "badge-sage" : "badge-red"}">${matched.size}/${ex.expected_drugs.length}</span> <span class="text-small">${API.esc(ex.expected_drugs.join(", "))}</span>`;
    });
    const okCnt = results.filter((r) => r.is_correct).length;
    await API.post("/api/antibiotics/active-recall/submit", { activity_type: "recall_reverse", results });
    API.toast(`Nhớ ngược: ${okCnt}/${results.length} đạt`, "ok");
  }

  async function pickRecallChoice(optIdx) {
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
    document.getElementById("ar-mc-fb").innerHTML = `
      <div class="explain-box ${ok ? "" : "is-wrong"}">
        ${Mascots.goat(ok ? "happy" : "encourage", 48)}
        <div style="flex:1">
          <strong>${ok ? "Chính xác ✓" : `Đáp án: ${API.esc(ex.answer)}`}</strong>
          <div class="text-small mt-1">${API.esc(ex.detail || ex.full_explanation || "")}</div>
          <button class="btn btn-mint btn-sm mt-2" onclick="PagesAntibiotics.nextRecallChoice()">Tiếp theo →</button>
        </div>
      </div>`;
  }

  function nextRecallChoice() { arState.idx += 1; drawRecallStage(); }

  async function pickMatch(side, gid) {
    if (side === "L") { arState.matchLeft = gid; drawRecallStage(); return; }
    if (!arState.matchLeft) { API.toast("Chọn cột trái trước!", "info"); return; }
    const ok = arState.matchLeft === gid;
    await API.post("/api/antibiotics/active-recall/submit", { activity_type: "recall_match", results: [{ group_id: arState.matchLeft, is_correct: ok }] });
    if (ok) { arState.matchedIds.add(gid); arState.matchLeft = null; API.toast("Đúng! ✓", "ok"); }
    else { API.toast("Chưa khớp!", "err"); arState.matchLeft = null; }
    drawRecallStage();
  }

  function pickDistPair(i) { arState.distIdx = i; drawRecallStage(); }

  function answerDist(rowIdx, chosen, expected) {
    const ok = chosen === expected;
    const row = document.getElementById(`dist-row-${rowIdx}`);
    row.style.background = ok ? "var(--sage-soft)" : "var(--tet-red-soft)";
    row.style.borderColor = ok ? "var(--sage)" : "var(--tet-red)";
    API.toast(ok ? "Đúng ✓" : "Nhầm bên!", ok ? "ok" : "err");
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
      inp.parentElement.querySelector(".tc-fb").innerHTML = `<span class="badge ${ok ? "badge-sage" : "badge-red"}">${ok ? "✓" : "✕"}</span> <span class="text-small">${API.esc(expected)}</span>`;
    });
    const okCnt = results.filter((r) => r.is_correct).length;
    await API.post("/api/antibiotics/active-recall/submit", { activity_type: "recall_table", results });
    API.toast(`Bảng: ${okCnt}/${results.length} đúng`, "ok");
  }

  /* ==================== TAB 4: ANTIBIOTIC QUIZ ==================== */
  function renderQuizTab(body) {
    body.innerHTML = `
      <div class="card">
        <div class="grid grid-3">
          <div class="field">
            <label>Chủ đề</label>
            <select id="abxq-aspect" class="select">
              <option value="all">Tổng hợp</option>
              <option value="mechanism">Cơ chế tác dụng</option>
              <option value="spectrum">Phổ & Chọn thuốc</option>
              <option value="adr">Tác dụng phụ (ADR)</option>
              <option value="distinction">Phân biệt & Ngoại trừ</option>
            </select>
          </div>
          <div class="field">
            <label>Từ khóa (tùy chọn)</label>
            <input id="abxq-kw" class="input" placeholder="penicillin, vancomycin, quinolone..." />
          </div>
          <div class="field">
            <label>Số câu</label>
            <select id="abxq-count" class="select">
              <option value="10">10 câu</option>
              <option value="20" selected>20 câu</option>
              <option value="50">50 câu</option>
              <option value="100">100 câu</option>
            </select>
          </div>
        </div>
        <button class="btn btn-primary mt-1" onclick="PagesAntibiotics.startAbxQuiz()">Bắt đầu Trắc nghiệm →</button>
      </div>`;
  }

  function startAbxQuiz() {
    const aspect = document.getElementById("abxq-aspect")?.value || "all";
    const group_keyword = document.getElementById("abxq-kw")?.value.trim() || "";
    const count = Number(document.getElementById("abxq-count")?.value || 20);
    QuizEngine.openModeSelector({
      title: `Trắc nghiệm Kháng Sinh (${count} câu)`,
      badge: "KHÁNG SINH",
      countLabel: `${count} câu`,
      timeLabel: `${Math.max(10, Math.round(count * 0.8))} phút`,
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
        <thead><tr><th>Nhóm</th><th>Thuốc đại diện</th><th>Cơ chế</th><th>Điểm cần nhớ</th></tr></thead>
        <tbody>${cache.groups.map((g) => `
          <tr>
            <td><strong>${API.esc(g.group_name)}</strong></td>
            <td>${cloak(g.drugs.map((d) => d.drug_name).join(", "))}</td>
            <td><span class="badge ${g.action_type.includes("Diệt") ? "badge-red" : "badge-gold"}">${API.esc(g.action_type)}</span><div class="text-small mt-1">${API.esc(g.target_label)}</div></td>
            <td>${API.esc(g.clinical_pearls || g.special_features.slice(0, 150))}</td>
          </tr>`).join("")}</tbody></table>`;
    } else if (cmpTableIdx === 2) {
      tblHtml = `<table class="yx-table">
        <thead><tr><th>Tên thuốc</th><th>Nhóm</th><th>Đường</th><th>Điểm nhớ</th></tr></thead>
        <tbody>${allDrugs.map((d) => `
          <tr>
            <td><strong>${API.esc(d.drug_name)}</strong> ${d.is_highlighted_slide ? "★" : ""}</td>
            <td>${cloak(d.group_name + " (" + d.generation_or_subgroup + ")")}</td>
            <td class="text-small">${API.esc(d.route)}</td>
            <td>${API.esc(d.key_feature)}</td>
          </tr>`).join("")}</tbody></table>`;
    } else if (cmpTableIdx === 3) {
      tblHtml = `<table class="yx-table">
        <thead><tr><th>Đích</th><th>Nhóm</th><th>Kiểu</th><th>Cơ chế phân tử</th></tr></thead>
        <tbody>${cache.groups.map((g) => `
          <tr>
            <td><strong>${API.esc(g.target_label)}</strong></td>
            <td>${cloak(g.group_name)}</td>
            <td><span class="badge ${g.action_type.includes("Diệt") ? "badge-red" : "badge-gold"}">${API.esc(g.action_type)}</span></td>
            <td>${API.esc(g.mechanism_detail)}</td>
          </tr>`).join("")}</tbody></table>`;
    } else if (cmpTableIdx === 4) {
      tblHtml = `<table class="yx-table">
        <thead><tr><th>Nhóm</th><th>ADR kinh điển</th><th>Lưu ý</th></tr></thead>
        <tbody>${cache.groups.map((g) => `
          <tr>
            <td><strong>${API.esc(g.group_name)}</strong></td>
            <td>${cloak(g.adverse_effects)}</td>
            <td>${API.esc(g.distinction_points.slice(0, 180))}</td>
          </tr>`).join("")}</tbody></table>`;
    } else {
      tblHtml = `<table class="yx-table">
        <thead><tr><th>Cặp dễ nhầm</th><th>Khác biệt cốt lõi</th><th>Nguồn</th></tr></thead>
        <tbody>${cache.distinction_pairs.map((p) => `
          <tr>
            <td><strong style="color:var(--tet-red-dark)">${API.esc(p.title)}</strong></td>
            <td>${API.fmtRich(p.diff)}</td>
            <td class="text-small">${API.esc(p.source_ref)}</td>
          </tr>`).join("")}</tbody></table>`;
    }

    body.innerHTML = `
      <div class="flex-between mb-2">
        <div class="flex-wrap" style="gap:6px">
          ${[
            [1, "22 Nhóm"],
            [2, `${allDrugs.length} Thuốc`],
            [3, "5 Cơ chế"],
            [4, "ADR"],
            [5, "12 Cặp dễ nhầm"],
          ].map(([idx, lbl]) => `<button class="btn btn-sm ${cmpTableIdx === idx ? "btn-primary" : "btn-soft"}" onclick="PagesAntibiotics.setCmpTable(${idx})">${lbl}</button>`).join("")}
        </div>
        <label style="font-size:13px;font-weight:600;display:flex;gap:6px;align-items:center;cursor:pointer">
          <input type="checkbox" ${cmpHideCol ? "checked" : ""} onchange="PagesAntibiotics.toggleCmpHide(this.checked)" />
          🙈 Tự nhẩm (ẩn đáp án)
        </label>
      </div>
      <div class="table-wrap">${tblHtml}</div>`;
  }

  function setCmpTable(i) { cmpTableIdx = i; renderTabBody(); }
  function toggleCmpHide(v) { cmpHideCol = v; renderTabBody(); }

  async function saveAbxGoal() {
    const val = Number(document.getElementById("abx-goal-inp")?.value || 20);
    const res = await API.post("/api/antibiotics/goal", { abx_daily_goal: val });
    if (res.ok) { API.toast(`Mục tiêu: ${res.data.abx_daily_goal} thẻ/ngày`, "ok"); renderTabBody(); }
  }

  /* ==================== TAB 6: DAILY REVIEW & PROGRESS ==================== */
  async function renderDailyTab(body) {
    const res = await API.get("/api/antibiotics/daily-review");
    const d = res.data;
    const st = cache.stats;

    body.innerHTML = `
      <div class="grid grid-2 mb-2">
        <div class="card card-mint">
          <div class="flex-between mb-2">
            <h3 class="section-title">Ôn hôm nay (${API.esc(d.date)})</h3>
            <div class="flex gap-sm">
              <input id="abx-goal-inp" type="number" class="input" value="${d.abx_daily_goal || 20}" min="5" max="100" style="width:66px;padding:4px 8px;font-size:12.5px" aria-label="Mục tiêu thẻ/ngày" />
              <button class="btn btn-soft btn-sm" onclick="PagesAntibiotics.saveAbxGoal()">Lưu</button>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button class="btn btn-primary" onclick="PagesAntibiotics.setFcFilter('all','',true); PagesAntibiotics.switchTab('flashcards')">🃏 ${d.due_flashcards.length} Flashcard đến hạn →</button>
            ${d.recommended_drills.map((dr) => `
              <button class="btn btn-soft" style="justify-content:space-between" onclick="PagesAntibiotics.setRecallMode('${dr.mode}'); PagesAntibiotics.switchTab('recall')">
                <span>🧠 ${API.esc(dr.title)}</span><span>→</span>
              </button>`).join("")}
          </div>
        </div>

        <div class="card">
          <h3 class="section-title mb-2">Tiến độ ghi nhớ</h3>
          <div class="grid grid-2" style="gap:10px">
            <div style="background:var(--surface-tint);padding:12px;border-radius:12px">
              <div class="text-small">22 Nhóm</div>
              <div style="font-weight:800;font-size:18px;margin-top:4px">${st.group_statuses.mastered}/22</div>
              <div class="text-small mt-1">Đang học ${st.group_statuses.learning} · Cần ôn ${st.group_statuses.needs_review}</div>
            </div>
            <div style="background:var(--surface-tint);padding:12px;border-radius:12px">
              <div class="text-small">${st.total_drugs} Thuốc</div>
              <div style="font-weight:800;font-size:18px;margin-top:4px">${st.drug_statuses.mastered}/${st.total_drugs}</div>
              <div class="text-small mt-1">Đang học ${st.drug_statuses.learning} · Cần ôn ${st.drug_statuses.needs_review}</div>
            </div>
          </div>
          <div class="text-small mt-2">Đạt 2 lượt Tự nhớ liên tiếp → tự động chuyển <strong>Đã thuộc ✓</strong>.</div>
        </div>
      </div>

      <div class="card">
        <h3 class="section-title mb-2">22 Nhóm Kháng Sinh</h3>
        <div class="table-wrap">
          <table class="yx-table">
            <thead><tr><th>Nhóm</th><th>Đích</th><th>Tự nhớ</th><th>Trạng thái</th><th></th></tr></thead>
            <tbody>
              ${cache.groups.map((g) => `
                <tr>
                  <td><strong>${API.esc(g.group_name)}</strong></td>
                  <td class="text-small">${API.esc(g.target_label)}</td>
                  <td><strong>${g.progress.recall_passes || 0}</strong>/2</td>
                  <td>${statusBadge(g.progress.status)}</td>
                  <td><button class="btn btn-sm btn-soft" onclick="PagesAntibiotics.openGroupFlashcards(${g.id})">Ôn thẻ</button></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  return {
    render, switchTab, cleanup, zoomFigure, filterGroups, openGroupModal, openGroupFlashcards,
    setFcFilter, flipCard, moveCard, rateCard,
    setRecallMode, gradeBlank, gradeReverse, pickRecallChoice, nextRecallChoice, pickMatch, pickDistPair, answerDist, gradeTableCloze,
    startAbxQuiz, setCmpTable, toggleCmpHide, saveAbxGoal,
  };
})();
