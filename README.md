# Warzone Arena — Game bắn súng 3D nhiều người chơi trên trình duyệt

FPS 3D WebGL (Three.js + cannon-es): 7 loại súng, vật lý đạn/vỏ đạn/lựu đạn/ragdoll,
6 bot trong chế độ solo, chơi nhiều người qua LAN (WebSocket), bảng xếp hạng Supabase
(không cấu hình vẫn có bảng xếp hạng lưu trên máy).

## Yêu cầu
- Node.js 18+ (https://nodejs.org)

## Chạy nhanh
```bash
npm install
npm run build && npm run server
```
Mở `http://localhost:8787` trên máy chủ, hoặc `http://<IP-LAN>:8787` từ máy khác
cùng mạng WiFi/LAN. Người chơi khác vào tab "Chơi LAN" và nhập `<IP-LAN>:8787`.

Chế độ phát triển: `npm run dev` (mở http://localhost:5173), `npm start` chạy cả dev + server LAN.

## Bảng xếp hạng Supabase (tùy chọn)
1. Tạo project tại supabase.com, mở SQL Editor và chạy file `supabase/schema.sql`.
2. Authentication → Providers → bật "Anonymous sign-ins".
3. Trong game: Cài đặt → dán URL + anon key → "Lưu & kiểm tra".
   Hoặc tạo file `.env` với `VITE_SUPABASE_URL=...` và `VITE_SUPABASE_ANON_KEY=...`.

## Đưa lên Internet để Google index
Deploy thư mục `dist/` lên Vercel / Netlify / Firebase Hosting, sau đó thay
`https://warzone-arena.example.com` trong `index.html`, `public/sitemap.xml`,
`public/robots.txt` bằng tên miền thật và gửi sitemap trong Google Search Console.

## Lưu ý
- Cổng LAN mặc định: 8787 (đổi bằng biến môi trường PORT). Mở cổng này trong firewall nếu máy khác không vào được.
- Trình duyệt cần hỗ trợ WebGL2 (Chrome, Edge, Firefox, Safari bản mới).
