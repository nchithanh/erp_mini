# Dolphin Curtain CRM

Demo frontend quản lý bán hàng rèm cửa cho **Công ty Rèm Cửa Minh Anh**. Không có backend, không gọi API bên thứ ba. Dữ liệu mẫu nằm trên trình duyệt.

## Chạy

```bash
cd products/saas/dolphin_curtain
npm install
npm run dev
```

Mở http://localhost:3012

- `npm run typecheck` — kiểm tra TypeScript
- `npm run build` — build tĩnh vào `dist/`

Folder này được gitignore khỏi repo marketing `eco`. Repo riêng: [nchithanh/erp_mini](https://github.com/nchithanh/erp_mini).

## Deploy

GitHub Actions build + deploy Pages khi push `main`.

- URL: https://erp-mini.dolphin-software.io.vn/
- `base` Vite = `/` (domain custom root, không dùng path `/erp_mini/`)
- Settings → Pages → Source: **GitHub Actions** + Custom domain

```bash
npm run build:pages
```

## Tài khoản demo

Đổi tài khoản ở menu góc phải. Không có đăng nhập máy chủ.

| Tài khoản | Vai trò |
| --- | --- |
| Phan Thanh Tùng | Admin |
| Nguyễn Minh Anh | Quản lý |
| Trần Quốc Bảo | Sale |
| Võ Thị Ngọc | Kế toán |

Trần Văn Hùng xem kho. Nguyễn Văn Phúc xem khảo sát và lắp đặt. Lê Hoàng Nam là sale có nhiều lead chưa chăm. Phạm Minh Tuấn là sale; có thể đổi vai trò trưởng nhóm trong Cấu hình.

**Reset demo data** trong menu tài khoản hoặc Cấu hình trả dữ liệu về bộ mẫu.

## Filter UI

Toolbar và select dài dùng `FilterSelect` / `FilterCombobox` trong `src/components/filters.tsx` (Radix Select + cmdk). Tabs kỳ / view giữ nguyên.

## Việc nên mở khi trình diễn

Trang **Hướng dẫn demo** trong sidebar có lối tắt tới hồ sơ chị Hà, pipeline, báo giá đang chờ, đơn công ty ABC, công nợ anh Huy và KPI của Trần Quốc Bảo.
