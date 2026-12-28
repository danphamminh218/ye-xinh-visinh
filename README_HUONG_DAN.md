# 🐐✨ YÊ XINH — Website Ôn Thi Trắc Nghiệm Thông Minh & Học Thuộc Thuốc Kháng Sinh
**Concept:** NEW YEAR 2027 (Đinh Mùi) × Little Goat × Cute Microbiology  
**Phiên bản:** Production Ready v2.0 (Đa người dùng • Phân quyền Admin • Phím tắt & Vuốt cảm ứng • Safari iPhone PWA • Đóng gói Cloud Docker/Render/Railway/Fly.io)

---

## 1. Khởi chạy trên máy tính cá nhân (Local)

```bash
cd "/Users/phamminhdan/Downloads/Y1/Vi Sinh/ye-xinh"
./start.sh
```
Hoặc chạy trực tiếp:
```bash
python3 server.py
```
Truy cập trên trình duyệt (Safari / Chrome): **`http://127.0.0.1:8765`**

### Tài khoản mặc định ban đầu
| Vai trò | Username | Mật khẩu mặc định | Quyền hạn |
|---|---|---|---|
| **Sinh viên** | `y1student` | `yexinh2027` | Làm mọi bài thi/ôn tập/kháng sinh, lưu lịch sử & sổ câu sai riêng. Có thể tự đăng ký tài khoản mới bất kỳ. |
| **Quản trị viên** | `admin` | `admin2027` | Toàn quyền: thêm/sửa/xóa môn–chương–câu hỏi, tải lên & trích xuất tài liệu, duyệt câu hỏi AI, sao lưu JSON, cấu hình AI API Key & phân quyền tài khoản. |

> ⚠️ **Lưu ý bảo mật khi đưa lên Internet:** Hãy đăng nhập tài khoản `admin` → nhấn biểu tượng tài khoản → **Đổi mật khẩu** ngay sau khi triển khai công khai!

---

## 2. Triển khai lên Internet để có Link HTTPS Công Khai (Chia sẻ qua Messenger / Zalo / Safari iPhone)

Dự án đã được đóng gói sẵn **100% cấu hình Production** (`Dockerfile`, `render.yaml`, `railway.json`, `fly.toml`, `Procfile`, `requirements.txt`, cơ sở dữ liệu seed di động `data/seed_yexinh.db`, nén Gzip, endpoint `/healthz` và tự động lấy `PORT` môi trường).

### Cách 1: Triển khai siêu nhanh bằng **Railway** (Có thể cài Plugin Railway ngay trong Antigravity!)
1. Tạo tài khoản miễn phí/trả phí tại [railway.com](https://railway.com) (hoặc thêm **Railway Plugin** từ thẻ bên dưới).
2. Chọn **New Project → Deploy from GitHub repo** (hoặc dùng Railway CLI/MCP để deploy trực tiếp thư mục `ye-xinh/`).
3. Trong mục **Variables**, thêm biến môi trường:
   - `YEXINH_DATA_DIR=/data`
   - *(Tùy chọn bật AI tạo câu hỏi)* `GEMINI_API_KEY=<khóa_API_của_bạn>`
4. Trong mục **Volumes**, bấm **Add Volume** gắn vào đường dẫn `/data` (để dữ liệu tài khoản, điểm số và tiến độ người dùng không bao giờ bị mất khi cập nhật app!).
5. Trong mục **Settings → Networking**, bấm **Generate Domain** → nhận ngay đường link công khai có sẵn HTTPS dạng: `https://ye-xinh-visinh.up.railway.app`.

### Cách 2: Triển khai 1-Click bằng **Render Blueprint** (`render.yaml`)
1. Đưa thư mục `ye-xinh/` lên một kho GitHub (private hoặc public đều được):
   ```bash
   cd "/Users/phamminhdan/Downloads/Y1/Vi Sinh/ye-xinh"
   git remote add origin https://github.com/<tai-khoan-cua-ban>/ye-xinh.git
   git push -u origin main
   ```
2. Đăng nhập [dashboard.render.com](https://dashboard.render.com) → chọn **New → Blueprint** → chọn repo `ye-xinh`.
3. Render tự động đọc `render.yaml`, build `Dockerfile`, tạo ổ đĩa bền vững 1 GB gắn tại `/var/data`, cấu hình SSL/HTTPS tự động và cấp đường link công khai ổn định `https://ye-xinh-visinh.onrender.com`.

### Cách 3: Triển khai bằng **Fly.io** (`fly.toml` — Máy chủ Singapore siêu nhanh cho Việt Nam)
```bash
cd "/Users/phamminhdan/Downloads/Y1/Vi Sinh/ye-xinh"
fly auth login
fly launch --no-deploy
fly volumes create yexinh_data --size 1 --region sin
fly deploy
```
*(Tùy chọn thêm khóa AI an toàn: `fly secrets set GEMINI_API_KEY=your_key_here`)*

---

## 3. Hướng dẫn mở trên Safari iPhone & Thêm vào Màn hình chính (PWA)

1. Mở đường link HTTPS công khai bằng **Safari** trên iPhone/iPad.
2. Nhấn nút **Chia sẻ (Share)** ở thanh dưới cùng (biểu tượng ô vuông có mũi tên hướng lên).
3. Cuộn xuống chọn **Thêm vào Màn hình chính (Add to Home Screen)** → Nhấn **Thêm (Add)**.
4. Biểu tượng **Bé Dê Yê Xinh 2027** sẽ xuất hiện như một ứng dụng thực thụ trên màn hình chính iPhone — chạm để mở toàn màn hình, hỗ trợ vuốt trái/phải chuyển câu mượt mà!

---

## 4. Phím tắt làm bài & Mẹo sử dụng nhanh

- **Trong phòng làm bài trắc nghiệm:**
  - `←` / `→`: Chuyển câu trước / câu tiếp theo (không làm mất đáp án đã chọn).
  - `A`, `B`, `C`, `D`: Chọn nhanh phương án (tự động tắt khi đang gõ chữ hoặc mở hộp thoại).
  - `F`: Đánh dấu / bỏ đánh dấu câu cần xem lại.
  - `Enter`: Chuyển nhanh sang câu tiếp theo sau khi đã chọn đáp án.
  - **Trên điện thoại/iPad:** Vuốt sang trái để sang câu tiếp, vuốt sang phải để lùi câu trước.
- **Trong Flashcard Thuốc Kháng Sinh:**
  - `Space`: Lật thẻ 3D • `←`/`→`: Chuyển thẻ • `1`: Chưa nhớ • `2`: Cần ôn • `3`: Đã nhớ.

---

## 5. Cấu hình AI API thật (Tùy chọn)
Đăng nhập tài khoản `admin` → vào **⚙️ Quản trị & Cấu hình** → chọn **Google Gemini** hoặc **OpenAI** → dán API Key → nhấn **Lưu cấu hình AI vào Server**.  
Khóa API được lưu riêng ở biến môi trường hoặc tệp `.env` (`chmod 600`) phía server, tuyệt đối không lộ ra trình duyệt.
