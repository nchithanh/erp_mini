import type { Branch, CompanyProfile, Employee, FeeKey, IntegrationConfig, KpiWeights, LeadStage, Product, Supplier } from '@/types'

export const SEED_VERSION = 1

export const FEATURED = {
  ha: 'cus-ha',
  duc: 'cus-duc',
  abc: 'cus-abc',
  mai: 'cus-mai',
  huy: 'cus-huy',
  admin: 'emp-admin',
  anh: 'emp-anh',
  bao: 'emp-bao',
  nam: 'emp-nam',
  lan: 'emp-lan',
  tuan: 'emp-tuan',
  ngoc: 'emp-ngoc',
  hung: 'emp-hung',
  phuc: 'emp-phuc',
} as const

export const company: CompanyProfile = {
  name: 'Công ty Rèm Cửa Minh Anh',
  taxCode: '0316789012',
  phone: '028 7300 1122',
  email: 'kinhdoanh@reminhanh.demo',
  address: '28 Đường D2, Phường 25, Bình Thạnh, TP. Hồ Chí Minh',
  slogan: 'Đo đúng — may đẹp — lắp gọn',
}

export const branches: Branch[] = [
  { id: 'br-q1', name: 'Chi nhánh Quận 1' },
  { id: 'br-td', name: 'Chi nhánh Thủ Đức' },
  { id: 'br-bt', name: 'Chi nhánh Bình Thạnh' },
]

export const employees: Employee[] = [
  { id: FEATURED.admin, name: 'Phan Thanh Tùng', phone: '0901000001', email: 'admin@reminhanh.demo', department: 'Ban giám đốc', role: 'Admin', managerId: null, branchId: 'br-q1', status: 'active' },
  { id: FEATURED.anh, name: 'Nguyễn Minh Anh', phone: '0901000002', email: 'minhanh@reminhanh.demo', department: 'Ban giám đốc', role: 'Manager', managerId: FEATURED.admin, branchId: 'br-q1', status: 'active' },
  { id: FEATURED.bao, name: 'Trần Quốc Bảo', phone: '0903111001', email: 'quocbao@reminhanh.demo', department: 'Kinh doanh', role: 'Sale', managerId: FEATURED.anh, branchId: 'br-td', status: 'active' },
  { id: FEATURED.nam, name: 'Lê Hoàng Nam', phone: '0903111002', email: 'hoangnam@reminhanh.demo', department: 'Kinh doanh', role: 'Sale', managerId: FEATURED.anh, branchId: 'br-bt', status: 'active' },
  { id: FEATURED.lan, name: 'Nguyễn Thị Lan', phone: '0903111003', email: 'thilan@reminhanh.demo', department: 'Kinh doanh', role: 'Sale', managerId: FEATURED.anh, branchId: 'br-q1', status: 'active' },
  { id: FEATURED.tuan, name: 'Phạm Minh Tuấn', phone: '0903111004', email: 'minhtuan@reminhanh.demo', department: 'Kinh doanh', role: 'Sale', managerId: FEATURED.anh, branchId: 'br-bt', status: 'active' },
  { id: FEATURED.ngoc, name: 'Võ Thị Ngọc', phone: '0904111001', email: 'thingoc@reminhanh.demo', department: 'Kế toán', role: 'Accountant', managerId: FEATURED.admin, branchId: 'br-q1', status: 'active' },
  { id: FEATURED.hung, name: 'Trần Văn Hùng', phone: '0905111001', email: 'vanhung@reminhanh.demo', department: 'Kho', role: 'Warehouse', managerId: FEATURED.anh, branchId: 'br-td', status: 'active' },
  { id: FEATURED.phuc, name: 'Nguyễn Văn Phúc', phone: '0906111001', email: 'vanphuc@reminhanh.demo', department: 'Kỹ thuật', role: 'Technician', managerId: FEATURED.anh, branchId: 'br-q1', status: 'active' },
]

export const suppliers: Supplier[] = [
  { id: 'sup-1', name: 'Vải Thành Công', phone: '0907001001', category: 'Vải rèm', address: 'Quận 8, TP. Hồ Chí Minh' },
  { id: 'sup-2', name: 'Xưởng rèm Ánh Dương', phone: '0907001002', category: 'Rèm thành phẩm', address: 'Bình Tân, TP. Hồ Chí Minh' },
  { id: 'sup-3', name: 'Phụ kiện Hòa Bình', phone: '0907001003', category: 'Phụ kiện', address: 'Gò Vấp, TP. Hồ Chí Minh' },
  { id: 'sup-4', name: 'Thanh ray Minh Khang', phone: '0907001004', category: 'Thanh ray', address: 'Thủ Đức, TP. Hồ Chí Minh' },
  { id: 'sup-5', name: 'Động cơ An Gia', phone: '0907001005', category: 'Động cơ', address: 'Quận 12, TP. Hồ Chí Minh' },
]

type Row = [string, string, string, string, Product['unit'], number, number, number, number, string, string]

const rows: Row[] = [
  ['RMV-BL-01', 'Rèm vải blackout cao cấp', 'Rèm vải', 'sup-1', 'm2', 400000, 720000, 80, 15, 'Blackout', 'Ghi khói'],
  ['RMV-BL-02', 'Rèm vải blackout tiêu chuẩn', 'Rèm vải', 'sup-1', 'm2', 260000, 480000, 90, 15, 'Blackout', 'Kem'],
  ['RMV-VO-01', 'Rèm voan mỏng', 'Rèm vải', 'sup-1', 'm2', 140000, 250000, 70, 12, 'Voan', 'Trắng'],
  ['RMV-LV-01', 'Rèm vải linen', 'Rèm vải', 'sup-1', 'm2', 360000, 650000, 40, 8, 'Linen', 'Be'],
  ['RMV-2L-01', 'Rèm vải hai lớp', 'Rèm vải', 'sup-1', 'm2', 480000, 890000, 36, 8, 'Blackout + voan', 'Xám nhạt'],
  ['RMV-KS-01', 'Rèm vải khách sạn', 'Rèm vải', 'sup-1', 'm2', 300000, 540000, 50, 10, 'Polyester', 'Nâu'],
  ['RCU-CB-01', 'Rèm cuốn cản sáng', 'Rèm cuốn', 'sup-2', 'm2', 210000, 390000, 60, 10, 'Polyester', 'Xám'],
  ['RCU-CB-02', 'Rèm cuốn blackout', 'Rèm cuốn', 'sup-2', 'm2', 280000, 520000, 55, 10, 'Blackout', 'Trắng ngà'],
  ['RCU-IN-01', 'Rèm cuốn in tranh', 'Rèm cuốn', 'sup-2', 'm2', 340000, 610000, 3, 6, 'In UV', 'Theo mẫu'],
  ['RCU-VP-01', 'Rèm cuốn văn phòng', 'Rèm cuốn', 'sup-2', 'm2', 150000, 280000, 100, 20, 'Lưới', 'Ghi'],
  ['RCV-01', 'Rèm cầu vồng Hàn Quốc', 'Rèm cầu vồng', 'sup-2', 'm2', 380000, 690000, 42, 8, 'Cầu vồng', 'Kem'],
  ['RCV-02', 'Rèm cầu vồng cản sáng', 'Rèm cầu vồng', 'sup-2', 'm2', 320000, 590000, 38, 8, 'Cầu vồng', 'Xanh rêu'],
  ['RCV-03', 'Rèm cầu vồng một màu', 'Rèm cầu vồng', 'sup-2', 'm2', 250000, 450000, 44, 8, 'Cầu vồng', 'Ghi'],
  ['RCV-04', 'Rèm cầu vồng cao cấp', 'Rèm cầu vồng', 'sup-2', 'm2', 520000, 920000, 22, 5, 'Cầu vồng', 'Nâu gỗ'],
  ['RRM-01', 'Rèm roman vải', 'Rèm roman', 'sup-2', 'm2', 300000, 560000, 30, 6, 'Vải bố', 'Be'],
  ['RRM-02', 'Rèm roman polyester', 'Rèm roman', 'sup-2', 'm2', 230000, 430000, 28, 6, 'Polyester', 'Xám'],
  ['RRM-03', 'Rèm roman linen', 'Rèm roman', 'sup-2', 'm2', 350000, 640000, 18, 5, 'Linen', 'Trắng'],
  ['RSG-01', 'Rèm sáo gỗ tự nhiên', 'Rèm sáo gỗ', 'sup-2', 'm2', 420000, 780000, 20, 4, 'Gỗ sồi', 'Vàng gỗ'],
  ['RSG-02', 'Rèm sáo gỗ óc chó', 'Rèm sáo gỗ', 'sup-2', 'm2', 560000, 980000, 12, 3, 'Óc chó', 'Nâu đậm'],
  ['RSG-03', 'Rèm sáo tre', 'Rèm sáo gỗ', 'sup-2', 'm2', 220000, 420000, 4, 8, 'Tre', 'Tự nhiên'],
  ['RSN-01', 'Rèm sáo nhôm 25mm', 'Rèm sáo nhôm', 'sup-2', 'm2', 110000, 210000, 80, 15, 'Nhôm', 'Trắng'],
  ['RSN-02', 'Rèm sáo nhôm 21mm', 'Rèm sáo nhôm', 'sup-2', 'm2', 100000, 190000, 70, 15, 'Nhôm', 'Bạc'],
  ['RSN-03', 'Rèm sáo nhôm chống nắng', 'Rèm sáo nhôm', 'sup-2', 'm2', 140000, 260000, 40, 8, 'Nhôm', 'Xám'],
  ['RVP-01', 'Rèm lá dọc văn phòng', 'Rèm văn phòng', 'sup-2', 'm2', 130000, 240000, 48, 10, 'PVC', 'Ghi'],
  ['RVP-02', 'Rèm màn văn phòng', 'Rèm văn phòng', 'sup-2', 'm2', 90000, 180000, 36, 8, 'Lưới', 'Trắng'],
  ['RAY-01', 'Thanh ray nhôm trắng', 'Thanh ray', 'sup-4', 'mét', 90000, 180000, 200, 30, 'Nhôm', 'Trắng'],
  ['RAY-02', 'Thanh ray giấu trần', 'Thanh ray', 'sup-4', 'mét', 170000, 320000, 80, 15, 'Hợp kim', 'Ghi'],
  ['MOT-01', 'Động cơ rèm kéo', 'Động cơ', 'sup-5', 'bộ', 2500000, 4500000, 12, 3, 'Động cơ', 'Trắng'],
  ['MOT-02', 'Động cơ rèm cuốn', 'Động cơ', 'sup-5', 'bộ', 3400000, 6200000, 1, 3, 'Động cơ', 'Trắng'],
  ['PK-01', 'Bộ phụ kiện lắp đặt', 'Phụ kiện', 'sup-3', 'bộ', 70000, 150000, 2, 10, 'Kim loại', 'Bạc'],
]

export const products: Product[] = rows.map((r, i) => ({
  id: `prd-${String(i + 1).padStart(2, '0')}`,
  sku: r[0],
  name: r[1],
  category: r[2],
  supplierId: r[3],
  unit: r[4],
  cost: r[5],
  price: r[6],
  stock: r[7],
  threshold: r[8],
  status: 'active',
  fabric: r[9],
  color: r[10],
}))

export const sources = ['Facebook', 'TikTok', 'Shopee', 'Website', 'Zalo', 'Giới thiệu', 'Trực tiếp']
export const groups = ['Cá nhân', 'Gia đình', 'Doanh nghiệp']
export const categories = [...new Set(products.map((p) => p.category))]

export const pipeline: { id: LeadStage; label: string }[] = [
  { id: 'new', label: 'Khách hàng mới' },
  { id: 'not_contacted', label: 'Chưa liên hệ' },
  { id: 'contacted', label: 'Đã liên hệ' },
  { id: 'consulting', label: 'Đang tư vấn' },
  { id: 'wait_survey', label: 'Chờ khảo sát' },
  { id: 'surveyed', label: 'Đã khảo sát' },
  { id: 'quoted', label: 'Đã gửi báo giá' },
  { id: 'negotiating', label: 'Đang thương lượng' },
  { id: 'won', label: 'Đã chốt' },
  { id: 'lost', label: 'Thất bại' },
]

export const kpiWeights: KpiWeights = { revenue: 40, conversion: 25, care: 20, tasks: 15 }

export const FEE_DEFS: { key: FeeKey; label: string }[] = [
  { key: 'fabric', label: 'Tiền vải' },
  { key: 'accessory', label: 'Phụ kiện' },
  { key: 'rail', label: 'Thanh ray' },
  { key: 'motor', label: 'Động cơ' },
  { key: 'labor', label: 'Nhân công' },
  { key: 'shipping', label: 'Vận chuyển' },
  { key: 'install', label: 'Lắp đặt' },
  { key: 'other', label: 'Chi phí khác' },
]

export const TAGS = ['VIP', 'Cần đo gấp', 'Công trình lớn', 'Hay trả chậm', 'Khách mới']

const log = (message: string, level: 'info' | 'warn' = 'info') => ({ at: '2026-12-01T02:00:00.000Z', message, level })

export const integrations: IntegrationConfig[] = [
  {
    id: 'ch-facebook',
    channel: 'Facebook',
    status: 'demo',
    apiKey: '',
    webhook: '',
    note: 'Trang Facebook Rèm Minh Anh. Bản ghi dưới đây là dữ liệu mô phỏng để xem giao diện, không có kết nối thật.',
    fieldMap: [
      { source: 'Tên hội thoại', target: 'Khách hàng' },
      { source: 'Số điện thoại inbox', target: 'Số điện thoại' },
    ],
    logs: [log('Bản ghi mô phỏng — không có đồng bộ thật từ Facebook.')],
  },
  {
    id: 'ch-tiktok',
    channel: 'TikTok',
    status: 'disconnected',
    apiKey: '',
    webhook: '',
    note: 'Chưa cấu hình. Ứng dụng không gọi API TikTok.',
    fieldMap: [{ source: 'Lead form', target: 'Khách hàng' }],
    logs: [],
  },
  {
    id: 'ch-shopee',
    channel: 'Shopee',
    status: 'disconnected',
    apiKey: '',
    webhook: '',
    note: 'Chưa cấu hình. Ứng dụng không gọi API Shopee.',
    fieldMap: [{ source: 'Đơn Shopee', target: 'Đơn hàng' }],
    logs: [],
  },
  {
    id: 'ch-zalo',
    channel: 'Zalo',
    status: 'demo',
    apiKey: '',
    webhook: '',
    note: 'OA Zalo demo. Lịch sử bên dưới chỉ để minh họa màn hình đồng bộ.',
    fieldMap: [{ source: 'OA user id', target: 'Mã khách' }],
    logs: [log('Bản ghi mô phỏng — không có đồng bộ thật từ Zalo.')],
  },
  {
    id: 'ch-web',
    channel: 'Website',
    status: 'pending_config',
    apiKey: '',
    webhook: 'https://demo.reminhanh.local/hooks/website',
    note: 'Form liên hệ trên website. Webhook là placeholder, chưa nhận request.',
    fieldMap: [
      { source: 'Họ tên', target: 'Khách hàng' },
      { source: 'Điện thoại', target: 'Số điện thoại' },
    ],
    logs: [log('Đang chờ cấu hình. Chưa có endpoint hoạt động.', 'warn')],
  },
  {
    id: 'ch-pancake',
    channel: 'Pancake',
    status: 'pending_config',
    apiKey: '',
    webhook: '',
    note: 'Pancake đang được khách dùng để gom hội thoại. Demo chỉ lưu cấu hình trên trình duyệt. Chưa xác minh Pancake có API hoặc đồng bộ hai chiều.',
    fieldMap: [
      { source: 'Conversation', target: 'Khách hàng' },
      { source: 'Assignee', target: 'Nhân viên Sale' },
    ],
    logs: [log('Chưa xác minh khả năng API của Pancake. Không có đồng bộ.', 'warn')],
  },
]
