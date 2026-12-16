# ICHI Skill Admin

Admin web cho teacher-management. Stack React 19, Vite, Tailwind CSS 4, React Router, Axios và React Hook Form.

## Phát triển local

Dùng Node.js 22.12+ hoặc 24 LTS và npm.

```bash
npm ci
cp .env.example .env
npm run dev
```

Mở http://localhost:5175 và đăng nhập bằng tài khoản `ADMIN` hoặc `ADMIN_LONG_AN`. Nếu repo đã có `node_modules` khớp lockfile, có thể bỏ qua `npm ci`.

| Biến | Dev | Production |
|---|---|---|
| `VITE_API_URL` | `/api` | `https://be.kidostudent.kidoedu.vn` |
| `VITE_API_PROXY_TARGET` | `http://160.250.132.143:3001`, hoặc `http://localhost:3001` nếu chạy backend local | Vite dev proxy không dùng trên production |

Vite bỏ tiền tố `/api` khi chuyển tiếp tới backend. Các biến `VITE_*` được đưa vào bundle, chỉ đặt cấu hình public ở đây.

## Kiểm tra và build

```bash
npm run build
npm run lint
npm test
```

## Triển khai trên VPS

1. Checkout nhánh `main` tại `/var/www/teacher_management_fe`. Tạo `.env` với `VITE_API_URL=https://be.kidostudent.kidoedu.vn`.
2. Cập nhật CORS của backend với HTTPS origin của admin trước khi phát hành. Cấu hình Nginx theo `deploy/nginx.admin.conf`, thay `ADMIN_DOMAIN_PLACEHOLDER` bằng domain đã chốt, kiểm tra bằng `nginx -t` rồi reload và cấu hình HTTPS bằng Certbot.
3. Chạy lệnh dưới đây trên VPS. Script kéo `origin/main` bằng fast-forward, dùng `npm ci` khi lockfile thay đổi và build vào `dist.new` trước khi thay bản đang phục vụ. Bản trước được giữ ở `dist.old`.

```bash
cd /var/www/teacher_management_fe
bash deploy.sh
```

Nếu cần rollback và còn `dist.old`, từ thư mục repo đổi tên `dist` sang một tên sao lưu chưa tồn tại, rồi đổi `dist.old` thành `dist`. Thao tác ảnh hưởng đến bản web đang phục vụ.

## Luồng nội dung

PDF, video và bài E-Learning dùng URL public từ resource online. Trên trang Giáo án (`/giao-an/:classId/khoa/:courseId`), chọn **Tải zip về** để tải tài nguyên offline hoặc **Tải lên giáo án .zip** để cập nhật ZIP của bài học. Trên trang `/bai-giang`, thao tác tương ứng là **Tải lên ZIP**. Một file ZIP gồm giáo án PDF, video và bài E-Learning của bài học. Khi tải lên thành công, các liên kết offline được thay thế và các liên kết online được giữ nguyên.
