/**
 * YÊ XINH SPA Router, Navigation, Role-Aware Auth Modal, Lightbox & Focus Mode Controller
 */
window.App = (() => {
  let currentUser = null;
  let currentRoute = "dashboard";

  const NAV_ITEMS = [
    { group: "Học tập & Ôn thi" },
    { id: "dashboard", icon: "🏠", label: "Trang chủ & Thống kê" },
    { id: "daily-quiz", icon: "🔥", label: "Daily Quiz 50 câu", badge: "50", badgeCls: "" },
    { id: "past-exams", icon: "📜", label: "Đề thi các năm trước", badge: "Y20-25", badgeCls: "gold" },
    { id: "practice", icon: "🧬", label: "Ôn tập theo Bài" },
    { id: "mock-exam", icon: "🧪", label: "Thi thử & Tạo đề" },
    { id: "wrong-notebook", icon: "📓", label: "Sổ Câu Hỏi Sai" },
    { group: "Chuyên khu Dược lý" },
    { id: "antibiotics", icon: "💊", label: "Học Thuốc Kháng Sinh", badge: "2026", badgeCls: "mint" },
    { group: "AI & Quản lý dữ liệu" },
    { id: "ai-generator", icon: "🤖", label: "Phòng Lab AI Tạo câu" },
    { id: "documents", icon: "📂", label: "Quản lý Tài liệu" },
    { id: "question-bank", icon: "🗃", label: "Ngân hàng Câu hỏi" },
    { id: "admin", icon: "⚙️", label: "Quản trị & Cấu hình" },
  ];

  const TITLES = {
    dashboard: "Trang chủ & Thống kê",
    "daily-quiz": "Daily Quiz 50 câu mỗi ngày",
    "past-exams": "Tái tạo Đề thi các năm trước",
    practice: "Ôn tập theo Chương & Bài",
    "mock-exam": "Thi thử & AI Exam Builder",
    "wrong-notebook": "Sổ Câu Hỏi Sai & Thuốc chưa nhớ",
    antibiotics: "Góc Học Thuộc Thuốc Kháng Sinh",
    "ai-generator": "Phòng Lab AI Tạo câu hỏi mới",
    documents: "Quản lý Tài liệu học tập",
    "question-bank": "Ngân hàng Câu hỏi",
    admin: "Quản trị Hệ thống & Sao lưu",
  };

  function getCurrentUser() { return currentUser; }
  function isAdmin() { return Boolean(currentUser && currentUser.role === "admin"); }

  function renderSidebar() {
    document.getElementById("brand-goat").innerHTML = Mascots.goat("welcome", 46);
    const nav = document.getElementById("sidebar-nav");
    nav.innerHTML = NAV_ITEMS.map((item) => {
      if (item.group) return `<div class="nav-group-label">${item.group}</div>`;
      return `
        <button type="button" class="nav-item ${currentRoute === item.id ? "active" : ""}" data-route="${item.id}" onclick="App.go('${item.id}')">
          <span class="nav-ico">${item.icon}</span>
          <span>${item.label}</span>
          ${item.badge ? `<span class="nav-badge ${item.badgeCls || ""}">${item.badge}</span>` : ""}
        </button>`;
    }).join("");
  }

  function renderUserCard() {
    const el = document.getElementById("sidebar-user-card");
    if (!el || !currentUser) return;
    const isAuth = Boolean(currentUser.is_authenticated);
    el.innerHTML = `
      ${Mascots.goat(currentUser.role === "admin" ? "microscope" : "welcome", 40)}
      <div style="flex:1;min-width:0">
        <div class="user-mini-name">${API.esc(currentUser.display_name)}</div>
        <div class="user-mini-role">${currentUser.role === "admin" ? "⚙️ Quản trị viên" : isAuth ? "🎓 Tài khoản riêng" : "👋 Khách trải nghiệm"} • @${API.esc(currentUser.username)}</div>
      </div>`;
    el.onclick = openAuthModal;
    el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openAuthModal(); } };

    const sn = document.getElementById("streak-num");
    if (sn) sn.textContent = currentUser.streak_days || 1;
    const ab = document.getElementById("auth-btn");
    if (ab) ab.textContent = isAuth ? `👤 ${currentUser.username}` : "🔑 Đăng nhập";
  }

  async function refreshHeaderStats() {
    const res = await API.get("/api/me");
    if (res.ok && res.data.user) {
      currentUser = res.data.user;
      renderUserCard();
    }
  }

  function toggleSidebar(force) {
    const sb = document.getElementById("sidebar");
    const bd = document.getElementById("sidebar-backdrop");
    const open = force !== undefined ? force : !sb.classList.contains("open");
    sb.classList.toggle("open", open);
    bd.classList.toggle("open", open);
  }

  function toggleFocusMode() {
    document.body.classList.toggle("focus-mode");
    const on = document.body.classList.contains("focus-mode");
    const btn = document.getElementById("focus-toggle-btn");
    if (btn) btn.textContent = on ? "🌸 Hiện Tết" : "🎯 Tập trung";
  }

  function openModal(html) {
    document.getElementById("modal-card").innerHTML = html;
    document.getElementById("modal-root").classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("modal-root").classList.add("hidden");
  }

  function openLightbox(src, caption = "") {
    const lb = document.getElementById("lightbox-root");
    const img = document.getElementById("lightbox-img");
    const cap = document.getElementById("lightbox-caption");
    if (!lb || !img) return;
    img.src = src;
    img.alt = caption || "Hình minh họa phóng to";
    if (cap) cap.textContent = caption;
    lb.classList.remove("hidden");
  }

  function closeLightbox() {
    document.getElementById("lightbox-root")?.classList.add("hidden");
  }

  function openAuthModal() {
    const isAuth = Boolean(currentUser && currentUser.is_authenticated);
    openModal(`
      <div>
        <div class="flex-between mb-2">
          <div class="flex gap-sm">
            ${Mascots.goat(isAdmin() ? "microscope" : "welcome", 58)}
            <div>
              <h3 style="margin:0">Tài khoản YÊ XINH</h3>
              <div class="text-small">
                Hiện tại: <strong>${API.esc(currentUser?.display_name || "")}</strong>
                (<span class="badge ${isAdmin() ? "badge-red" : "badge-mint"}">${isAdmin() ? "Admin" : isAuth ? "Sinh viên" : "Demo"}</span>)
              </div>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-ghost" onclick="App.closeModal()" aria-label="Đóng">✕</button>
        </div>

        ${isAuth ? `
          <div class="card card-mint mb-2" style="padding:12px 14px">
            <div class="flex-between">
              <div class="text-small">
                <strong>✓ Đã đăng nhập tài khoản riêng (@${API.esc(currentUser.username)})</strong><br/>
                Mọi lịch sử thi, sổ câu sai và tiến độ thuốc kháng sinh đều được đồng bộ riêng tư trên máy chủ!
              </div>
              <button type="button" class="btn btn-danger btn-sm" onclick="App.doLogout()">🚪 Đăng xuất</button>
            </div>
          </div>` : `
          <div class="card card-gold mb-2" style="padding:12px 14px">
            <div class="text-small">
              💡 <strong>Mẹo đồng bộ nhiều thiết bị:</strong> Hãy <strong>Đăng ký tài khoản riêng</strong> hoặc <strong>Đăng nhập</strong> để lưu lịch sử làm bài, sổ câu sai và tiến độ học thuộc kháng sinh riêng biệt khi dùng trên Safari iPhone, iPad và máy tính!
            </div>
          </div>`}

        <div class="grid grid-2">
          <div class="card" style="padding:14px">
            <h4 style="margin:0 0 8px">🔑 Đăng nhập tài khoản</h4>
            <div class="field"><label for="lg-u">Tên đăng nhập</label><input id="lg-u" class="input" autocomplete="username" placeholder="VD: y1student hoặc admin" /></div>
            <div class="field"><label for="lg-p">Mật khẩu</label><input id="lg-p" type="password" class="input" autocomplete="current-password" placeholder="Nhập mật khẩu..." onkeydown="if(event.key==='Enter') App.doLogin()" /></div>
            <button type="button" class="btn btn-primary btn-sm" style="width:100%" onclick="App.doLogin()">Đăng nhập</button>
          </div>
          <div class="card" style="padding:14px">
            <h4 style="margin:0 0 8px">✨ Tạo tài khoản mới</h4>
            <div class="field"><label for="rg-u">Username (3–32 ký tự)</label><input id="rg-u" class="input" autocomplete="username" placeholder="VD: minhdan_y1" /></div>
            <div class="field"><label for="rg-n">Tên hiển thị</label><input id="rg-n" class="input" placeholder="VD: Minh Đan Y1" /></div>
            <div class="field"><label for="rg-p">Mật khẩu (≥ 6 ký tự)</label><input id="rg-p" type="password" class="input" autocomplete="new-password" placeholder="Ít nhất 6 ký tự..." onkeydown="if(event.key==='Enter') App.doRegister()" /></div>
            <button type="button" class="btn btn-mint btn-sm" style="width:100%" onclick="App.doRegister()">Đăng ký & Đăng nhập</button>
          </div>
        </div>

        ${isAuth ? `
          <details class="mt-2 card card-soft" style="padding:12px 14px">
            <summary style="cursor:pointer;font-weight:700;font-size:13px">🔒 Đổi mật khẩu tài khoản hiện tại</summary>
            <div class="grid grid-2 mt-2">
              <div class="field"><label for="cp-old">Mật khẩu hiện tại</label><input id="cp-old" type="password" class="input" /></div>
              <div class="field"><label for="cp-new">Mật khẩu mới (≥ 6 ký tự)</label><input id="cp-new" type="password" class="input" /></div>
            </div>
            <button type="button" class="btn btn-soft btn-sm" onclick="App.doChangePassword()">Lưu mật khẩu mới</button>
          </details>` : ""}
      </div>`);
  }

  async function doLogin() {
    const username = document.getElementById("lg-u")?.value.trim() || "";
    const password = document.getElementById("lg-p")?.value || "";
    if (!username || !password) { API.toast("Vui lòng nhập đủ tên đăng nhập và mật khẩu.", "err"); return; }
    const res = await API.post("/api/auth/login", { username, password });
    if (!res.ok) { API.toast(res.data.error || "Đăng nhập thất bại", "err"); return; }
    API.setToken(res.data.token);
    currentUser = res.data.user;
    renderUserCard();
    closeModal();
    API.toast(`Chào mừng trở lại, ${currentUser.display_name}! 🎉`, "ok");
    go(currentRoute);
  }

  async function doRegister() {
    const username = document.getElementById("rg-u")?.value.trim() || "";
    const display_name = document.getElementById("rg-n")?.value.trim() || "";
    const password = document.getElementById("rg-p")?.value || "";
    const res = await API.post("/api/auth/register", { username, display_name, password });
    if (!res.ok) { API.toast(res.data.error || "Đăng ký thất bại", "err"); return; }
    API.setToken(res.data.token);
    currentUser = res.data.user;
    renderUserCard();
    closeModal();
    API.toast("Tạo tài khoản thành công! Chào mừng đến với YÊ XINH 🐐🌸", "ok");
    go("dashboard");
  }

  async function doLogout() {
    await API.post("/api/auth/logout", {});
    API.setToken("");
    await refreshHeaderStats();
    closeModal();
    API.toast("Đã đăng xuất an toàn!", "ok");
    go("dashboard");
  }

  async function doChangePassword() {
    const old_password = document.getElementById("cp-old")?.value || "";
    const new_password = document.getElementById("cp-new")?.value || "";
    const res = await API.post("/api/auth/change-password", { old_password, new_password });
    if (!res.ok) { API.toast(res.data.error, "err"); return; }
    API.toast(res.data.message, "ok");
    closeModal();
  }

  function reloadCurrent() {
    go(currentRoute, false);
  }

  async function go(route, pushHash = true) {
    QuizEngine.cleanup();
    if (window.PagesAntibiotics?.cleanup) PagesAntibiotics.cleanup();
    toggleSidebar(false);

    if (route.startsWith("quiz/")) {
      const sid = Number(route.split("/")[1]);
      if (sid) { QuizEngine.openSession(sid); return; }
    }

    currentRoute = TITLES[route] ? route : "dashboard";
    if (pushHash) window.location.hash = `#${currentRoute}`;
    document.getElementById("topbar-breadcrumb").textContent = TITLES[currentRoute] || "YÊ XINH";
    document.querySelectorAll(".nav-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.route === currentRoute);
    });

    const root = document.getElementById("page-root");
    root.innerHTML = API.renderSkeleton();

    if (currentRoute === "dashboard") await PagesCore.renderDashboard();
    else if (currentRoute === "past-exams") await PagesCore.renderPastExams();
    else if (currentRoute === "practice") await PagesCore.renderPractice();
    else if (currentRoute === "daily-quiz") await PagesCore.renderDailyQuiz();
    else if (currentRoute === "mock-exam") await PagesCore.renderMockExam();
    else if (currentRoute === "antibiotics") await PagesAntibiotics.render();
    else if (currentRoute === "documents") await PagesMgmt.renderDocuments();
    else if (currentRoute === "ai-generator") await PagesMgmt.renderAIGenerator();
    else if (currentRoute === "question-bank") await PagesMgmt.renderQuestionBank();
    else if (currentRoute === "wrong-notebook") await PagesMgmt.renderWrongNotebook();
    else if (currentRoute === "admin") await PagesMgmt.renderAdmin();
  }

  async function boot() {
    renderSidebar();
    await refreshHeaderStats();
    const initial = (window.location.hash || "#dashboard").replace(/^#/, "");
    await go(initial || "dashboard", false);

    window.addEventListener("hashchange", () => {
      const h = (window.location.hash || "#dashboard").replace(/^#/, "");
      if (h && h !== currentRoute && !h.startsWith("quiz/")) {
        go(h, false);
      } else if (h.startsWith("quiz/")) {
        QuizEngine.openSession(Number(h.split("/")[1]));
      }
    });

    // Global Escape closes Lightbox or Modal
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!document.getElementById("lightbox-root")?.classList.contains("hidden")) closeLightbox();
        else if (!document.getElementById("modal-root")?.classList.contains("hidden")) closeModal();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", boot);

  return {
    go, reloadCurrent, getCurrentUser, isAdmin,
    toggleSidebar, toggleFocusMode,
    openModal, closeModal, openLightbox, closeLightbox,
    openAuthModal, doLogin, doRegister, doLogout, doChangePassword, refreshHeaderStats,
  };
})();
