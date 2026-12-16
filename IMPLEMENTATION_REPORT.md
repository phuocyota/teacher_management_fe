# Báo cáo triển khai admin web ICHI Skill

Ngày 2026-12-07 · Feature `2026-12-07-admin-web` · Repo `teacher_management_fe` · Nhánh `main`

Đã triển khai các hạng mục FE-0 đến FE-8 trong working tree. Báo cáo lưu tại root của repo FE vì thư mục feature trong `teacher-management-workspace` nằm ngoài phạm vi ghi của phiên này.

## Hạng mục

| Task | Kết quả |
|---|---|
| FE-0 | Khởi tạo Vite, React 19, Tailwind CSS 4 và Vitest jsdom trên dependencies sẵn có. Dev server cổng 5175, proxy `/api` bỏ tiền tố. Có env mẫu và README tiếng Việt. |
| FE-1 | Axios xử lý Bearer, unwrap một lớp response, lỗi chuỗi hoặc mảng, 401 về login và toast 403. Phiên `tmfe.session` chỉ nhận ADMIN/ADMIN_LONG_AN. Có route guard, sidebar, đăng xuất, component chung và service theo domain. |
| FE-2 | Giới thiệu có logo, 4 slide chuyển mỗi 4 giây, điều khiển trình chiếu và liên hệ từ desktop. Tài khoản của tôi đọc `GET /users/:userId`. |
| FE-3 | Giáo án theo Lớp → Khóa → Bài. Đọc ảnh theo các field ưu tiên, sắp mã khóa dạng số, lấy bài và tài nguyên chung từ một request danh sách. Xem PDF, video và E-Learning, mở tab mới, link zip offline duy nhất cho mỗi URL. |
| FE-4 | Bài giảng có 3 panel phụ thuộc Lớp → Khóa → Bài, tìm local debounce 300 ms, CRUD và xác nhận xóa. Upload ảnh multipart `file` qua `/upload/single`. Form bài có 6 link và giữ resource ngoài các ô form khi sửa. |
| FE-5 | Tab Tài khoản tải ngay, phân trang 20/50/100, lọc nhóm và debounce tìm server. Form tạo/sửa đủ trường, thời hạn một năm, nhóm và 7 cờ độc lập. Gán và gỡ nhóm bằng endpoint thành viên. Các thay đổi nhóm đã thành công được ghi nhận riêng khi một phần thao tác thất bại. |
| FE-6 | Tab Nhóm CRUD theo `{name}`, tìm local, thêm thành viên qua danh sách user phân trang và gỡ thành viên. Tab Liên kết tải ADMIN theo filter backend, nhóm của admin và user của nhóm đã chọn. Cả ba ô tìm cập nhật đúng bảng tương ứng. |
| FE-7 | Giao bài theo tài khoản hoặc nhóm, cho phép chọn nhiều. Khóa lọc theo lớp và chọn bằng ID. Áp dụng qua endpoint bulk đúng trường `userIds` hoặc `groupIds` và `lectureIds`. |
| FE-8 | Có script deploy, Nginx SPA mẫu, test unit và test luồng với Axios adapter giả lập. Build, lint và test đều pass. |

## Các file đã thêm

| Vị trí | File |
|---|---|
| Root | `index.html`, `vite.config.js`, `vitest.config.js`, `.env.example`, `README.md`, `deploy.sh`, `IMPLEMENTATION_REPORT.md`, `SESSION_SUMMARY.md` |
| Deploy | `deploy/nginx.admin.conf` |
| Asset desktop | `public/media/slide8.jpg`, `slide9.png`, `slide10.png`, `slide11.png`, `logo_ichi.png`, `hopdong.jpg`, `coursedefault.png`, `lessondefault.png` |
| Entry và layout | `src/main.jsx`, `src/styles.css`, `src/app/App.jsx`, `router.jsx`, `AdminLayout.jsx`, `session.js` |
| Component | `src/components/DataTable.jsx`, `ImagePicker.jsx`, `Modal.jsx`, `Pagination.jsx`, `ui.jsx` |
| Hook | `src/hooks/useAsync.js`, `useCatalog.js`, `useDebounce.js`, `useMutation.js` |
| API | `src/services/api.js`, `apiConfig.js`, `auth.js`, `authSession.js`, `assetUrl.js`, `pagination.js`, `users.js`, `groups.js`, `userGroups.js`, `classes.js`, `courses.js`, `lectures.js`, `upload.js` |
| Login, giới thiệu, hồ sơ | `src/features/auth/LoginPage.jsx`, `src/features/intro/IntroPage.jsx`, `src/features/me/MyAccountPage.jsx` |
| Giáo án | `src/features/lesson-plan/LessonPlanPages.jsx`, `ContentViewer.jsx`, `resources.js` |
| Bài giảng | `src/features/lecture-admin/LectureAdminPage.jsx`, `CatalogFormModal.jsx` |
| Quản lý tài khoản | `src/features/accounts/AccountsPage.jsx`, `UsersTab.jsx`, `UserFormModal.jsx`, `UserGroupsPanel.jsx`, `GroupsTab.jsx`, `LinksTab.jsx`, `MembershipModals.jsx`, `userDirectory.jsx` |
| Giao bài | `src/features/assign/AssignLecturesPage.jsx` |
| Kiểm thử | `src/tests/assetUrl.test.js`, `api.test.js`, `authSession.test.js`, `domain.test.js`, `adminFlows.test.jsx` |

## Quyết định triển khai và khác biệt với DESIGN

- Dùng `DataTable` thuần HTML để hỗ trợ hàng có thể chọn, ô checkbox và cột thao tác. `@tanstack/react-table@9.3.1` vẫn có trong dependencies ban đầu.
- Mã khóa được nhập khi tạo và chỉ đọc khi sửa vì `UpdateCourseDto` không có field `code`. Form lớp cũng khóa mã khi sửa theo DESIGN.
- E-Learning chạy trong iframe có sandbox. Iframe cùng origin qua proxy dev được phép chạy script nhưng dùng origin riêng để tránh truy cập bộ nhớ phiên admin. URL khác origin được giữ origin để hỗ trợ asset và script tương đối. Tương thích với hai môi trường tùy bản xuất Storyline cần xác minh trên nội dung thật.
- Với server-side search trên danh sách tài khoản, dùng các field backend hỗ trợ là `userName`, `fullName` và `email`. Tìm cục bộ ở Liên kết và Thành viên hỗ trợ thêm mã tài khoản.
- Các danh sách quản trị cần đầy đủ dữ liệu tiếp tục lấy trang kế tiếp khi response báo còn bản ghi. Màn xem Giáo án giữ một request danh sách bài với `size=1000` theo DESIGN.
- `deploy.sh` lưu hash lockfile của lần `npm ci` thành công trong `node_modules` để lần chạy lại có thể phát hiện đợt cài bị gián đoạn dù Git đã pull xong.
- Các màn và thao tác ngoài phạm vi trong REQUIREMENTS đã được loại khỏi giao diện. Không gọi API upload zip/chunk.

## Output kiểm tra thực tế

### Build · exit 0

```text
> teacher-management-fe@0.1.0 build
> vite build

vite v8.4.1 building client environment for production...
transforming...
✓ 2321 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.45 kB │ gzip:   0.29 kB
dist/assets/index-Cgj3SRz7.css   16.95 kB │ gzip:   4.84 kB
dist/assets/index-C7kh9E9q.js   454.16 kB │ gzip: 145.44 kB

✓ built in 518ms
```

### Lint · exit 0

```text
> teacher-management-fe@0.1.0 lint
> oxlint src
```

### Test · exit 0

```text
> teacher-management-fe@0.1.0 test
> vitest run


 RUN  v5.1.2 /Users/se140866/code/work/teacher_management_fe


 Test Files  5 passed (5)
      Tests  46 passed (46)
   Start at  16:35:09
   Duration  1.85s (environment 74%, tests 11%, import 8%, transform 6%, worker 1%)
```

Năm test luồng mô phỏng xác thực và 401, mở E-Learning từ danh sách có resource, giao bài bulk theo ID, sửa cờ quyền và gỡ nhóm bằng endpoint riêng. Kiểm tra `bash -n deploy.sh`, `git diff --check` và Vite `resolveConfig` đều exit 0. Cấu hình Vite trả về đúng cổng, target và rewrite.

## Còn lại để nghiệm thu

- Xác minh đăng nhập, CRUD, upload ảnh và phát PDF/video/Storyline với tài khoản quản trị và dữ liệu thực. Kiểm tra HTTP local trong phiên bị chặn với `listen EPERM` và browser access host không khả dụng. Các luồng test hiện chạy với API giả lập.
- Source backend có origin `http://localhost:5175`. Cần domain admin thật, cấu hình CORS và HTTPS tại môi trường triển khai, rồi xác minh từ origin production.
- Các thay đổi hiện ở working tree. Chưa commit, push hoặc deploy.

