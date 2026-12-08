import type { ChannelId, ChannelStatus, IntegrationConfig } from '@/types'

/**
 * Điểm nối kênh bán. Bản demo không gọi mạng.
 * Backend sau này implement connect / pullLeads / pushOrder phía server,
 * rồi thay DemoChannelAdapter bằng adapter thật — UI chỉ đọc ChannelAdapter.
 */
export interface ChannelAdapter {
  channel: ChannelId
  getStatus(config: IntegrationConfig): ChannelStatus
  describe(): string
}

const notes: Record<ChannelId, string> = {
  Facebook: 'Adapter demo cho Facebook. Chưa có OAuth hay đọc hội thoại.',
  TikTok: 'Adapter demo cho TikTok. Chưa gọi API lead form.',
  Shopee: 'Adapter demo cho Shopee. Chưa đọc đơn sàn.',
  Zalo: 'Adapter demo cho Zalo OA. Chưa có access token thật.',
  Website: 'Adapter demo cho form website. Webhook chưa nhận request.',
  Pancake: 'Adapter demo cho Pancake. Chưa xác minh Pancake có API hoặc đồng bộ hai chiều. Không khẳng định kết nối được.',
}

export function getChannelAdapter(channel: ChannelId): ChannelAdapter {
  return {
    channel,
    getStatus: (config) => config.status,
    describe: () => notes[channel],
  }
}
