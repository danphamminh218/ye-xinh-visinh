/**
 * YÊ XINH Management, AI & Review Modules:
 * 1. Document Management (Real Upload + PDF/DOCX/PPTX Parse + Auto MCQ Extraction)
 * 2. AI Question Generator (5 methods + Style Analysis + Pending Review Queue)
 * 3. Question Bank (Search, Multi-Filter, Duplicate Detection, CRUD)
 * 4. Wrong Answer Notebook (Trắc nghiệm sai + Thuốc kháng sinh chưa nhớ)
 * 5. Admin Dashboard (Curriculum CRUD, Secure .env AI Config, Backup, Users)
 */
window.PagesMgmt = (() => {
  /* ==================== 1. DOCUMENT MANAGEMENT ==================== */
  async function renderDocuments() {
    const root = document.getElementById("page-root");
    const [dRes, cRes] = await Promise.all([API.get("/api/documents"), API.get("/api/curriculum")]);
    if (!dRes.ok) { root.innerHTML = API.renderError(dRes.data.error || "Không tải được kho tài liệu."); return; }
    const docs = dRes.data.documents || [];
    const chaps = cRes.data.subjects?.[0]?.chapters || [];
    const isAdmin = App.isAdmin();

    const typeLbl = {
      past_exam: ["Đề thi cũ", "badge-red"],
      slide: ["Slide bài giảng", "badge-sky"],
      textbook: ["Giáo trình", "badge-mint"],
      antibiotic: ["Thuốc kháng sinh", "badge-gold"],
      topic_note: ["Tài liệu tổng hợp", "badge-lav"],
      answer_key: ["File đáp án", "badge-sage"],
      image: ["Hình ảnh", "badge-gray"],
    };
    const stLbl = {
      success: ["Đọc thành công ✓", "badge-sage"],
      partial: ["Đọc một phần", "badge-gold"],
      ocr_needed: ["Ảnh scan / Cần OCR", "badge-red"],
      error: ["Lỗi đọc tệp", "badge-red"],
    };

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="hero-badge">📂 DOCUMENT MANAGEMENT • NỀN TẢNG DỮ LIỆU THẬT</div>
          <h1 class="hero-title">Quản Lý Tài Liệu Học Tập & Trích Xuất Đề Thi</h1>
          <p class="hero-desc">
            Hỗ trợ tải lên <strong>PDF, DOCX, PPTX, TXT/MD và Hình ảnh</strong> (tối đa 15 MB). Hệ thống trích xuất văn bản thực tế,
            báo rõ trạng thái đọc (không bao giờ giả vờ đọc được file ảnh scan/lỗi), và bảo vệ dữ liệu nguồn bằng phân quyền Admin.
          </p>
        </div>
        <div class="hero-art">${Mascots.goat("reading", 104)}</div>
      </div>

      ${isAdmin ? `
      <div class="card card-mint mb-2">
        <h3 style="margin:0 0 12px">⬆️ Tải tài liệu mới lên hệ thống (Quyền Quản trị)</h3>
        <div class="grid grid-3">
          <div class="field">
            <label for="doc-file">Chọn tệp (PDF, DOCX, PPTX, TXT, PNG/JPG • ≤ 15 MB)</label>
            <input id="doc-file" type="file" class="input" accept=".pdf,.docx,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp" />
          </div>
          <div class="field">
            <label for="doc-title">Tiêu đề hiển thị (để trống lấy tên tệp)</label>
            <input id="doc-title" class="input" placeholder="VD: Đề Cuối kỳ Vi sinh Y26..." />
          </div>
          <div class="field">
            <label for="doc-type">Phân loại tài liệu</label>
            <select id="doc-type" class="select">
              <option value="past_exam">Đề thi năm trước (Past Exam)</option>
              <option value="slide">Slide bài giảng</option>
              <option value="textbook">Giáo trình</option>
              <option value="antibiotic">Tài liệu học thuộc Thuốc Kháng Sinh</option>
              <option value="topic_note">Tài liệu chuyên đề / Tổng hợp</option>
              <option value="answer_key">File đáp án</option>
              <option value="image">Hình ảnh đề thi / Sơ đồ</option>
            </select>
          </div>
        </div>
        <div class="grid grid-3">
          <div class="field">
            <label for="doc-chap">Gắn vào Chương / Bài (tùy chọn)</label>
            <select id="doc-chap" class="select">
              <option value="">Chung toàn môn Vi sinh đại cương</option>
              ${chaps.map((c) => `<option value="${c.id}">${API.esc(c.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="doc-year">Năm thi / Năm ban hành</label>
            <input id="doc-year" type="number" class="input" value="2026" min="2015" max="2030" />
          </div>
          <div class="field" style="justify-content:flex-end">
            <button id="doc-upload-btn" class="btn btn-primary" style="margin-top:20px" onclick="PagesMgmt.uploadDocument()">⬆️ Tải lên & Trích xuất văn bản</button>
          </div>
        </div>
      </div>` : `
      <div class="card card-gold mb-2">
        <div class="flex-between">
          <div class="text-small">🔒 <strong>Chế độ xem tài liệu dùng chung:</strong> Bạn có thể xem toàn bộ nội dung trích xuất từ kho tài liệu bên dưới. Chỉ <strong>Quản trị viên (Admin)</strong> mới có quyền tải lên, trích xuất vào ngân hàng chung hoặc xóa tài liệu gốc.</div>
          <button class="btn btn-soft btn-sm" onclick="App.openAuthModal()">🔑 Đăng nhập Admin</button>
        </div>
      </div>`}

      <div class="card">
        <div class="flex-between mb-2">
          <h3 style="margin:0">📚 Kho tài liệu đã lưu (${docs.length} tệp)</h3>
          <span class="text-small">Đã đồng bộ sẵn toàn bộ Slide, Giáo trình, Simson KS & Đề thi Y20–Y25</span>
        </div>
        ${docs.length ? `
        <div class="table-wrap">
          <table class="yx-table">
            <thead><tr><th>Tài liệu & Tệp gốc</th><th>Loại</th><th>Chương</th><th>Trạng thái đọc</th><th>Hành động</th></tr></thead>
            <tbody>
              ${docs.map((d) => {
                const [tl, tc] = typeLbl[d.doc_type] || [d.doc_type, "badge-gray"];
                const [sl, sc] = stLbl[d.parse_status] || [d.parse_status, "badge-gray"];
                return `
                  <tr>
                    <td>
                      <strong>${API.esc(d.title)}</strong>
                      <div class="text-small">📄 ${API.esc(d.original_filename)} • ${d.page_count} trang • ${(d.text_len || 0).toLocaleString()} ký tự ${d.exam_year ? `• Năm ${d.exam_year}` : ""}</div>
                      <div class="text-small" style="color:var(--text-2)">${API.esc(d.parse_message)}</div>
                    </td>
                    <td><span class="badge ${tc}">${tl}</span></td>
                    <td class="text-small">${API.esc(d.chapter_name || "Toàn môn")}</td>
                    <td><span class="badge ${sc}">${sl}</span></td>
                    <td>
                      <div class="flex-wrap" style="gap:5px">
                        <button class="btn btn-soft btn-sm" onclick="PagesMgmt.previewDocument(${d.id})">👁 Xem nội dung</button>
                        ${isAdmin && d.text_len > 80 ? `<button class="btn btn-mint btn-sm" onclick="PagesMgmt.extractQuestionsFromDoc(${d.id}, '${API.esc(d.title)}')">⚡ Trích câu hỏi</button>` : ""}
                        ${isAdmin ? `<button class="btn btn-danger btn-sm" onclick="PagesMgmt.deleteDocument(${d.id})" aria-label="Xóa tài liệu">🗑</button>` : ""}
                      </div>
                    </td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>` : `<div class="empty-state">${Mascots.goat("reading", 84)}<p class="text-muted">Chưa có tài liệu nào được tải lên.</p></div>`}
      </div>`;
  }

  function uploadDocument() {
    const inp = document.getElementById("doc-file");
    if (!inp.files || !inp.files[0]) { API.toast("Vui lòng chọn một tệp trước khi tải lên!", "err"); return; }
    const file = inp.files[0];
    if (file.size > 15 * 1024 * 1024) {
      API.toast("Tệp vượt quá giới hạn tối đa 15 MB. Vui lòng nén nhỏ tệp trước khi tải lên.", "err");
      return;
    }
    const btn = document.getElementById("doc-upload-btn");
    btn.disabled = true;
    btn.textContent = "⏳ Đang đọc & trích xuất...";

    const reader = new FileReader();
    reader.onload = async () => {
      const res = await API.post("/api/documents/upload", {
        filename: file.name,
        title: document.getElementById("doc-title").value.trim() || file.name,
        doc_type: document.getElementById("doc-type").value,
        chapter_id: document.getElementById("doc-chap").value || null,
        exam_year: document.getElementById("doc-year").value || null,
        content_base64: reader.result,
      });
      btn.disabled = false;
      btn.textContent = "⬆️ Tải lên & Trích xuất văn bản";
      if (!res.ok) { API.toast(res.data.error || "Tải lên thất bại", "err"); return; }
      API.toast(res.data.parse_message, res.data.parse_status === "success" ? "ok" : "info");
      renderDocuments();
    };
    reader.readAsDataURL(file);
  }

  async function previewDocument(did) {
    const res = await API.get(`/api/documents/${did}`);
    if (!res.ok) { API.toast(res.data.error, "err"); return; }
    const d = res.data.document;
    App.openModal(`
      <div>
        <div class="flex-between mb-2">
          <h3 style="margin:0">📄 ${API.esc(d.title)}</h3>
          <button class="btn btn-sm btn-ghost" onclick="App.closeModal()">✕ Đóng</button>
        </div>
        <div class="flex-wrap mb-2" style="gap:6px">
          <span class="badge badge-mint">${d.page_count} trang</span>
          <span class="badge badge-gold">Trạng thái: ${API.esc(d.parse_status)}</span>
          <span class="badge badge-sky">Câu hỏi liên kết: ${d.linked_questions}</span>
        </div>
        <p class="text-small">${API.esc(d.parse_message)}</p>
        <pre style="background:var(--surface-tint);padding:14px;border-radius:14px;border:1px solid var(--border);max-height:52vh;overflow:auto;white-space:pre-wrap;font-family:inherit;font-size:12.8px">${API.esc(d.preview_text || "(Không có văn bản trích xuất được từ tệp này.)")}</pre>
      </div>`);
  }

  async function extractQuestionsFromDoc(did, title) {
    const res = await API.post(`/api/documents/${did}/extract-questions`, {
      create_past_exam: true,
      auto_approve: false,
      exam_title: title,
    });
    if (!res.ok) { API.toast(res.data.error || "Không trích xuất được câu hỏi", "err"); return; }
    API.toast(`${res.data.message} Vào mục Ngân hàng Câu hỏi (lọc Đang chờ duyệt) để kiểm tra và duyệt nhé!`, "ok");
  }

  async function deleteDocument(did) {
    if (!confirm("Xóa tài liệu này khỏi danh mục?")) return;
    await API.del(`/api/documents/${did}`);
    API.toast("Đã xóa tài liệu.", "ok");
    renderDocuments();
  }

  async function approvePendingQuestion(qid) {
    const res = await API.post(`/api/ai/pending/${qid}/decision`, { decision: "approve" });
    if (res.ok) {
      API.toast("Đã duyệt câu hỏi vào Ngân hàng chính thức! ✅", "ok");
      loadQuestionBankList();
    } else {
      API.toast(res.data.error || "Không đủ quyền kiểm duyệt", "err");
    }
  }

  /* ==================== 2. QUESTION BANK (WITH PAGINATION & RBAC) ==================== */
  let qbState = { q: "", chapter_id: "", source_type: "", difficulty: "", year: "", attempted: "", review_status: "approved", page: 1, pageSize: 25 };

  async function renderQuestionBank() {
    const root = document.getElementById("page-root");
    const cRes = await API.get("/api/curriculum");
    if (!cRes.ok) { root.innerHTML = API.renderError("Không tải được Ngân hàng câu hỏi."); return; }
    const chaps = cRes.data.subjects?.[0]?.chapters || [];
    const isAdmin = App.isAdmin();

    root.innerHTML = `
      <div class="flex-between mb-2">
        <div>
          <h1 style="margin:0;font-family:var(--font-display)">🗃 Ngân Hàng Câu Hỏi Thông Minh</h1>
          <p class="text-small" style="margin:2px 0 0">Tìm kiếm từ khóa, lọc đa chiều, phân trang nhanh, phát hiện trùng lặp${isAdmin ? ", chỉnh sửa & quản trị câu hỏi" : " (Chế độ xem — Admin mới sửa được nguồn chung)"}.</p>
        </div>
        <div class="flex-wrap">
          <button class="btn btn-soft btn-sm" onclick="PagesMgmt.checkDuplicates()">🔍 Quét câu trùng lặp</button>
          ${isAdmin ? `<button class="btn btn-primary btn-sm" onclick="PagesMgmt.openCreateQuestionModal()">➕ Thêm câu hỏi mới</button>` : ""}
        </div>
      </div>

      <div class="card mb-2">
        <div class="grid grid-4" style="gap:10px">
          <input id="qb-q" class="input" placeholder="🔍 Tìm từ khóa câu hỏi / thuốc / virus..." value="${API.esc(qbState.q)}" oninput="PagesMgmt.qbFilter()" />
          <select id="qb-chap" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Tất cả chương</option>
            ${chaps.map((c) => `<option value="${c.id}" ${qbState.chapter_id === String(c.id) ? "selected" : ""}>${API.esc(c.name)}</option>`).join("")}
          </select>
          <select id="qb-src" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Tất cả nguồn</option>
            <option value="original" ${qbState.source_type === "original" ? "selected" : ""}>Đề thi gốc (Original)</option>
            <option value="textbook" ${qbState.source_type === "textbook" ? "selected" : ""}>Giáo trình YDS</option>
            <option value="ai_application" ${qbState.source_type === "ai_application" ? "selected" : ""}>Vận dụng lâm sàng</option>
            <option value="ai_distinction" ${qbState.source_type === "ai_distinction" ? "selected" : ""}>Phân biệt dễ nhầm</option>
            <option value="ai_expansion" ${qbState.source_type === "ai_expansion" ? "selected" : ""}>Mở rộng YDS</option>
            <option value="ai_variation" ${qbState.source_type === "ai_variation" ? "selected" : ""}>Biến thể nâng cao</option>
            <option value="ai_similar" ${qbState.source_type === "ai_similar" ? "selected" : ""}>Tương tự đề cũ</option>
          </select>
          <select id="qb-diff" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Tất cả độ khó</option>
            <option value="nhan_biet" ${qbState.difficulty === "nhan_biet" ? "selected" : ""}>Nhận biết</option>
            <option value="thong_hieu" ${qbState.difficulty === "thong_hieu" ? "selected" : ""}>Thông hiểu</option>
            <option value="van_dung" ${qbState.difficulty === "van_dung" ? "selected" : ""}>Vận dụng</option>
            <option value="van_dung_cao" ${qbState.difficulty === "van_dung_cao" ? "selected" : ""}>Vận dụng cao</option>
          </select>
          <select id="qb-year" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Tất cả năm thi</option>
            ${[2025, 2024, 2023, 2022, 2021, 2020].map((y) => `<option value="${y}" ${qbState.year === String(y) ? "selected" : ""}>Năm ${y}</option>`).join("")}
          </select>
          <select id="qb-att" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Đã làm & Chưa làm</option>
            <option value="done" ${qbState.attempted === "done" ? "selected" : ""}>Chỉ câu Đã làm</option>
            <option value="undone" ${qbState.attempted === "undone" ? "selected" : ""}>Chỉ câu Chưa làm</option>
          </select>
          <select id="qb-rev" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="approved" ${qbState.review_status === "approved" ? "selected" : ""}>Đã kiểm duyệt (Chính thức)</option>
            <option value="pending_review" ${qbState.review_status === "pending_review" ? "selected" : ""}>Đang chờ duyệt</option>
            <option value="" ${qbState.review_status === "" ? "selected" : ""}>Tất cả trạng thái</option>
          </select>
          <button class="btn btn-ghost btn-sm" onclick="PagesMgmt.qbReset()">↺ Đặt lại bộ lọc</button>
        </div>
      </div>

      <div id="qb-list"></div>`;
    await loadQuestionBankList();
  }

  function qbFilter() {
    qbState = {
      ...qbState,
      q: document.getElementById("qb-q")?.value.trim() || "",
      chapter_id: document.getElementById("qb-chap")?.value || "",
      source_type: document.getElementById("qb-src")?.value || "",
      difficulty: document.getElementById("qb-diff")?.value || "",
      year: document.getElementById("qb-year")?.value || "",
      attempted: document.getElementById("qb-att")?.value || "",
      review_status: document.getElementById("qb-rev")?.value || "",
      page: 1,
    };
    loadQuestionBankList();
  }

  function qbReset() {
    qbState = { q: "", chapter_id: "", source_type: "", difficulty: "", year: "", attempted: "", review_status: "approved", page: 1, pageSize: 25 };
    renderQuestionBank();
  }

  function qbGoPage(p) {
    qbState.page = Math.max(1, p);
    loadQuestionBankList();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function loadQuestionBankList() {
    const el = document.getElementById("qb-list");
    if (!el) return;
    el.innerHTML = `<div class="loading-box" style="padding:28px"><div class="spinner"></div><p>Đang tải câu hỏi...</p></div>`;
    const qs = new URLSearchParams();
    ["q", "chapter_id", "source_type", "difficulty", "year", "attempted", "review_status"].forEach((k) => {
      if (qbState[k]) qs.set(k, qbState[k]);
    });
    const limit = qbState.pageSize || 25;
    const offset = (qbState.page - 1) * limit;
    qs.set("limit", String(limit));
    qs.set("offset", String(offset));

    const res = await API.get(`/api/questions?${qs.toString()}`);
    if (!res.ok) { el.innerHTML = API.renderError(res.data.error); return; }
    const list = res.data.questions || [];
    const total = res.data.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const isAdmin = App.isAdmin();

    const pagerHtml = total > limit ? `
      <div class="pagination-bar">
        <div class="text-small">Trang <strong>${qbState.page} / ${totalPages}</strong> • Hiển thị ${offset + 1}–${offset + list.length} / <strong>${total}</strong> câu hỏi</div>
        <div class="flex-wrap" style="gap:6px">
          <button class="btn btn-soft btn-sm" ${qbState.page <= 1 ? "disabled" : ""} onclick="PagesMgmt.qbGoPage(${qbState.page - 1})">← Trang trước</button>
          <button class="btn btn-soft btn-sm" ${qbState.page >= totalPages ? "disabled" : ""} onclick="PagesMgmt.qbGoPage(${qbState.page + 1})">Trang sau →</button>
        </div>
      </div>` : "";

    el.innerHTML = `
      <div class="mb-1 text-small">Tìm thấy <strong>${total}</strong> câu hỏi khớp điều kiện (Trang ${qbState.page}/${totalPages})</div>
      ${list.map((q) => `
        <div class="card mb-2" style="padding:16px">
          <div class="flex-between mb-1">
            <div class="flex-wrap" style="gap:5px">
              <span class="badge badge-gray">#${q.id}</span>
              ${API.sourceBadge(q.source_type)}
              ${API.diffBadge(q.difficulty)}
              ${q.source_year ? `<span class="badge badge-mint">Năm ${q.source_year}</span>` : ""}
              ${q.chapter_name ? `<span class="badge badge-gray">${API.esc(q.chapter_name)}</span>` : ""}
              ${q.review_status !== "approved" ? `<span class="badge badge-gold">${q.review_status}</span>` : ""}
            </div>
            ${isAdmin ? `
            <div class="flex-wrap" style="gap:5px">
              ${q.review_status === "pending_review" ? `<button class="btn btn-mint btn-sm" onclick="PagesMgmt.approvePendingQuestion(${q.id})">✅ Duyệt</button>` : ""}
              <button class="btn btn-soft btn-sm" onclick="PagesMgmt.openEditQuestionModal(${q.id}, 'question-bank')">✏️ Sửa</button>
              <button class="btn btn-danger btn-sm" onclick="PagesMgmt.deleteQuestion(${q.id})" aria-label="Xóa câu hỏi">🗑</button>
            </div>` : ""}
          </div>
          <div style="font-weight:700;margin:6px 0">${API.fmtRich(q.stem)}</div>
          ${q.image_url ? `<img src="${API.esc(q.image_url)}" alt="Hình câu hỏi #${q.id}" class="q-img" loading="lazy" style="max-height:170px;margin:8px 0" onclick="App.openLightbox('${API.esc(q.image_url)}', 'Câu hỏi #${q.id}')" />` : ""}
          <div class="flex-wrap" style="gap:8px;font-size:13px">
            ${(q.options || []).map((o) => `<span style="padding:3px 8px;border-radius:8px;background:${o.key === q.correct_option_key ? "var(--sage-soft)" : "var(--surface-tint)"}"><strong>${o.key}.</strong> ${API.esc(o.text)}</span>`).join("")}
          </div>
          ${q.explanation ? `<div class="text-small mt-1">💡 ${API.esc(q.explanation)}</div>` : ""}
          <div class="text-small mt-1">📚 ${API.esc(q.source_reference || "")}</div>
        </div>`).join("") || `<div class="empty-state">${Mascots.goat("thinking", 82)}<h3>Không có câu hỏi nào khớp bộ lọc</h3><button class="btn btn-soft btn-sm mt-1" onclick="PagesMgmt.qbReset()">↺ Xem tất cả câu hỏi</button></div>`}
      ${pagerHtml}`;
  }

  async function checkDuplicates() {
    const res = await API.get("/api/questions/duplicates");
    const groups = res.data.duplicate_groups || [];
    App.openModal(`
      <div>
        <div class="flex-between mb-2"><h3 style="margin:0">🔍 Kết quả quét câu hỏi trùng lặp</h3><button class="btn btn-sm btn-ghost" onclick="App.closeModal()">✕ Đóng</button></div>
        <p class="text-small">Lưu ý: Một số câu hỏi giống hệt nhau có thể xuất hiện lại ở nhiều năm thi khác nhau (ví dụ Y20, Y21, Y22, Y24, Y25 đều lặp câu Klebsiella–E.coli!) — đây là câu "TỦ" tần suất cao!</p>
        ${groups.length ? groups.map((g) => `
          <div class="card card-soft mb-2" style="padding:12px">
            <span class="badge badge-red">Lặp ${g.count} lần</span>
            <div style="font-weight:700;margin:6px 0">${API.esc(g.questions[0]?.stem || "")}</div>
            <div class="text-small">${g.questions.map((q) => `#${q.id} (${q.source_reference || q.source_year || ""})`).join(" • ")}</div>
          </div>`).join("") : "<p class='text-muted'>Không phát hiện câu hỏi trùng lặp chính xác nào!</p>"}
      </div>`);
  }

  async function openCreateQuestionModal() {
    const cRes = await API.get("/api/curriculum");
    const chaps = cRes.data.subjects?.[0]?.chapters || [];
    App.openModal(`
      <div>
        <div class="flex-between mb-2"><h3 style="margin:0">➕ Thêm câu hỏi mới vào Ngân hàng</h3><button class="btn btn-sm btn-ghost" onclick="App.closeModal()">✕</button></div>
        <div class="field"><label>Nội dung câu hỏi</label><textarea id="nq-stem" class="textarea"></textarea></div>
        <div class="grid grid-2">
          <div class="field"><label>Phương án A</label><input id="nq-a" class="input" /></div>
          <div class="field"><label>Phương án B</label><input id="nq-b" class="input" /></div>
          <div class="field"><label>Phương án C</label><input id="nq-c" class="input" /></div>
          <div class="field"><label>Phương án D</label><input id="nq-d" class="input" /></div>
        </div>
        <div class="grid grid-3">
          <div class="field"><label>Đáp án đúng</label><select id="nq-key" class="select"><option>A</option><option>B</option><option>C</option><option>D</option></select></div>
          <div class="field"><label>Chương</label><select id="nq-chap" class="select">${chaps.map((c) => `<option value="${c.id}">${API.esc(c.name)}</option>`).join("")}</select></div>
          <div class="field"><label>Độ khó</label><select id="nq-diff" class="select"><option value="nhan_biet">Nhận biết</option><option value="thong_hieu" selected>Thông hiểu</option><option value="van_dung">Vận dụng</option><option value="van_dung_cao">Vận dụng cao</option></select></div>
        </div>
        <div class="field"><label>Giải thích chi tiết</label><textarea id="nq-exp" class="textarea"></textarea></div>
        <div class="field"><label>Nguồn tham khảo</label><input id="nq-ref" class="input" placeholder="VD: Slide Bài 3 trang 14" /></div>
        <button class="btn btn-primary" onclick="PagesMgmt.submitNewQuestion()">💾 Lưu câu hỏi</button>
      </div>`);
  }

  async function submitNewQuestion() {
    const opts = ["A", "B", "C", "D"].map((k) => ({ key: k, text: document.getElementById("nq-" + k.toLowerCase()).value.trim() })).filter((o) => o.text);
    const res = await API.post("/api/questions", {
      stem: document.getElementById("nq-stem").value.trim(),
      options: opts,
      correct_option_key: document.getElementById("nq-key").value,
      chapter_id: document.getElementById("nq-chap").value,
      difficulty: document.getElementById("nq-diff").value,
      explanation: document.getElementById("nq-exp").value.trim(),
      source_reference: document.getElementById("nq-ref").value.trim(),
    });
    if (!res.ok) { API.toast(res.data.error, "err"); return; }
    App.closeModal();
    API.toast("Đã lưu câu hỏi mới thành công! ✅", "ok");
    renderQuestionBank();
  }

  async function openEditQuestionModal(qid, returnPage) {
    const res = await API.get(`/api/questions?review_status=&limit=200`);
    const q = (res.data.questions || []).find((x) => x.id === qid);
    if (!q) { API.toast("Không tải được chi tiết câu hỏi", "err"); return; }
    const optMap = {};
    (q.options || []).forEach((o) => { optMap[o.key] = o.text; });
    App.openModal(`
      <div>
        <div class="flex-between mb-2"><h3 style="margin:0">✏️ Chỉnh sửa câu hỏi #${qid}</h3><button class="btn btn-sm btn-ghost" onclick="App.closeModal()">✕</button></div>
        <div class="field"><label>Nội dung câu hỏi</label><textarea id="eq-stem" class="textarea">${API.esc(q.stem)}</textarea></div>
        <div class="grid grid-2">
          ${["A", "B", "C", "D"].map((k) => `<div class="field"><label>Phương án ${k}</label><input id="eq-${k}" class="input" value="${API.esc(optMap[k] || "")}" /></div>`).join("")}
        </div>
        <div class="grid grid-2">
          <div class="field"><label>Đáp án đúng</label><select id="eq-key" class="select">${["A", "B", "C", "D", "E"].map((k) => `<option ${q.correct_option_key === k ? "selected" : ""}>${k}</option>`).join("")}</select></div>
          <div class="field"><label>Trạng thái kiểm duyệt</label><select id="eq-rev" class="select"><option value="approved" ${q.review_status === "approved" ? "selected" : ""}>Đã duyệt (Chính thức)</option><option value="pending_review" ${q.review_status === "pending_review" ? "selected" : ""}>Chờ duyệt</option><option value="rejected" ${q.review_status === "rejected" ? "selected" : ""}>Từ chối</option></select></div>
        </div>
        <div class="field"><label>Giải thích</label><textarea id="eq-exp" class="textarea">${API.esc(q.explanation || "")}</textarea></div>
        <div class="field"><label>Nguồn tham khảo</label><input id="eq-ref" class="input" value="${API.esc(q.source_reference || "")}" /></div>
        <button class="btn btn-primary" onclick="PagesMgmt.saveEditedQuestion(${qid}, '${returnPage}')">💾 Lưu thay đổi</button>
      </div>`);
  }

  async function saveEditedQuestion(qid, returnPage) {
    const opts = ["A", "B", "C", "D"].map((k) => ({ key: k, text: document.getElementById(`eq-${k}`).value.trim() })).filter((o) => o.text);
    const res = await API.put(`/api/questions/${qid}`, {
      stem: document.getElementById("eq-stem").value.trim(),
      options: opts,
      correct_option_key: document.getElementById("eq-key").value,
      review_status: document.getElementById("eq-rev").value,
      explanation: document.getElementById("eq-exp").value.trim(),
      source_reference: document.getElementById("eq-ref").value.trim(),
    });
    if (!res.ok) { API.toast(res.data.error, "err"); return; }
    App.closeModal();
    API.toast("Đã cập nhật câu hỏi! ✅", "ok");
    App.go(returnPage);
  }

  async function deleteQuestion(qid) {
    if (!confirm(`Xóa vĩnh viễn câu hỏi #${qid}?`)) return;
    await API.del(`/api/questions/${qid}`);
    API.toast("Đã xóa câu hỏi.", "ok");
    loadQuestionBankList();
  }

  /* ==================== 4. WRONG ANSWER NOTEBOOK ==================== */
  let wnChapFilter = "";

  async function renderWrongNotebook() {
    const root = document.getElementById("page-root");
    const [res, curRes] = await Promise.all([API.get("/api/wrong-notebook"), API.get("/api/curriculum")]);
    if (!res.ok) { root.innerHTML = API.renderError(res.data.error || "Không tải được Sổ Câu Hỏi Sai."); return; }
    const { items = [], weak_antibiotic_cards = [], weak_antibiotic_groups = [] } = res.data;
    const chaps = curRes.data.subjects?.[0]?.chapters || [];
    const filtered = wnChapFilter ? items.filter((it) => String(it.chapter_id || "") === wnChapFilter) : items;

    root.innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="hero-badge">📓 SỔ TAY KIẾN THỨC RIÊNG • WRONG ANSWER NOTEBOOK</div>
          <h1 class="hero-title">Sổ Câu Hỏi Sai & Thuốc Kháng Sinh Chưa Nhớ</h1>
          <p class="hero-desc">
            Mọi câu bạn làm sai trong đề thi, ôn theo bài hay Daily Quiz và các thẻ kháng sinh đánh dấu "Chưa nhớ / Cần ôn lại" đều được lưu riêng cho tài khoản của bạn!
          </p>
          <div class="hero-actions">
            ${filtered.length ? `<button class="btn btn-primary" onclick="PagesMgmt.practiceWrongOnly()">🔥 Làm lại ${filtered.length} câu sai (Chọn Practice / Exam Mode)</button>` : ""}
            <button class="btn btn-mint" onclick="PagesAntibiotics.setFcFilter('all','',true); App.go('antibiotics'); PagesAntibiotics.switchTab('flashcards')">💊 Ôn thẻ Kháng sinh chưa nhớ</button>
          </div>
        </div>
        <div class="hero-art">${Mascots.goat("encourage", 108)}</div>
      </div>

      <div class="grid grid-2">
        <div>
          <div class="flex-between mb-2">
            <h3 style="margin:0">❌ Câu hỏi trắc nghiệm cần ôn lại (${filtered.length} câu)</h3>
            <select class="select" style="width:auto;min-width:190px;padding:6px 10px;font-size:12.5px" onchange="PagesMgmt.setWnChapter(this.value)">
              <option value="">Tất cả chương (${items.length})</option>
              ${chaps.map((c) => `<option value="${c.id}" ${wnChapFilter === String(c.id) ? "selected" : ""}>${API.esc(c.name)}</option>`).join("")}
            </select>
          </div>
          ${filtered.length ? filtered.map((it) => {
            const q = it.question;
            if (!q) return "";
            return `
              <div class="card card-rose mb-2" style="padding:16px">
                <div class="flex-between mb-1">
                  <div class="flex-wrap" style="gap:5px">
                    <span class="badge badge-red">Sai ${it.wrong_count} lần</span>
                    <span class="badge badge-gray">${API.esc(it.chapter_name || "Vi sinh")}</span>
                    <span class="text-small">Gần nhất: ${API.esc((it.last_wrong_at || "").slice(0, 10))}</span>
                  </div>
                  <button class="btn btn-mint btn-sm" onclick="PagesMgmt.markWrongMastered(${q.id})">✓ Đã nắm vững</button>
                </div>
                <div style="font-weight:700;margin:6px 0">${API.fmtRich(q.stem)}</div>
                <div class="text-small" style="color:#165B2D"><strong>Đáp án chuẩn (${q.correct_option_key}):</strong> ${API.esc((q.options || []).find((o) => o.key === q.correct_option_key)?.text || "")}</div>
                ${q.explanation ? `<div class="text-small mt-1">${API.esc(q.explanation)}</div>` : ""}
                <div class="text-small mt-1">📚 ${API.esc(q.source_reference || "")}</div>
                <div class="flex gap-sm mt-2">
                  <input id="wn-note-${q.id}" class="input" style="padding:6px 10px;font-size:12.5px" value="${API.esc(it.note || "")}" placeholder="✏️ Thêm ghi chú mẹo nhớ của riêng bạn..." />
                  <button class="btn btn-soft btn-sm" onclick="PagesMgmt.saveWrongNote(${q.id})">Lưu</button>
                </div>
              </div>`;
          }).join("") : `<div class="empty-state">${Mascots.goat("happy", 82)}<p class="text-muted">Tuyệt vời! Hiện chưa có câu hỏi sai nào tồn đọng trong mục này.</p></div>`}
        </div>

        <div>
          <h3 style="margin:0 0 10px">💊 Thuốc & Flashcard Kháng sinh cần ôn lại (${weak_antibiotic_cards.length + weak_antibiotic_groups.length})</h3>
          ${weak_antibiotic_groups.map((g) => `
            <div class="card card-gold mb-2" style="padding:14px">
              <div class="flex-between">
                <div><strong>${API.esc(g.group_name)}</strong><div class="text-small">${API.esc(g.target_label)} • Nhầm ${g.wrong_count} lần</div></div>
                <button class="btn btn-soft btn-sm" onclick="App.go('antibiotics')">Ôn ngay</button>
              </div>
            </div>`).join("")}
          ${weak_antibiotic_cards.map((c) => `
            <div class="card mb-2" style="padding:14px">
              <span class="badge badge-gold mb-1">${API.esc(c.card_type_label)} • Sai/Chưa nhớ ${c.wrong_count} lần</span>
              <div style="font-weight:700;font-size:13.5px">${API.fmtRich(c.front)}</div>
              <div class="text-small mt-1" style="background:var(--surface-tint);padding:8px;border-radius:10px">${API.fmtRich(c.back)}</div>
            </div>`).join("")}
          ${!(weak_antibiotic_cards.length + weak_antibiotic_groups.length)
            ? `<div class="empty-state">${Mascots.goat("antibiotic", 82)}<p class="text-muted">Chưa có thẻ kháng sinh nào bị đánh dấu Chưa nhớ! Hãy thử làm Flashcard hoặc Active Recall nhé.</p></div>` : ""}
        </div>
      </div>`;
  }

  function setWnChapter(val) {
    wnChapFilter = val;
    renderWrongNotebook();
  }

  async function saveWrongNote(qid) {
    const note = document.getElementById(`wn-note-${qid}`)?.value || "";
    const res = await API.post(`/api/wrong-notebook/${qid}/note`, { note });
    if (res.ok) API.toast("Đã lưu ghi chú mẹo nhớ của riêng bạn! 📝", "ok");
    else API.toast(res.data.error || "Lỗi lưu ghi chú", "err");
  }

  async function markWrongMastered(qid) {
    await API.post(`/api/wrong-notebook/${qid}/master`, { is_mastered: true });
    API.toast("Đã đánh dấu nắm vững! 🎉", "ok");
    renderWrongNotebook();
  }

  function practiceWrongOnly() {
    QuizEngine.openModeSelector({
      title: "Luyện Lại Sổ Câu Hỏi Sai",
      subtitle: "Tập trung xử lý dứt điểm những câu bạn từng làm sai — chọn Practice Mode để xem lời giải ngay hoặc Exam Mode để kiểm tra độ vững.",
      badge: "WRONG NOTEBOOK",
      countLabel: "Tối đa 50 câu sai",
      timeLabel: "Tùy chỉnh theo số câu",
      backRoute: "wrong-notebook",
      endpoint: "/api/wrong-notebook/practice",
      payload: { chapter_id: wnChapFilter ? Number(wnChapFilter) : null },
    });
  }

  /* ==================== 5. ADMIN DASHBOARD (STRICT RBAC GATE) ==================== */
  async function renderAdmin() {
    const root = document.getElementById("page-root");
    const [adRes, curRes] = await Promise.all([API.get("/api/admin/overview"), API.get("/api/curriculum")]);
    if (adRes.status === 403 || !App.isAdmin()) {
      root.innerHTML = `
        <div class="card" style="max-width:560px;margin:24px auto;text-align:center;padding:32px">
          ${Mascots.goat("microscope", 104)}
          <h2 style="margin:10px 0 6px">🔒 Khu Vực Dành Riêng Cho Quản Trị Viên</h2>
          <p class="text-muted">Để bảo vệ ngân hàng câu hỏi chung, đề thi gốc, tài liệu và cấu hình AI API khỏi bị thay đổi ngoài ý muốn, vui lòng đăng nhập bằng tài khoản <strong>Admin</strong>.</p>
          <div style="text-align:left;max-width:340px;margin:18px auto 0">
            <div class="field"><label for="adm-gate-u">Tài khoản Quản trị</label><input id="adm-gate-u" class="input" value="admin" autocomplete="username" /></div>
            <div class="field"><label for="adm-gate-p">Mật khẩu Quản trị</label><input id="adm-gate-p" type="password" class="input" placeholder="Nhập mật khẩu Admin..." onkeydown="if(event.key==='Enter') PagesMgmt.adminGateLogin()" /></div>
            <button class="btn btn-primary" style="width:100%" onclick="PagesMgmt.adminGateLogin()">🔑 Đăng nhập Quản trị viên</button>
          </div>
        </div>`;
      return;
    }
    if (!adRes.ok) { root.innerHTML = API.renderError(adRes.data.error || "Lỗi tải trang Quản trị."); return; }

    const { users = [], backups = [], counts = {}, difficulty_counts: dc = {} } = adRes.data;
    const subjects = curRes.data.subjects || [];
    const totalApproved = Math.max(1, counts.questions_approved || 1);

    root.innerHTML = `
      <div class="flex-between mb-2">
        <div>
          <h1 style="margin:0;font-family:var(--font-display)">⚙️ Quản Trị Hệ Thống YÊ XINH</h1>
          <p class="text-small" style="margin:2px 0 0">Quản lý cấu trúc môn học, ngân hàng câu hỏi nâng cao, sao lưu dữ liệu và phân quyền tài khoản.</p>
        </div>
        <div class="flex-wrap">
          <button class="btn btn-soft" onclick="PagesMgmt.syncAntibiotics()">🔄 Đồng bộ Tài liệu Kháng Sinh</button>
          <button class="btn btn-mint" onclick="PagesMgmt.createBackup()">💾 Tạo bản Sao lưu JSON ngay</button>
        </div>
      </div>

      <div class="grid grid-4 mb-2">
        <div class="stat-card"><div class="stat-icon red">📚</div><div><div class="stat-val">${counts.questions_approved || 0}</div><div class="stat-label">Câu chính thức (+${counts.questions_pending || 0} chờ)</div></div></div>
        <div class="stat-card"><div class="stat-icon mint">📂</div><div><div class="stat-val">${counts.documents || 0}</div><div class="stat-label">Tài liệu (${counts.past_exams || 0} đề cũ)</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">💊</div><div><div class="stat-val">${counts.antibiotic_drugs || 0}</div><div class="stat-label">Thuốc KS (${counts.antibiotic_flashcards || 0} thẻ)</div></div></div>
        <div class="stat-card"><div class="stat-icon lav">👥</div><div><div class="stat-val">${users.length}</div><div class="stat-label">Tài khoản hệ thống</div></div></div>
      </div>

      <div class="grid grid-2 mb-2">
        <div class="card card-lav">
          <h3 style="margin:0 0 8px">📊 Phân bố độ khó Ngân hàng câu hỏi</h3>
          <p class="text-small" style="margin:0 0 12px">Toàn bộ câu hỏi (bao gồm <strong>Bộ 300 câu Vận dụng & Vận dụng cao</strong>) đã được biên soạn sẵn, kiểm duyệt chuẩn YDS và không cần kết nối API ngoài.</p>
          ${[
            ["van_dung_cao", "💀 Vận dụng cao (Cực khó)", "red"],
            ["van_dung", "🔥 Vận dụng lâm sàng & cơ chế", "gold"],
            ["thong_hieu", "📘 Thông hiểu", ""],
            ["nhan_biet", "🌱 Nhận biết", ""],
          ].map(([k, lbl, barCls]) => {
            const v = dc[k] || 0;
            const pct = Math.round(100 * v / totalApproved);
            return `
              <div style="margin-bottom:10px">
                <div class="flex-between" style="font-size:12.8px;margin-bottom:4px">
                  <strong>${lbl}</strong>
                  <span><strong>${v}</strong> câu (${pct}%)</span>
                </div>
                <div class="progress-track"><div class="progress-fill ${barCls}" style="width:${pct}%"></div></div>
              </div>`;
          }).join("")}
        </div>

        <div class="card">
          <h3 style="margin:0 0 8px">💾 Sao lưu & Khôi phục dữ liệu (SQLite Backup)</h3>
          <p class="text-small">Dữ liệu được lưu vĩnh viễn trong cơ sở dữ liệu SQLite (WAL mode). Xuất & tải xuống bản sao lưu JSON bảo mật:</p>
          <button class="btn btn-mint mb-2" onclick="PagesMgmt.createBackup()">📦 Xuất bản sao lưu mới</button>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${backups.length ? backups.map((b) => `
              <div class="flex-between" style="padding:7px 10px;background:var(--surface-tint);border-radius:10px;font-size:12.5px">
                <span>📦 ${API.esc(b)}</span>
                <button class="btn btn-sm btn-soft" onclick="PagesMgmt.downloadBackup('${API.esc(b)}')">⬇ Tải về</button>
              </div>`).join("") : "<p class='text-small'>Chưa có bản sao lưu JSON nào.</p>"}
          </div>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <h3 style="margin:0 0 10px">🗂 Quản lý Môn học & Chương</h3>
          <div class="flex gap-sm mb-2">
            <input id="adm-new-sub" class="input" placeholder="Tên môn học mới (VD: Sinh hóa, Giải phẫu...)" />
            <button class="btn btn-mint btn-sm" onclick="PagesMgmt.addSubject()">+ Thêm môn</button>
          </div>
          ${subjects.map((s) => `
            <div style="background:var(--surface-tint);padding:10px 12px;border-radius:12px;margin-bottom:8px">
              <div class="flex-between">
                <strong>📘 ${API.esc(s.name)}</strong>
                <span class="text-small">${(s.chapters || []).length} chương</span>
              </div>
              <div class="mt-1" style="padding-left:10px">
                ${(s.chapters || []).map((c) => `<div class="text-small">• ${API.esc(c.name)} (${c.question_count} câu)</div>`).join("")}
              </div>
              <div class="flex gap-sm mt-1">
                <input id="adm-ch-${s.id}" class="input" style="padding:6px 10px;font-size:12.5px" placeholder="Thêm chương mới cho môn này..." />
                <button class="btn btn-soft btn-sm" onclick="PagesMgmt.addChapter(${s.id})">+ Chương</button>
              </div>
            </div>`).join("")}
        </div>

        <div class="card">
          <h3 style="margin:0 0 10px">👥 Quản lý & Phân quyền Tài khoản</h3>
          <div class="table-wrap">
            <table class="yx-table">
              <thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Chuỗi</th><th>Phân quyền</th></tr></thead>
              <tbody>
                ${users.map((u) => `
                  <tr>
                    <td><strong>@${API.esc(u.username)}</strong><div class="text-small">${API.esc(u.display_name)}</div></td>
                    <td><span class="badge ${u.role === "admin" ? "badge-red" : "badge-mint"}">${u.role}</span></td>
                    <td>🧧 ${u.streak_days}d</td>
                    <td>
                      ${u.id !== App.getCurrentUser()?.id ? `
                        <button class="btn btn-soft btn-sm" onclick="PagesMgmt.toggleUserRole(${u.id}, '${u.role === "admin" ? "student" : "admin"}')">
                          ${u.role === "admin" ? "Hạ Student" : "Nâng Admin"}
                        </button>` : `<span class="text-small">Đang dùng</span>`}
                    </td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  async function adminGateLogin() {
    const username = document.getElementById("adm-gate-u")?.value.trim() || "admin";
    const password = document.getElementById("adm-gate-p")?.value || "";
    const res = await API.post("/api/auth/login", { username, password });
    if (!res.ok) { API.toast(res.data.error || "Sai mật khẩu Quản trị", "err"); return; }
    API.setToken(res.data.token);
    await App.refreshHeaderStats();
    API.toast("Đăng nhập Quản trị viên thành công! ⚙️", "ok");
    renderAdmin();
  }

  async function downloadBackup(filename) {
    try {
      const resp = await fetch(`/api/admin/backup/${encodeURIComponent(filename)}`, {
        headers: { Authorization: "Bearer " + API.getToken() },
      });
      if (!resp.ok) { API.toast("Không thể tải bản sao lưu (cần quyền Admin).", "err"); return; }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      API.toast(`Đang tải xuống ${filename}!`, "ok");
    } catch (_) {
      API.toast("Lỗi kết nối khi tải bản sao lưu.", "err");
    }
  }

  async function toggleUserRole(targetUid, newRole) {
    const res = await API.post(`/api/admin/users/${targetUid}/role`, { role: newRole });
    if (res.ok) { API.toast("Đã cập nhật phân quyền tài khoản!", "ok"); renderAdmin(); }
    else API.toast(res.data.error || "Lỗi cập nhật quyền", "err");
  }

  async function createBackup() {
    const res = await API.post("/api/admin/backup", {});
    if (res.ok) { API.toast(`Đã tạo bản sao lưu ${res.data.filename}!`, "ok"); renderAdmin(); }
  }

  async function syncAntibiotics() {
    const res = await API.post("/api/antibiotics/sync", {});
    if (res.ok) API.toast(res.data.message, "ok");
  }

  async function addSubject() {
    const name = document.getElementById("adm-new-sub").value.trim();
    if (!name) return;
    const res = await API.post("/api/curriculum/subject", { name });
    if (res.ok) { API.toast("Đã thêm môn học mới!", "ok"); renderAdmin(); }
  }

  async function addChapter(sid) {
    const name = document.getElementById(`adm-ch-${sid}`).value.trim();
    if (!name) return;
    const res = await API.post("/api/curriculum/chapter", { subject_id: sid, name });
    if (res.ok) { API.toast("Đã thêm chương mới!", "ok"); renderAdmin(); }
  }

  return {
    renderDocuments, uploadDocument, previewDocument, extractQuestionsFromDoc, deleteDocument, approvePendingQuestion,
    renderQuestionBank, qbFilter, qbReset, qbGoPage, checkDuplicates, openCreateQuestionModal, submitNewQuestion, openEditQuestionModal, saveEditedQuestion, deleteQuestion,
    renderWrongNotebook, setWnChapter, saveWrongNote, markWrongMastered, practiceWrongOnly,
    renderAdmin, adminGateLogin, downloadBackup, toggleUserRole, createBackup, syncAntibiotics, addSubject, addChapter,
  };
})();
