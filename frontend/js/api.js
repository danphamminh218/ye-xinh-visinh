/**
 * YÊ XINH API Client, Auth Store, Offline-Resilient Helpers & UI State Renderers
 */
window.API = (() => {
  const TOKEN_KEY = "yexinh_auth_token";

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (_) { return ""; }
  }
  function setToken(tok) {
    try {
      if (tok) localStorage.setItem(TOKEN_KEY, tok);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
  }

  async function request(method, url, body = null) {
    const headers = {};
    const tok = getToken();
    if (tok) headers["Authorization"] = "Bearer " + tok;
    const opts = { method, headers };
    if (body !== null) {
      headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    try {
      const resp = await fetch(url, opts);
      let data = {};
      try {
        data = await resp.json();
      } catch (_) {
        data = { ok: false, error: `Máy chủ phản hồi mã ${resp.status}` };
      }
      if (!resp.ok && !data.error) data.error = `Yêu cầu chưa thành công (${resp.status})`;
      return { status: resp.status, ok: resp.ok && data.ok !== false, data, networkError: false };
    } catch (_) {
      return {
        status: 0,
        ok: false,
        networkError: true,
        data: { ok: false, error: "Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại." },
      };
    }
  }

  function toast(msg, type = "info") {
    const stack = document.getElementById("toast-stack");
    if (!stack) return;
    const el = document.createElement("div");
    el.className = `toast ${type === "ok" ? "ok" : type === "err" ? "err" : ""}`;
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtRich(str) {
    return esc(str)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/\n/g, "<br/>");
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function renderSkeleton() {
    return `
      <div class="skeleton" style="height:140px;margin-bottom:18px"></div>
      <div class="grid grid-4 mb-2">
        <div class="skeleton" style="height:82px"></div>
        <div class="skeleton" style="height:82px"></div>
        <div class="skeleton" style="height:82px"></div>
        <div class="skeleton" style="height:82px"></div>
      </div>
      <div class="grid grid-2">
        <div class="skeleton" style="height:220px"></div>
        <div class="skeleton" style="height:220px"></div>
      </div>`;
  }

  function renderError(msg, retryCode = "App.reloadCurrent()") {
    return `
      <div class="error-state">
        ${window.Mascots ? Mascots.goat("encourage", 96) : ""}
        <h3 style="margin:10px 0 6px;color:var(--tet-red-dark)">Ôi, có chút trục trặc nhỏ!</h3>
        <p class="text-muted" style="max-width:500px;margin:0 auto 14px">${esc(msg || "Không thể tải dữ liệu lúc này.")}</p>
        <div class="flex-wrap" style="justify-content:center">
          <button class="btn btn-primary btn-sm" onclick="${retryCode}">🔄 Thử lại</button>
          <button class="btn btn-soft btn-sm" onclick="App.go('dashboard')">🏠 Về Trang chủ</button>
        </div>
      </div>`;
  }

  const SOURCE_LABELS = {
    original: ["Đề thi gốc", "badge-red"],
    textbook: ["Giáo trình YDS", "badge-mint"],
    ai_similar: ["Tương tự đề cũ", "badge-lav"],
    ai_variation: ["Biến thể nâng cao", "badge-lav"],
    ai_expansion: ["Mở rộng YDS", "badge-sky"],
    ai_application: ["Vận dụng lâm sàng", "badge-gold"],
    ai_distinction: ["Phân biệt dễ nhầm", "badge-red"],
  };

  const DIFF_LABELS = {
    nhan_biet: ["Nhận biết", "badge-sage"],
    thong_hieu: ["Thông hiểu", "badge-sky"],
    van_dung: ["Vận dụng", "badge-gold"],
    van_dung_cao: ["Vận dụng cao", "badge-red"],
  };

  function sourceBadge(st) {
    const [lbl, cls] = SOURCE_LABELS[st] || [st || "Khác", "badge-gray"];
    return `<span class="badge ${cls}">${esc(lbl)}</span>`;
  }
  function diffBadge(d) {
    const [lbl, cls] = DIFF_LABELS[d] || [d || "Thông hiểu", "badge-gray"];
    return `<span class="badge ${cls}">${esc(lbl)}</span>`;
  }

  return {
    get: (u) => request("GET", u),
    post: (u, b) => request("POST", u, b),
    put: (u, b) => request("PUT", u, b),
    del: (u) => request("DELETE", u),
    getToken, setToken, toast, esc, fmtRich, fmtTime,
    renderSkeleton, renderError, sourceBadge, diffBadge,
  };
})();
