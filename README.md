# 3D & Game Portfolio (GitHub Pages Ready)

Trang portfolio tối giản lấy cảm hứng từ bố cục phòng trưng bày của Beau Kelsey, tối ưu riêng cho việc trưng bày **3D Models**, **Game Projects**, **Environments** và **Video Turntable / Showreel**.

## Cấu trúc thư mục

```text
Portfolio/
├── index.html          # Cấu trúc trang chính & các Modal xem ảnh/video
├── css/style.css       # Hệ thống thiết kế (Warm Off-White, Grid 3 cột, Modal, Lightbox)
├── js/
│   ├── data.js         # File cấu hình DUY NHẤT cần sửa để thêm dự án, ảnh & video
│   └── app.js          # Logic chuyển Tab, Modal xem ảnh/video, Carousel, Lightbox
└── assets/
    ├── images/         # Chứa ảnh dự án (.webp / .png / .jpg)
    └── videos/         # Chứa video ngắn (.mp4 < 5MB)
```

## Cách thêm ảnh & video mới

Mở file `js/data.js` và chỉnh sửa mảng `PROJECTS`:

- **Thêm ảnh:** Đặt ảnh vào `assets/images/` rồi thêm `{ type: "image", src: "./assets/images/ten-anh.webp", caption: "Mô tả" }`.
- **Thêm video ngắn (< 5MB):** Đặt file `.mp4` vào `assets/videos/` rồi thêm `{ type: "video", src: "./assets/videos/turntable.mp4", poster: "./assets/images/cover.png", caption: "Turntable 360°" }`.
- **Thêm video dài (YouTube / Cloudinary):**
  - YouTube: `{ type: "youtube", youtubeId: "MÃ_VIDEO_YOUTUBE", poster: "./assets/images/cover.png", caption: "Gameplay Demo" }`
  - Cloudinary / link MP4 ngoài: `{ type: "video", src: "https://res.cloudinary.com/.../demo.mp4", poster: "...", caption: "..." }`

## Xem thử trên máy (Local)

Chạy lệnh sau trong thư mục dự án (không cần cài Node.js):

```powershell
python -m http.server 8000
```

Sau đó mở trình duyệt tại `http://localhost:8000`.

## Đưa lên GitHub Pages

1. Push toàn bộ thư mục này lên repository GitHub của bạn.
2. Vào **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Chọn nhánh `main`, thư mục `/ (root)` và bấm **Save**.
