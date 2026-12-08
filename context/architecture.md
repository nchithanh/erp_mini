# Kiến trúc

Vite + React + TypeScript. UI đọc state qua `useDemo()` và chỉ ghi qua `repo` trong `src/services/store.ts`.

## Lớp

| Lớp | File | Việc |
| --- | --- | --- |
| Kiểu | `src/types/index.ts` | Entity |
| Mẫu | `src/data/seed.ts` | Bộ dữ liệu liên kết bằng id |
| Tính toán | `src/services/calc.ts` | Thành tiền báo giá, công nợ, KPI, dashboard |
| Quyền UI | `src/services/permissions.ts` | Module và thao tác theo vai trò |
| Repository mock | `src/services/store.ts` | CRUD, localStorage |
| Kênh | `src/services/adapters/integration.ts` | Adapter không gọi mạng |
| Filter UI | `src/components/filters.tsx` | Radix Select + cmdk Combobox |
| Màn hình | `src/modules/*` | Không đọc localStorage trực tiếp |

## Deploy

Repo GitHub: `nchithanh/erp_mini`. Workflow `.github/workflows/deploy-pages.yml` chạy `npm run build:pages` rồi deploy artifact `dist/` lên GitHub Pages. Domain custom `erp-mini.dolphin-software.io.vn` nên Vite `base` = `/`.

`repo` là object đồng bộ: `customers`, `leads`, `tasks`, `surveys`, `quotations`, `orders`, `payments`, `products`, `stock`, `shipping`, `employees`, `settings`, `session`.

Mỗi hàm trả `{ ok: true, data } | { ok: false, error }`.

## Công thức

- Dòng m²: `(rộng/100) × (cao/100) × số lượng × đơn giá × (1 - chiết khấu dòng)`.
- Dòng mét: `(rộng/100) × số lượng × đơn giá`.
- Dòng bộ/cái: `số lượng × đơn giá`.
- Chiết khấu báo giá tính trên tiền hàng. Phí phát sinh cộng sau.
- Doanh số = tổng đơn chưa hủy. Thực thu = tổng phiếu thu. Công nợ = doanh số đơn − đã thu của đơn đó.
- Báo giá không tạo doanh số. Chuyển báo giá mới tạo đơn trong `orders`.
- KPI sale lấy từ lead, đơn, phiếu thu và việc của đúng người đó. Điểm có trọng số trong `state.kpiWeights`.

## Đổi mock sang API

1. Giữ nguyên `src/types` và chữ ký hàm trong `repo`.
2. Viết `src/services/apiStore.ts` gọi HTTP, trả cùng `{ ok, data } | { ok, error }`.
3. Đổi import `@/services/store` sang file API, hoặc chọn implementation ở `src/services/store.ts`.
4. `useDemo()` hiện đọc cache đồng bộ. Bản API nên nạp cache sau request rồi `commit` cùng hình state, để màn hình không phải đổi cách đọc.
5. Phân quyền UI không đủ. API phải kiểm tra lại theo user thật.
6. Adapter kênh (`getChannelAdapter`) là chỗ backend gắn OAuth và webhook. Đừng để frontend tự gọi Pancake cho đến khi xác minh API.

`resetDemo()` ghi lại seed. Bản API thay bằng lệnh xóa dữ liệu demo trên server nếu còn cần.

## Việc cố ý không làm

- Không OAuth, không webhook thật, không trạng thái “đã kết nối”.
- Không xuất file PDF nhị phân. Nút in mở hộp thoại của trình duyệt để lưu PDF, vì font tiếng Việt nằm ở máy người dùng.
- Không có phân hệ sản xuất.
