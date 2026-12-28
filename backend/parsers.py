"""Real multi-format document extraction (PDF, DOCX, PPTX, TXT/MD, Images) + MCQ parser."""
import json
import os
import re
import subprocess
import xml.etree.ElementTree as ET
import zipfile
from .config import PDF_EXTRACT_BIN


def extract_document_content(file_path: str):
    """
    Extract text and metadata from real files.
    NEVER fabricates content if a file is corrupted, unreadable, or image-only without OCR.
    Returns dict: {ok, parse_status, parse_message, page_count, text, has_tables, has_images, marked_spans}
    """
    if not os.path.exists(file_path):
        return {
            "ok": False, "parse_status": "error",
            "parse_message": "Không tìm thấy tệp trên hệ thống lưu trữ.",
            "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
        }

    ext = os.path.splitext(file_path)[1].lower().lstrip(".")

    if ext == "pdf":
        return _extract_pdf(file_path)
    if ext == "docx":
        return _extract_docx(file_path)
    if ext == "pptx":
        return _extract_pptx(file_path)
    if ext in ("txt", "md", "csv", "json"):
        try:
            with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                txt = f.read()
            return {
                "ok": True, "parse_status": "success" if txt.strip() else "partial",
                "parse_message": f"Đọc thành công {len(txt)} ký tự văn bản thuần.",
                "page_count": max(1, len(txt) // 2500), "text": txt,
                "has_tables": "|" in txt, "has_images": False, "marked_spans": []
            }
        except Exception as e:
            return {
                "ok": False, "parse_status": "error",
                "parse_message": f"Lỗi đọc file văn bản: {e}",
                "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
            }
    if ext in ("png", "jpg", "jpeg", "webp", "heic", "gif"):
        return {
            "ok": False, "parse_status": "ocr_needed",
            "parse_message": "Tệp hình ảnh đã được lưu an toàn. Chưa thể đọc chữ tự động nếu chưa cấu hình AI Vision API Key (Gemini/OpenAI) trong phần Quản trị.",
            "page_count": 1, "text": "", "has_tables": False, "has_images": True, "marked_spans": []
        }
    if ext in ("doc", "ppt"):
        return {
            "ok": False, "parse_status": "error",
            "parse_message": f"Định dạng cũ .{ext} (binary Office 97-2003) không hỗ trợ đọc trực tiếp. Vui lòng chuyển sang .docx / .pptx / .pdf rồi tải lại.",
            "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
        }
    return {
        "ok": False, "parse_status": "error",
        "parse_message": f"Định dạng .{ext} chưa được hỗ trợ trích xuất.",
        "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
    }


def _extract_pdf_pypdf(file_path: str):
    """Cross-platform Linux/Cloud PDF text extraction fallback using pypdf."""
    try:
        from pypdf import PdfReader
    except ImportError:
        return {
            "ok": False, "parse_status": "error",
            "parse_message": "Máy chủ chưa cài thư viện pypdf hoặc công cụ trích xuất PDF.",
            "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
        }
    try:
        reader = PdfReader(file_path)
        if getattr(reader, "is_encrypted", False):
            return {
                "ok": False, "parse_status": "error",
                "parse_message": "Tệp PDF có mật khẩu bảo vệ nên không thể đọc tự động.",
                "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
            }
        page_count = len(reader.pages)
        text_parts = []
        empty_pages = 0
        total_chars = 0
        for idx, page in enumerate(reader.pages, 1):
            t = (page.extract_text() or "").strip()
            total_chars += len(t)
            if len(t) < 20:
                empty_pages += 1
            if t:
                text_parts.append(f"--- Trang {idx} ---\n{t}")
        full_text = "\n\n".join(text_parts)
        if total_chars < 30:
            return {
                "ok": False, "parse_status": "ocr_needed",
                "parse_message": f"PDF có {page_count} trang dạng ảnh scan (không có lớp chữ chọn được). Cần cấu hình AI Vision/OCR hoặc PDF có OCR.",
                "page_count": page_count, "text": full_text,
                "has_tables": False, "has_images": True, "marked_spans": []
            }
        status = "partial" if empty_pages > page_count * 0.4 else "success"
        msg = (
            f"Trích xuất thành công {page_count} trang ({total_chars:,} ký tự)."
            if status == "success"
            else f"Đọc được {page_count - empty_pages}/{page_count} trang ({total_chars:,} ký tự); có {empty_pages} trang chủ yếu là hình ảnh/sơ đồ."
        )
        return {
            "ok": True, "parse_status": status, "parse_message": msg,
            "page_count": page_count, "text": full_text,
            "has_tables": ("\t" in full_text or "Bảng" in full_text),
            "has_images": empty_pages > 0, "marked_spans": []
        }
    except Exception:
        return {
            "ok": False, "parse_status": "error",
            "parse_message": "Không thể đọc file PDF (tệp có thể bị lỗi hoặc hỏng cấu trúc).",
            "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
        }


def _extract_pdf(file_path: str):
    # Prefer native macOS PDFKit extractor when available & executable; fall back to pypdf on Linux/cloud
    if not (os.path.exists(PDF_EXTRACT_BIN) and os.access(PDF_EXTRACT_BIN, os.X_OK)):
        return _extract_pdf_pypdf(file_path)
    try:
        res = subprocess.run(
            [PDF_EXTRACT_BIN, "info", file_path, "--marks"],
            capture_output=True, text=True, timeout=45
        )
        if res.returncode != 0 or not res.stdout.strip():
            # On non-macOS container, native binary fails with OSError/Exec format error -> fallback
            return _extract_pdf_pypdf(file_path)
        data = json.loads(res.stdout)
        if not data.get("ok"):
            return {
                "ok": False, "parse_status": "error",
                "parse_message": data.get("error", "Lỗi mở PDF"),
                "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
            }
        page_count = data.get("page_count", 0)
        total_chars = data.get("total_chars", 0)
        pages = data.get("pages", [])
        text_parts = []
        all_marks = []
        for pg in pages:
            t = (pg.get("text") or "").strip()
            if t:
                text_parts.append(f"--- Trang {pg['page']} ---\n{t}")
            for sp in pg.get("marked_spans") or []:
                all_marks.append(sp)
        full_text = "\n\n".join(text_parts)
        if total_chars < 30:
            return {
                "ok": False, "parse_status": "ocr_needed",
                "parse_message": f"PDF có {page_count} trang dạng ảnh scan (không có lớp chữ chọn được). Cần cấu hình AI Vision/OCR hoặc chuyển PDF có OCR để trích xuất nội dung.",
                "page_count": page_count, "text": full_text,
                "has_tables": False, "has_images": True, "marked_spans": []
            }
        empty_pages = sum(1 for pg in pages if len((pg.get("text") or "").strip()) < 20)
        status = "partial" if empty_pages > page_count * 0.4 else "success"
        msg = (
            f"Trích xuất thành công {page_count} trang ({total_chars:,} ký tự)."
            if status == "success"
            else f"Đọc được {page_count - empty_pages}/{page_count} trang ({total_chars:,} ký tự); có {empty_pages} trang chủ yếu là hình ảnh/sơ đồ."
        )
        return {
            "ok": True, "parse_status": status, "parse_message": msg,
            "page_count": page_count, "text": full_text,
            "has_tables": ("\t" in full_text or "Bảng" in full_text),
            "has_images": empty_pages > 0, "marked_spans": all_marks
        }
    except OSError:
        return _extract_pdf_pypdf(file_path)
    except Exception:
        return {
            "ok": False, "parse_status": "error",
            "parse_message": "Không thể đọc file PDF (tệp có thể bị lỗi hoặc hỏng cấu trúc).",
            "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
        }


def _extract_docx(file_path: str):
    W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    try:
        with zipfile.ZipFile(file_path) as z:
            if "word/document.xml" not in z.namelist():
                raise ValueError("Thiếu word/document.xml — tệp DOCX không hợp lệ.")
            root = ET.fromstring(z.read("word/document.xml"))
            has_images = any(n.startswith("word/media/") for n in z.namelist())
        lines = []
        marked_spans = []
        has_tables = len(list(root.iter(W + "tbl"))) > 0
        for p in root.iter(W + "p"):
            chunks = []
            marked_chunks = []
            for r in p.findall(".//" + W + "r"):
                rPr = r.find(W + "rPr")
                is_marked = False
                if rPr is not None:
                    if rPr.find(W + "highlight") is not None:
                        is_marked = True
                    col = rPr.find(W + "color")
                    if col is not None:
                        val = (col.attrib.get(W + "val") or "").upper()
                        if val and val not in ("000000", "AUTO", "FFFFFF"):
                            is_marked = True
                    u = rPr.find(W + "u")
                    if u is not None and (u.attrib.get(W + "val") or "").lower() != "none":
                        is_marked = True
                    b = rPr.find(W + "b")
                    if b is not None and (b.attrib.get(W + "val") or "true").lower() not in ("0", "false"):
                        is_marked = True
                t = "".join(x.text or "" for x in r.findall(W + "t"))
                if t:
                    chunks.append(t)
                    if is_marked:
                        marked_chunks.append(t)
            line = "".join(chunks).strip()
            if line:
                lines.append(line)
                if marked_chunks and len("".join(marked_chunks).strip()) >= 2:
                    marked_spans.append("".join(marked_chunks).strip())
        full_text = "\n".join(lines)
        return {
            "ok": bool(full_text.strip()),
            "parse_status": "success" if full_text.strip() else "error",
            "parse_message": f"Đọc thành công DOCX ({len(lines)} đoạn văn, {len(full_text):,} ký tự).",
            "page_count": max(1, len(full_text) // 2200),
            "text": full_text, "has_tables": has_tables, "has_images": has_images,
            "marked_spans": marked_spans
        }
    except Exception as e:
        return {
            "ok": False, "parse_status": "error",
            "parse_message": f"Lỗi đọc DOCX: {e}",
            "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
        }


def _extract_pptx(file_path: str):
    A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
    try:
        with zipfile.ZipFile(file_path) as z:
            slide_names = sorted(
                [n for n in z.namelist() if re.match(r"^ppt/slides/slide\d+\.xml$", n)],
                key=lambda s: int(re.search(r"(\d+)", s).group(1))
            )
            has_images = any(n.startswith("ppt/media/") for n in z.namelist())
            parts = []
            has_tables = False
            for idx, sname in enumerate(slide_names, 1):
                root = ET.fromstring(z.read(sname))
                if len(list(root.iter(A + "tbl"))) > 0:
                    has_tables = True
                texts = [t.text.strip() for t in root.iter(A + "t") if t.text and t.text.strip()]
                if texts:
                    parts.append(f"--- Slide {idx} ---\n" + "\n".join(texts))
        full_text = "\n\n".join(parts)
        return {
            "ok": bool(full_text.strip()),
            "parse_status": "success" if full_text.strip() else "ocr_needed",
            "parse_message": f"Đọc thành công PPTX ({len(slide_names)} slide, {len(full_text):,} ký tự).",
            "page_count": len(slide_names), "text": full_text,
            "has_tables": has_tables, "has_images": has_images, "marked_spans": []
        }
    except Exception as e:
        return {
            "ok": False, "parse_status": "error",
            "parse_message": f"Lỗi đọc PPTX: {e}",
            "page_count": 0, "text": "", "has_tables": False, "has_images": False, "marked_spans": []
        }


def parse_mcqs_from_text(text: str, marked_spans=None):
    """
    Deterministic regex-based Vietnamese MCQ extractor for uploaded exam documents.
    Extracts numbered questions (Câu 1: / 1.) with options A/B/C/D/E and optional answer keys.
    NEVER fabricates missing options or answers!
    """
    marked_set = set((m or "").strip().lower() for m in (marked_spans or []) if len((m or "").strip()) >= 3)
    lines = [l.strip() for l in (text or "").splitlines()]

    # Detect end-of-document answer key block (standalone header "ĐÁP ÁN", NOT inline "Đáp án: B" after a single question!)
    key_map = {}
    key_idx = None
    for idx, l in enumerate(lines):
        if re.match(r"^(ĐÁP ÁN|DAP AN|ANSWER KEY)\s*:?\s*$", l, re.I):
            key_idx = idx
            break
    body_lines = lines[:key_idx] if key_idx is not None else lines
    if key_idx is not None:
        key_text = " ".join(lines[key_idx:])
        for m in re.finditer(r"(\d+)\s*[.:)-]\s*([A-E])\b", key_text, re.I):
            key_map[int(m.group(1))] = m.group(2).upper()

    # Parse questions sequentially
    q_re = re.compile(r"^(?:Câu\s+)?(\d+)\s*[.:)]\s*(.+)$", re.I)
    opt_re = re.compile(r"^([A-Ea-e])\s*[.:)]\s*(.+)$")
    inline_ans_re = re.compile(r"^(?:Đáp án|DA|Answer)\s*[:.]?\s*([A-E])\b", re.I)

    questions = []
    cur = None
    cur_opt = None

    def flush():
        nonlocal cur, cur_opt
        if cur and cur["stem"] and len(cur["options"]) >= 2:
            qnum = cur["number"]
            if not cur["correct_key"] and qnum in key_map:
                cur["correct_key"] = key_map[qnum]
            # Check marked spans for bold/colored answer hint if still empty
            if not cur["correct_key"] and marked_set:
                matched_keys = []
                for opt in cur["options"]:
                    full_opt = f"{opt['key']}. {opt['text']}".lower()
                    if opt["text"].lower() in marked_set or full_opt in marked_set:
                        matched_keys.append(opt["key"])
                if len(matched_keys) == 1:
                    cur["correct_key"] = matched_keys[0]
            questions.append(cur)
        cur = None
        cur_opt = None

    for l in body_lines:
        if not l or l.startswith("--- Trang ") or l.startswith("=== PAGE "):
            continue
        m_ans = inline_ans_re.match(l)
        if m_ans and cur:
            cur["correct_key"] = m_ans.group(1).upper()
            continue
        m_q = q_re.match(l)
        if m_q and (cur is None or len(cur["options"]) >= 2 or l.lower().startswith("câu ")):
            flush()
            cur = {
                "number": int(m_q.group(1)),
                "stem": m_q.group(2).strip(),
                "options": [],
                "correct_key": "",
                "explanation": ""
            }
            cur_opt = None
            continue
        m_o = opt_re.match(l)
        if m_o and cur is not None:
            # Handle multiple options on one line e.g. "A. Foo   B. Bar"
            inline_opts = list(re.finditer(r"(?:^|\s)([A-Ea-e])\s*[.)]\s*", l))
            if len(inline_opts) >= 2:
                for k_i, mo in enumerate(inline_opts):
                    start = mo.end()
                    end = inline_opts[k_i + 1].start() if k_i + 1 < len(inline_opts) else len(l)
                    ok = mo.group(1).upper()
                    ot = l[start:end].strip()
                    if ot:
                        cur["options"].append({"key": ok, "text": ot})
                cur_opt = cur["options"][-1] if cur["options"] else None
            else:
                cur_opt = {"key": m_o.group(1).upper(), "text": m_o.group(2).strip()}
                cur["options"].append(cur_opt)
            continue
        if cur is not None:
            if cur_opt is not None:
                if l.startswith("->") or l.startswith("=>") or l.lower().startswith("giải thích"):
                    cur["explanation"] = (cur["explanation"] + " " + l.lstrip("->=> ")).strip()
                else:
                    cur_opt["text"] = (cur_opt["text"] + " " + l).strip()
            else:
                cur["stem"] = (cur["stem"] + " " + l).strip()
    flush()
    return questions
