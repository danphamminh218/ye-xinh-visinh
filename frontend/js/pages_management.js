/**
 * YÊ XINH Management & Review Pages — Clean Minimal Edition
 * 1. Documents   2. Question Bank   3. Wrong Notebook   4. Admin
 */
window.PagesMgmt = (() => {
  /* ==================== 1. DOCUMENTS ==================== */
  async function renderDocuments() {
    const root = document.getElementById("page-root");
    const [dRes, cRes] = await Promise.all([API.get("/api/documents"), API.get("/api/curriculum")]);
    if (!dRes.ok) { root.innerHTML = API.renderError(dRes.data.error || "Không tải được tài liệu."); return; }
    const docs = dRes.data.documents || [];
    const chaps = cRes.data.subjects?.[0]?.chapters || [];
    const isAdmin = App.isAdmin();

    const typeLbl = {
      past_exam: ["Đề cũ", "badge-red"],
      slide: ["Slide", "badge-sky"],
      textbook: ["Giáo trình", "badge-mint"],
      antibiotic: ["Kháng sinh", "badge-gold"],
      topic_note: ["Tổng hợp", "badge-lav"],
      answer_key: ["Đáp án", "badge-sage"],
      image: ["Hình ảnh", "badge-gray"],
    };
    const stLbl = {
      success: ["Đã đọc ✓", "badge-sage"],
      partial: ["Một phần", "badge-gold"],
      ocr_needed: ["Cần OCR", "badge-red"],
      error: ["Lỗi", "badge-red"],
    };

    root.innerHTML = `
      <div class="page-head">
        <div class="page-head-left">
          <h1 class="page-title">Tài liệu</h1>
          <span class="badge badge-mint">${docs.length} tệp</span>
        </div>
        ${!isAdmin ? `<button class="btn btn-soft btn-sm" onclick="App.openAuthModal()">🔑 Admin</button>` : Mascots.goat("reading", 52)}
      </div>

      ${isAdmin ? `
      <details class="clean-details mb-2">
        <summary>⬆️ Tải tài liệu mới (PDF, DOCX, PPTX, TXT, Ảnh ≤ 15 MB)</summary>
        <div class="grid grid-3 mt-2">
          <div class="field"><label for="doc-file">Tệp</label><input id="doc-file" type="file" class="input" accept=".pdf,.docx,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp" /></div>
          <div class="field"><label for="doc-title">Tiêu đề</label><input id="doc-title" class="input" placeholder="Để trống lấy tên tệp" /></div>
          <div class="field">
            <label for="doc-type">Loại</label>
            <select id="doc-type" class="select">
              <option value="past_exam">Đề thi cũ</option>
              <option value="slide">Slide</option>
              <option value="textbook">Giáo trình</option>
              <option value="antibiotic">Thuốc Kháng Sinh</option>
              <option value="topic_note">Tổng hợp</option>
              <option value="answer_key">Đáp án</option>
              <option value="image">Hình ảnh</option>
            </select>
          </div>
          <div class="field">
            <label for="doc-chap">Bài</label>
            <select id="doc-chap" class="select">
              <option value="">Toàn môn</option>
              ${chaps.map((c) => `<option value="${c.id}">${API.esc(c.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field"><label for="doc-year">Năm</label><input id="doc-year" type="number" class="input" value="2026" min="2015" max="2030" /></div>
          <div class="field" style="justify-content:flex-end">
            <button id="doc-upload-btn" class="btn btn-primary" onclick="PagesMgmt.uploadDocument()">⬆️ Tải lên</button>
          </div>
        </div>
      </details>` : ""}

      ${docs.length ? `
      <div class="table-wrap">
        <table class="yx-table">
          <thead><tr><th>Tài liệu</th><th>Loại</th><th>Trạng thái</th><th></th></tr></thead>
          <tbody>
            ${docs.map((d) => {
              const [tl, tc] = typeLbl[d.doc_type] || [d.doc_type, "badge-gray"];
              const [sl, sc] = stLbl[d.parse_status] || [d.parse_status, "badge-gray"];
              return `
                <tr>
                  <td>
                    <strong>${API.esc(d.title)}</strong>
                    <div class="text-small">${API.esc(d.original_filename)} · ${d.page_count} trang ${d.exam_year ? `· ${d.exam_year}` : ""}</div>
                  </td>
                  <td><span class="badge ${tc}">${tl}</span></td>
                  <td><span class="badge ${sc}">${sl}</span></td>
                  <td>
                    <div class="flex-wrap" style="gap:5px;justify-content:flex-end">
                      <button class="btn btn-soft btn-sm" onclick="PagesMgmt.previewDocument(${d.id})">Xem</button>
                      ${isAdmin && d.text_len > 80 ? `<button class="btn btn-mint btn-sm" onclick="PagesMgmt.extractQuestionsFromDoc(${d.id}, '${API.esc(d.title)}')">Trích câu</button>` : ""}
                      ${isAdmin ? `<button class="btn btn-danger btn-sm" onclick="PagesMgmt.deleteDocument(${d.id})" aria-label="Xóa">🗑</button>` : ""}
                    </div>
                  </td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>` : `<div class="empty-state">${Mascots.goat("reading", 72)}<p class="text-small">Chưa có tài liệu</p></div>`}`;
  }

  function uploadDocument() {
    const inp = document.getElementById("doc-file");
    if (!inp.files || !inp.files[0]) { API.toast("Chọn tệp trước khi tải lên!", "err"); return; }
    const file = inp.files[0];
    if (file.size > 15 * 1024 * 1024) { API.toast("Tệp vượt quá 15 MB.", "err"); return; }
    const btn = document.getElementById("doc-upload-btn");
    btn.disabled = true;
    btn.textContent = "⏳ Đang đọc...";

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
      btn.textContent = "⬆️ Tải lên";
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
          <h3 style="margin:0">${API.esc(d.title)}</h3>
          <button class="btn btn-sm btn-ghost" onclick="App.closeModal()">✕</button>
        </div>
        <div class="flex-wrap mb-2" style="gap:6px">
          <span class="badge badge-mint">${d.page_count} trang</span>
          <span class="badge badge-sky">${d.linked_questions} câu liên kết</span>
        </div>
        <pre style="background:var(--surface-tint);padding:14px;border-radius:12px;border:1px solid var(--border);max-height:56vh;overflow:auto;white-space:pre-wrap;font-family:inherit;font-size:12.8px">${API.esc(d.preview_text || "(Không có văn bản trích xuất)")}</pre>
      </div>`);
  }

  async function extractQuestionsFromDoc(did, title) {
    const res = await API.post(`/api/documents/${did}/extract-questions`, {
      create_past_exam: true,
      auto_approve: false,
      exam_title: title,
    });
    if (!res.ok) { API.toast(res.data.error || "Không trích xuất được", "err"); return; }
    API.toast(`${res.data.message} Kiểm tra trong Ngân hàng câu hỏi (Chờ duyệt).`, "ok");
  }

  async function deleteDocument(did) {
    if (!confirm("Xóa tài liệu này?")) return;
    await API.del(`/api/documents/${did}`);
    API.toast("Đã xóa tài liệu.", "ok");
    renderDocuments();
  }

  async function approvePendingQuestion(qid) {
    const res = await API.post(`/api/ai/pending/${qid}/decision`, { decision: "approve" });
    if (res.ok) { API.toast("Đã duyệt ✓", "ok"); loadQuestionBankList(); }
    else API.toast(res.data.error || "Không đủ quyền", "err");
  }

  /* ==================== 2. QUESTION BANK ==================== */
  let qbState = { q: "", chapter_id: "", source_type: "", difficulty: "", year: "", attempted: "", review_status: "approved", page: 1, pageSize: 25 };

  async function renderQuestionBank() {
    const root = document.getElementById("page-root");
    const cRes = await API.get("/api/curriculum");
    if (!cRes.ok) { root.innerHTML = API.renderError("Không tải được Ngân hàng câu hỏi."); return; }
    const chaps = cRes.data.subjects?.[0]?.chapters || [];
    const isAdmin = App.isAdmin();

    root.innerHTML = `
      <div class="page-head">
        <div class="page-head-left">
          <h1 class="page-title">Ngân hàng câu hỏi</h1>
        </div>
        <div class="flex-wrap">
          <button class="btn btn-soft btn-sm" onclick="PagesMgmt.checkDuplicates()">🔍 Quét trùng</button>
          ${isAdmin ? `<button class="btn btn-primary btn-sm" onclick="PagesMgmt.openCreateQuestionModal()">+ Thêm câu</button>` : ""}
        </div>
      </div>

      <div class="card mb-2" style="padding:14px 16px">
        <div class="grid grid-4" style="gap:8px">
          <input id="qb-q" class="input" placeholder="🔍 Tìm từ khóa..." value="${API.esc(qbState.q)}" oninput="PagesMgmt.qbFilter()" />
          <select id="qb-chap" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Tất cả bài</option>
            ${chaps.map((c) => `<option value="${c.id}" ${qbState.chapter_id === String(c.id) ? "selected" : ""}>${API.esc(c.name.split("—")[0].trim())}</option>`).join("")}
          </select>
          <select id="qb-diff" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Tất cả độ khó</option>
            <option value="nhan_biet" ${qbState.difficulty === "nhan_biet" ? "selected" : ""}>Nhận biết</option>
            <option value="thong_hieu" ${qbState.difficulty === "thong_hieu" ? "selected" : ""}>Thông hiểu</option>
            <option value="van_dung" ${qbState.difficulty === "van_dung" ? "selected" : ""}>Vận dụng</option>
            <option value="van_dung_cao" ${qbState.difficulty === "van_dung_cao" ? "selected" : ""}>Vận dụng cao</option>
          </select>
          <select id="qb-src" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Tất cả nguồn</option>
            <option value="original" ${qbState.source_type === "original" ? "selected" : ""}>Đề thi gốc</option>
            <option value="textbook" ${qbState.source_type === "textbook" ? "selected" : ""}>Giáo trình YDS</option>
            <option value="ai_application" ${qbState.source_type === "ai_application" ? "selected" : ""}>Vận dụng lâm sàng</option>
            <option value="ai_distinction" ${qbState.source_type === "ai_distinction" ? "selected" : ""}>Phân biệt dễ nhầm</option>
            <option value="ai_expansion" ${qbState.source_type === "ai_expansion" ? "selected" : ""}>Mở rộng YDS</option>
            <option value="ai_variation" ${qbState.source_type === "ai_variation" ? "selected" : ""}>Biến thể nâng cao</option>
            <option value="ai_similar" ${qbState.source_type === "ai_similar" ? "selected" : ""}>Tương tự đề cũ</option>
          </select>
          <select id="qb-year" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Tất cả năm</option>
            ${[2027, 2025, 2024, 2023, 2022, 2021, 2020].map((y) => `<option value="${y}" ${qbState.year === String(y) ? "selected" : ""}>${y}</option>`).join("")}
          </select>
          <select id="qb-att" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="">Đã làm & Chưa làm</option>
            <option value="done" ${qbState.attempted === "done" ? "selected" : ""}>Đã làm</option>
            <option value="undone" ${qbState.attempted === "undone" ? "selected" : ""}>Chưa làm</option>
          </select>
          <select id="qb-rev" class="select" onchange="PagesMgmt.qbFilter()">
            <option value="approved" ${qbState.review_status === "approved" ? "selected" : ""}>Chính thức</option>
            <option value="pending_review" ${qbState.review_status === "pending_review" ? "selected" : ""}>Chờ duyệt</option>
            <option value="" ${qbState.review_status === "" ? "selected" : ""}>Tất cả</option>
          </select>
          <button class="btn btn-ghost btn-sm" onclick="PagesMgmt.qbReset()">↺ Đặt lại</button>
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
    el.innerHTML = `<div class="loading-box" style="padding:24px"><div class="spinner"></div></div>`;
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
        <span class="text-small">Trang <strong>${qbState.page}/${totalPages}</strong> · ${total} câu</span>
        <div class="flex gap-sm">
          <button class="btn btn-soft btn-sm" ${qbState.page <= 1 ? "disabled" : ""} onclick="PagesMgmt.qbGoPage(${qbState.page - 1})">← Trước</button>
          <button class="btn btn-soft btn-sm" ${qbState.page >= totalPages ? "disabled" : ""} onclick="PagesMgmt.qbGoPage(${qbState.page + 1})">Sau →</button>
        </div>
      </div>` : "";

    el.innerHTML = `
      <div class="mb-1 text-small"><strong>${total}</strong> câu hỏi (Trang ${qbState.page}/${totalPages})</div>
      ${list.map((q) => `
        <div class="card mb-2" style="padding:16px 18px">
          <div class="flex-between mb-1">
            <div class="flex-wrap" style="gap:5px">
              <span class="badge badge-gray">#${q.id}</span>
              ${API.diffBadge(q.difficulty)}
              ${API.sourceBadge(q.source_type)}
              ${q.source_year ? `<span class="badge badge-mint">${q.source_year}</span>` : ""}
              ${q.review_status !== "approved" ? `<span class="badge badge-gold">${q.review_status}</span>` : ""}
            </div>
            ${isAdmin ? `
            <div class="flex gap-sm">
              ${q.review_status === "pending_review" ? `<button class="btn btn-mint btn-sm" onclick="PagesMgmt.approvePendingQuestion(${q.id})">✓ Duyệt</button>` : ""}
              <button class="btn btn-soft btn-sm" onclick="PagesMgmt.openEditQuestionModal(${q.id}, 'question-bank')">Sửa</button>
              <button class="btn btn-danger btn-sm" onclick="PagesMgmt.deleteQuestion(${q.id})" aria-label="Xóa">🗑</button>
            </div>` : ""}
          </div>
          <div style="font-weight:600;margin:8px 0">${API.fmtRich(q.stem)}</div>
          ${q.image_url ? `<img src="${API.esc(q.image_url)}" alt="Hình #${q.id}" class="q-img" loading="lazy" style="max-height:160px;margin:8px 0" onclick="App.openLightbox('${API.esc(q.image_url)}', 'Câu #${q.id}')" />` : ""}
          <div class="flex-wrap" style="gap:6px;font-size:13px">
            ${(q.options || []).map((o) => `<span style="padding:3px 9px;border-radius:8px;background:${o.key === q.correct_option_key ? "var(--sage-soft)" : "var(--surface-tint)"}"><strong>${o.key}.</strong> ${API.esc(o.text)}</span>`).join("")}
          </div>
          ${q.explanation ? `<div class="text-small mt-1">💡 ${API.esc(q.explanation)}</div>` : ""}
          <div class="text-small mt-1">📚 ${API.esc(q.source_reference || "")}</div>
        </div>`).join("") || `<div class="empty-state">${Mascots.goat("thinking", 72)}<p class="text-muted">Không tìm thấy câu hỏi</p><button class="btn btn-soft btn-sm mt-1" onclick="PagesMgmt.qbReset()">↺ Đặt lại</button></div>`}
      ${pagerHtml}`;
  }

  async function checkDuplicates() {
    const res = await API.get("/api/questions/duplicates");
    const groups = res.data.duplicate_groups || [];
    App.openModal(`
      <div>
        <div class="flex-between mb-2"><h3 style="margin:0">Câu lặp giữa các năm (${groups.length})</h3><button class="btn btn-sm btn-ghost" onclick="App.closeModal()">✕</button></div>
        ${groups.length ? groups.map((g) => `
          <div class="card card-soft mb-2" style="padding:12px">
            <span class="badge badge-red">Lặp ${g.count}×</span>
            <div style="font-weight:600;margin:6px 0">${API.esc(g.questions[0]?.stem || "")}</div>
            <div class="text-small">${g.questions.map((q) => `#${q.id} (${q.source_year || ""})`).join(" · ")}</div>
          </div>`).join("") : "<p class='text-small'>Không có câu trùng lặp.</p>"}
      </div>`);
  }

  async function openCreateQuestionModal() {
    const cRes = await API.get("/api/curriculum");
    const chaps = cRes.data.subjects?.[0]?.chapters || [];
    App.openModal(`
      <div>
        <div class="flex-between mb-2"><h3 style="margin:0">Thêm câu hỏi</h3><button class="btn btn-sm btn-ghost" onclick="App.closeModal()">✕</button></div>
        <div class="field"><label>Câu hỏi</label><textarea id="nq-stem" class="textarea"></textarea></div>
        <div class="grid grid-2">
          <div class="field"><label>A</label><input id="nq-a" class="input" /></div>
          <div class="field"><label>B</label><input id="nq-b" class="input" /></div>
          <div class="field"><label>C</label><input id="nq-c" class="input" /></div>
          <div class="field"><label>D</label><input id="nq-d" class="input" /></div>
        </div>
        <div class="grid grid-3">
          <div class="field"><label>Đáp án</label><select id="nq-key" class="select"><option>A</option><option>B</option><option>C</option><option>D</option></select></div>
          <div class="field"><label>Bài</label><select id="nq-chap" class="select">${chaps.map((c) => `<option value="${c.id}">${API.esc(c.name)}</option>`).join("")}</select></div>
          <div class="field"><label>Độ khó</label><select id="nq-diff" class="select"><option value="nhan_biet">Nhận biết</option><option value="thong_hieu">Thông hiểu</option><option value="van_dung" selected>Vận dụng</option><option value="van_dung_cao">Vận dụng cao</option></select></div>
        </div>
        <div class="field"><label>Giải thích</label><textarea id="nq-exp" class="textarea"></textarea></div>
        <div class="field"><label>Nguồn</label><input id="nq-ref" class="input" placeholder="Slide Bài 3 tr. 14" /></div>
        <button class="btn btn-primary" onclick="PagesMgmt.submitNewQuestion()">Lưu câu hỏi</button>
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
    API.toast("Đã lưu câu hỏi! ✓", "ok");
    renderQuestionBank();
  }

  async function openEditQuestionModal(qid, returnPage) {
    const res = await API.get(`/api/questions?review_status=&limit=600`);
    const q = (res.data.questions || []).find((x) => x.id === qid);
    if (!q) { API.toast("Không tải được câu hỏi", "err"); return; }
    const optMap = {};
    (q.options || []).forEach((o) => { optMap[o.key] = o.text; });
    App.openModal(`
      <div>
        <div class="flex-between mb-2"><h3 style="margin:0">Sửa câu #${qid}</h3><button class="btn btn-sm btn-ghost" onclick="App.closeModal()">✕</button></div>
        <div class="field"><label>Câu hỏi</label><textarea id="eq-stem" class="textarea">${API.esc(q.stem)}</textarea></div>
        <div class="grid grid-2">
          ${["A", "B", "C", "D"].map((k) => `<div class="field"><label>${k}</label><input id="eq-${k}" class="input" value="${API.esc(optMap[k] || "")}" /></div>`).join("")}
        </div>
        <div class="grid grid-2">
          <div class="field"><label>Đáp án</label><select id="eq-key" class="select">${["A", "B", "C", "D", "E"].map((k) => `<option ${q.correct_option_key === k ? "selected" : ""}>${k}</option>`).join("")}</select></div>
          <div class="field"><label>Trạng thái</label><select id="eq-rev" class="select"><option value="approved" ${q.review_status === "approved" ? "selected" : ""}>Chính thức</option><option value="pending_review" ${q.review_status === "pending_review" ? "selected" : ""}>Chờ duyệt</option><option value="rejected" ${q.review_status === "rejected" ? "selected" : ""}>Từ chối</option></select></div>
        </div>
        <div class="field"><label>Giải thích</label><textarea id="eq-exp" class="textarea">${API.esc(q.explanation || "")}</textarea></div>
        <div class="field"><label>Nguồn</label><input id="eq-ref" class="input" value="${API.esc(q.source_reference || "")}" /></div>
        <button class="btn btn-primary" onclick="PagesMgmt.saveEditedQuestion(${qid}, '${returnPage}')">Lưu thay đổi</button>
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
    API.toast("Đã cập nhật! ✓", "ok");
    App.go(returnPage);
  }

  async function deleteQuestion(qid) {
    if (!confirm(`Xóa câu #${qid}?`)) return;
    await API.del(`/api/questions/${qid}`);
    API.toast("Đã xóa.", "ok");
    loadQuestionBankList();
  }

  /* ==================== 3. WRONG NOTEBOOK ==================== */
  let wnChapFilter = "";

  async function renderWrongNotebook() {
    const root = document.getElementById("page-root");
    const [res, curRes] = await Promise.all([API.get("/api/wrong-notebook"), API.get("/api/curriculum")]);
    if (!res.ok) { root.innerHTML = API.renderError(res.data.error || "Không tải được Sổ câu sai."); return; }
    const { items = [], weak_antibiotic_cards = [], weak_antibiotic_groups = [] } = res.data;
    const chaps = curRes.data.subjects?.[0]?.chapters || [];
    const filtered = wnChapFilter ? items.filter((it) => String(it.chapter_id || "") === wnChapFilter) : items;

    root.innerHTML = `
      <div class="page-head">
        <div class="page-head-left">
          <h1 class="page-title">Sổ câu sai</h1>
          <span class="badge badge-red">${filtered.length} câu</span>
          <span class="badge badge-gold">${weak_antibiotic_cards.length + weak_antibiotic_groups.length} kháng sinh</span>
        </div>
        <div class="flex-wrap">
          ${filtered.length ? `<button class="btn btn-primary btn-sm" onclick="PagesMgmt.practiceWrongOnly()">🔥 Làm lại ${filtered.length} câu</button>` : ""}
          <button class="btn btn-mint btn-sm" onclick="PagesAntibiotics.setFcFilter('all','',true); App.go('antibiotics'); PagesAntibiotics.switchTab('flashcards')">💊 Thẻ KS chưa nhớ</button>
        </div>
      </div>

      <div class="grid grid-2">
        <div>
          <div class="flex-between mb-2">
            <h3 class="section-title">Trắc nghiệm (${filtered.length})</h3>
            <select class="select" style="width:auto;min-width:160px;padding:6px 10px;font-size:12.5px" onchange="PagesMgmt.setWnChapter(this.value)">
              <option value="">Tất cả bài</option>
              ${chaps.map((c) => `<option value="${c.id}" ${wnChapFilter === String(c.id) ? "selected" : ""}>${API.esc(c.name.split("—")[0].trim())}</option>`).join("")}
            </select>
          </div>
          ${filtered.length ? filtered.map((it) => {
            const q = it.question;
            if (!q) return "";
            return `
              <div class="card card-rose mb-2" style="padding:16px">
                <div class="flex-between mb-1">
                  <div class="flex-wrap" style="gap:5px">
                    <span class="badge badge-red">Sai ${it.wrong_count}×</span>
                    <span class="badge badge-gray">${API.esc((it.chapter_name || "").split(":")[0])}</span>
                  </div>
                  <button class="btn btn-mint btn-sm" onclick="PagesMgmt.markWrongMastered(${q.id})">✓ Đã vững</button>
                </div>
                <div style="font-weight:600;margin:6px 0">${API.fmtRich(q.stem)}</div>
                <div class="text-small" style="color:#165B2D"><strong>${q.correct_option_key}.</strong> ${API.esc((q.options || []).find((o) => o.key === q.correct_option_key)?.text || "")}</div>
                ${q.explanation ? `<div class="text-small mt-1">${API.esc(q.explanation)}</div>` : ""}
                <div class="flex gap-sm mt-2">
                  <input id="wn-note-${q.id}" class="input" style="padding:6px 10px;font-size:12.5px" value="${API.esc(it.note || "")}" placeholder="Ghi chú mẹo nhớ..." />
                  <button class="btn btn-soft btn-sm" onclick="PagesMgmt.saveWrongNote(${q.id})">Lưu</button>
                </div>
              </div>`;
          }).join("") : `<div class="empty-state">${Mascots.goat("happy", 72)}<p class="text-small">Không có câu sai</p></div>`}
        </div>

        <div>
          <h3 class="section-title mb-2">Kháng sinh cần ôn (${weak_antibiotic_cards.length + weak_antibiotic_groups.length})</h3>
          ${weak_antibiotic_groups.map((g) => `
            <div class="card card-gold mb-2" style="padding:14px">
              <div class="flex-between">
                <div><strong>${API.esc(g.group_name)}</strong><div class="text-small">Nhầm ${g.wrong_count}×</div></div>
                <button class="btn btn-soft btn-sm" onclick="App.go('antibiotics')">Ôn</button>
              </div>
            </div>`).join("")}
          ${weak_antibiotic_cards.map((c) => `
            <div class="card mb-2" style="padding:14px">
              <span class="badge badge-gold mb-1">${API.esc(c.card_type_label)} · ${c.wrong_count}×</span>
              <div style="font-weight:600;font-size:13.5px">${API.fmtRich(c.front)}</div>
              <div class="text-small mt-1" style="background:var(--surface-tint);padding:8px;border-radius:10px">${API.fmtRich(c.back)}</div>
            </div>`).join("")}
          ${!(weak_antibiotic_cards.length + weak_antibiotic_groups.length)
            ? `<div class="empty-state">${Mascots.goat("antibiotic", 72)}<p class="text-small">Chưa có thẻ kháng sinh cần ôn</p></div>` : ""}
        </div>
      </div>`;
  }

  function setWnChapter(val) { wnChapFilter = val; renderWrongNotebook(); }

  async function saveWrongNote(qid) {
    const note = document.getElementById(`wn-note-${qid}`)?.value || "";
    const res = await API.post(`/api/wrong-notebook/${qid}/note`, { note });
    if (res.ok) API.toast("Đã lưu ghi chú!", "ok");
    else API.toast(res.data.error || "Lỗi lưu", "err");
  }

  async function markWrongMastered(qid) {
    await API.post(`/api/wrong-notebook/${qid}/master`, { is_mastered: true });
    API.toast("Đã đánh dấu nắm vững! ✓", "ok");
    renderWrongNotebook();
  }

  function practiceWrongOnly() {
    QuizEngine.openModeSelector({
      title: "Ôn Sổ câu sai",
      badge: "SỔ CÂU SAI",
      countLabel: "Tối đa 50 câu",
      timeLabel: "Tùy số câu",
      backRoute: "wrong-notebook",
      endpoint: "/api/wrong-notebook/practice",
      payload: { chapter_id: wnChapFilter ? Number(wnChapFilter) : null },
    });
  }

  /* ==================== 4. ADMIN ==================== */
  async function renderAdmin() {
    const root = document.getElementById("page-root");
    const [adRes, curRes] = await Promise.all([API.get("/api/admin/overview"), API.get("/api/curriculum")]);
    if (adRes.status === 403 || !App.isAdmin()) {
      root.innerHTML = `
        <div class="card" style="max-width:440px;margin:28px auto;text-align:center;padding:28px">
          ${Mascots.goat("microscope", 84)}
          <h2 style="margin:10px 0 16px">🔒 Đăng nhập Quản trị</h2>
          <div style="text-align:left">
            <div class="field"><label for="adm-gate-u">Tài khoản</label><input id="adm-gate-u" class="input" value="admin" autocomplete="username" /></div>
            <div class="field"><label for="adm-gate-p">Mật khẩu</label><input id="adm-gate-p" type="password" class="input" placeholder="••••••" onkeydown="if(event.key==='Enter') PagesMgmt.adminGateLogin()" /></div>
            <button class="btn btn-primary" style="width:100%" onclick="PagesMgmt.adminGateLogin()">Đăng nhập</button>
          </div>
        </div>`;
      return;
    }
    if (!adRes.ok) { root.innerHTML = API.renderError(adRes.data.error || "Lỗi tải trang Quản trị."); return; }

    const { users = [], backups = [], counts = {}, difficulty_counts: dc = {} } = adRes.data;
    const subjects = curRes.data.subjects || [];
    const totalApproved = Math.max(1, counts.questions_approved || 1);

    root.innerHTML = `
      <div class="page-head">
        <h1 class="page-title">Quản trị</h1>
        <div class="flex-wrap">
          <button class="btn btn-soft btn-sm" onclick="PagesMgmt.syncAntibiotics()">🔄 Đồng bộ KS</button>
          <button class="btn btn-mint btn-sm" onclick="PagesMgmt.createBackup()">💾 Sao lưu JSON</button>
        </div>
      </div>

      <div class="grid grid-4 mb-2">
        <div class="stat-card"><div class="stat-icon red">📚</div><div><div class="stat-val">${counts.questions_approved || 0}</div><div class="stat-label">Câu chính thức</div></div></div>
        <div class="stat-card"><div class="stat-icon mint">📂</div><div><div class="stat-val">${counts.documents || 0}</div><div class="stat-label">Tài liệu</div></div></div>
        <div class="stat-card"><div class="stat-icon gold">💊</div><div><div class="stat-val">${counts.antibiotic_drugs || 0}</div><div class="stat-label">Kháng sinh</div></div></div>
        <div class="stat-card"><div class="stat-icon lav">👥</div><div><div class="stat-val">${users.length}</div><div class="stat-label">Tài khoản</div></div></div>
      </div>

      <div class="grid grid-2 mb-2">
        <div class="card card-lav">
          <h3 class="section-title mb-2">Phân bố độ khó</h3>
          ${[
            ["van_dung_cao", "💀 Vận dụng cao", "red"],
            ["van_dung", "🔥 Vận dụng", "gold"],
            ["thong_hieu", "📘 Thông hiểu", ""],
            ["nhan_biet", "🌱 Nhận biết", ""],
          ].map(([k, lbl, barCls]) => {
            const v = dc[k] || 0;
            const pct = Math.round(100 * v / totalApproved);
            return `
              <div style="margin-bottom:10px">
                <div class="flex-between" style="font-size:12.8px;margin-bottom:4px">
                  <span>${lbl}</span>
                  <span><strong>${v}</strong> (${pct}%)</span>
                </div>
                <div class="progress-track"><div class="progress-fill ${barCls}" style="width:${pct}%"></div></div>
              </div>`;
          }).join("")}
        </div>

        <div class="card">
          <div class="flex-between mb-2">
            <h3 class="section-title">Sao lưu dữ liệu</h3>
            <button class="btn btn-mint btn-sm" onclick="PagesMgmt.createBackup()">+ Xuất JSON</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${backups.length ? backups.map((b) => `
              <div class="flex-between" style="padding:7px 10px;background:var(--surface-tint);border-radius:10px;font-size:12.5px">
                <span>📦 ${API.esc(b)}</span>
                <button class="btn btn-sm btn-soft" onclick="PagesMgmt.downloadBackup('${API.esc(b)}')">⬇</button>
              </div>`).join("") : "<p class='text-small'>Chưa có bản sao lưu.</p>"}
          </div>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <h3 class="section-title mb-2">Môn học & Bài</h3>
          <div class="flex gap-sm mb-2">
            <input id="adm-new-sub" class="input" placeholder="Thêm môn học..." />
            <button class="btn btn-mint btn-sm" onclick="PagesMgmt.addSubject()">+ Môn</button>
          </div>
          ${subjects.map((s) => `
            <div style="background:var(--surface-tint);padding:10px 12px;border-radius:12px;margin-bottom:8px">
              <div class="flex-between">
                <strong>${API.esc(s.name)}</strong>
                <span class="text-small">${(s.chapters || []).length} bài</span>
              </div>
              <div class="mt-1" style="padding-left:8px">
                ${(s.chapters || []).map((c) => `<div class="text-small">• ${API.esc(c.name.split("—")[0].trim())} (${c.question_count})</div>`).join("")}
              </div>
              <div class="flex gap-sm mt-1">
                <input id="adm-ch-${s.id}" class="input" style="padding:6px 10px;font-size:12.5px" placeholder="Thêm bài mới..." />
                <button class="btn btn-soft btn-sm" onclick="PagesMgmt.addChapter(${s.id})">+ Bài</button>
              </div>
            </div>`).join("")}
        </div>

        <div class="card">
          <h3 class="section-title mb-2">Tài khoản (${users.length})</h3>
          <div class="table-wrap">
            <table class="yx-table">
              <thead><tr><th>Tài khoản</th><th>Quyền</th><th></th></tr></thead>
              <tbody>
                ${users.map((u) => `
                  <tr>
                    <td><strong>@${API.esc(u.username)}</strong><div class="text-small">${API.esc(u.display_name)}</div></td>
                    <td><span class="badge ${u.role === "admin" ? "badge-red" : "badge-mint"}">${u.role}</span></td>
                    <td>
                      ${u.id !== App.getCurrentUser()?.id ? `
                        <button class="btn btn-soft btn-sm" onclick="PagesMgmt.toggleUserRole(${u.id}, '${u.role === "admin" ? "student" : "admin"}')">
                          ${u.role === "admin" ? "Student" : "Admin"}
                        </button>` : `<span class="text-small">Hiện tại</span>`}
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
    if (!res.ok) { API.toast(res.data.error || "Sai mật khẩu", "err"); return; }
    API.setToken(res.data.token);
    await App.refreshHeaderStats();
    API.toast("Đăng nhập thành công!", "ok");
    renderAdmin();
  }

  async function downloadBackup(filename) {
    try {
      const resp = await fetch(`/api/admin/backup/${encodeURIComponent(filename)}`, {
        headers: { Authorization: "Bearer " + API.getToken() },
      });
      if (!resp.ok) { API.toast("Không thể tải sao lưu.", "err"); return; }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (_) {
      API.toast("Lỗi kết nối.", "err");
    }
  }

  async function toggleUserRole(targetUid, newRole) {
    const res = await API.post(`/api/admin/users/${targetUid}/role`, { role: newRole });
    if (res.ok) { API.toast("Đã cập nhật quyền!", "ok"); renderAdmin(); }
    else API.toast(res.data.error || "Lỗi", "err");
  }

  async function createBackup() {
    const res = await API.post("/api/admin/backup", {});
    if (res.ok) { API.toast(`Đã tạo ${res.data.filename}!`, "ok"); renderAdmin(); }
  }

  async function syncAntibiotics() {
    const res = await API.post("/api/antibiotics/sync", {});
    if (res.ok) API.toast(res.data.message, "ok");
  }

  async function addSubject() {
    const name = document.getElementById("adm-new-sub").value.trim();
    if (!name) return;
    const res = await API.post("/api/curriculum/subject", { name });
    if (res.ok) { API.toast("Đã thêm môn!", "ok"); renderAdmin(); }
  }

  async function addChapter(sid) {
    const name = document.getElementById(`adm-ch-${sid}`).value.trim();
    if (!name) return;
    const res = await API.post("/api/curriculum/chapter", { subject_id: sid, name });
    if (res.ok) { API.toast("Đã thêm bài!", "ok"); renderAdmin(); }
  }

  return {
    renderDocuments, uploadDocument, previewDocument, extractQuestionsFromDoc, deleteDocument, approvePendingQuestion,
    renderQuestionBank, qbFilter, qbReset, qbGoPage, checkDuplicates, openCreateQuestionModal, submitNewQuestion, openEditQuestionModal, saveEditedQuestion, deleteQuestion,
    renderWrongNotebook, setWnChapter, saveWrongNote, markWrongMastered, practiceWrongOnly,
    renderAdmin, adminGateLogin, downloadBackup, toggleUserRole, createBackup, syncAntibiotics, addSubject, addChapter,
  };
})();
