# Warzone Arena — Game bắn súng 3D nhiều người chơi trên trình duyệt

FPS 3D WebGL (Three.js + cannon-es): 7 loại súng với phụ kiện (ống ngắm, giảm thanh,
bù giật, tay nắm, băng đạn, skin), thiết bị chiến thuật (lựu đạn, khói, choáng, bơm máu),
vật lý đạn/vỏ đạn/lựu đạn/ragdoll, 5 bản đồ (công nghiệp, sa mạc, đô thị + 2 bản đồ lớn
140m kiểu CS2: cảng biển, pháo đài cổ), 6 chế độ đấu bot (Luyện tập, Đặt bom, Đồng đội 4v4,
Sinh tồn, FFA, Gun Game),
chơi nhiều người qua phòng riêng có mật khẩu + link mời (WebSocket), bảng xếp hạng Supabase
(không cấu hình vẫn có bảng xếp hạng lưu trên máy).

## Chế độ & bản đồ
- **Luyện tập** — 6 bot vô hạn, tự do đổi súng.
- **Đặt bom** — bạn tấn công: vào điểm A/B, giữ E đặt bom, bảo vệ 40 giây; 5 bot phòng thủ
  lao tới gỡ bom. Thắng 4 hiệp (mỗi hiệp 100 giây, gỡ bom mất 9 giây).
- **Đồng đội 4v4** — bạn cùng 3 bot đồng minh (viền xanh) đấu 4 bot địch (viền đỏ).
  Không bắn nhầm đồng đội; đội đạt 40 mạng trước hoặc dẫn điểm khi hết 5 phút.
- **Sinh tồn** — 6 đợt bot đông và mạnh dần, bạn có 3 mạng. Hạ sạch mỗi đợt để nghỉ 5 giây
  rồi sang đợt tiếp; sống sót hết đợt 6 để thắng.
- **Free For All** — 5 phút, 30 mạng; bot đánh lẫn nhau (không chỉ nhắm bạn).
- **Gun Game** — mỗi mạng lên một cấp súng, đủ 7 cấp để thắng.
- Bản đồ: **Tổ hợp Công nghiệp** (container, giàn thép), **Căn cứ Sa mạc** (tháp canh,
  sân mở), **Chiến khu Đô thị** (nhà 2 tầng, mái bằng leo được, hẻm hẹp),
  **Cảng Biển** và **Pháo đài Cổ** (140×140m, kho/hầm + bãi container/sân trong, 2 điểm bom).
- Điều khiển: WASD di chuyển, Shift chạy, Ctrl/C ngồi, **Ctrl khi đang chạy = trượt**,
  Space nhảy, chuột trái bắn, chuột phải ngắm, R nạp, **F soi súng**, 1–7/Q/lăn chuột đổi súng,
  **giữ E đặt bom (chế độ Đặt bom)**, **G lựu đạn, H khói, J choáng, V bơm máu**.
- Phụ kiện súng (chọn trong màn Chơi): ống ngắm (thước sắt/red dot/kính ngắm), đầu nòng
  (giảm thanh/bù giật), tay nắm, băng đạn (mở rộng/nạp nhanh), 5 skin và móc treo.
  Mỗi lựa chọn đổi cả mô hình súng lẫn thông số, được lưu theo từng loại súng.
- Thiết bị chiến thuật: lựu đạn nổ (2), khói che tầm nhìn (2), choáng làm mù bot (2),
  bơm máu hồi 55 (1); tự nạp lại khi hồi sinh.
- Đồ họa PBR + phản xạ môi trường, bloom và vignette; chọn **Thấp / Trung bình / Cao / Cực cao**
  trong Cài đặt (bóng đổ, độ phân giải và hậu kỳ thay đổi theo).

## Yêu cầu
- Node.js 18+ (https://nodejs.org)

## Chạy nhanh
```bash
npm install
npm run build && npm run server
```
Mở `http://localhost:8787` (hoặc `http://<IP-LAN>:8787` từ máy khác cùng mạng).

Chế độ phát triển: `npm run dev` (mở http://localhost:5173), `npm start` chạy cả dev + server.

## Chơi nhiều người bằng link mời
1. Bấm **Chơi online** → tab **Tạo phòng** → đặt mật khẩu (không bắt buộc) → **Tạo phòng & vào chơi**.
2. Link mời dạng `https://.../?room=CODE` được tự copy — gửi cho bạn bè.
3. Bạn bè mở link, nhập tên (và mật khẩu nếu phòng có đặt) → **Vào phòng**.

Trong trận, HUD hiện `PHÒNG CODE · n người`. Máy chủ WebSocket (`server/server.js`)
giữ vai trò trọng tài máu/mạng hạ gục. Tối đa 16 người/phòng.

## Bảng xếp hạng Supabase (tùy chọn)
1. Tạo project tại supabase.com, mở SQL Editor và chạy file `supabase/schema.sql`.
2. Authentication → Providers → bật "Anonymous sign-ins".
3. Trong game: Cài đặt → dán URL + anon key → "Lưu & kiểm tra".
   Hoặc tạo file `.env` với `VITE_SUPABASE_URL=...` và `VITE_SUPABASE_ANON_KEY=...`.

## Deploy lên Internet (cần máy chủ WebSocket)
Vercel/Netlify chỉ host trang tĩnh — không chạy được WebSocket. Có 3 cách:

### Cách A — Render (khuyến nghị, web + WebSocket chung một chỗ)
1. Push code lên GitHub.
2. render.com → **New → Blueprint** → chọn repo (file `render.yaml` có sẵn).
3. Deploy xong, mở `https://<tên>.onrender.com` là chơi được; link mời tự trỏ đúng tên miền.
   (Gói free ngủ sau ~15 phút không có ai; lần mở đầu chờ ~30 giây.)

### Cách B — Vercel + máy chủ WebSocket riêng
- Host `server/server.js` ở nơi chạy Node 24/7 (Render, Railway, Fly…).
- Vercel → Settings → Environment Variables → thêm `VITE_WS_URL=wss://<địa-chỉ-server>` → Redeploy.
- Vercel giữ vai trò trang + SEO; game tự kết nối máy chủ khi bấm **Chơi online**.

### Cách C — Link tạm từ máy của bạn
```bash
npm run build && npm run server
# terminal khác:
cloudflared tunnel --url http://localhost:8787
```
Gửi link `https://....trycloudflare.com` cho bạn bè (chỉ sống khi máy + tunnel còn chạy).

## Đưa trang tĩnh lên Vercel để Google index
Deploy thư mục `dist/` lên Vercel / Netlify / Firebase Hosting, sau đó thay
`https://warzone-arena.example.com` trong `index.html`, `public/sitemap.xml`,
`public/robots.txt` bằng tên miền thật và gửi sitemap trong Google Search Console.
(Lưu ý: bản chỉ-Vercel không chơi nhiều người được nếu chưa làm Cách B.)

## Lưu ý
- Cổng LAN mặc định: 8787 (đổi bằng biến môi trường PORT). Mở cổng này trong firewall nếu máy khác không vào được.
- Trình duyệt cần hỗ trợ WebGL2 (Chrome, Edge, Firefox, Safari bản mới).
