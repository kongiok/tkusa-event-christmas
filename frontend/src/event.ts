/**
 * 活動資訊 — 全站唯一來源
 *
 * 首頁、索票頁、憑證頁、後台列印抬頭都讀這裡。
 * 要改時間、地點或票價，只改這個檔案，再重新 build frontend。
 */
import type { Floor } from '@/api'

export const EVENT = {
  /** 演唱會本身 */
  concert: {
    date: '12.21',
    weekday: 'MON',
    doors: '18:00',
    start: '19:00',
    venue: '學生活動中心',
  },

  /** 領紙本票 */
  pickup: {
    from: '12.09',
    to: '12.15',
    /** 每日開放時段 */
    slots: ['11:00 — 14:00', '16:00 — 19:00'],
    place: '學生會辦公室',
    room: 'SG203',
  },

  /** 會員定義（享優惠價） */
  membership: '本學期初有繳納學生會費者',

  /** 票價（TWD）：member = 會員優惠價，general = 未繳會費 */
  prices: [
    { floor: '1F', kind: '站席', member: 250, general: 350 },
    { floor: '2F', kind: '坐席', member: 200, general: 250 },
  ] satisfies { floor: Floor; kind: string; member: number; general: number }[],

  /** 領票請攜帶（真的要帶的） */
  bring: ['學生證', '購票訂單資訊（截圖）'],

  /** 彩蛋：首頁「請攜帶」最後一項，每次進首頁隨機抽一個 */
  bringBonus: ['一顆期待的心', '被浸潤的喉嚨', '偶像應援的小物'],
  bringBonusNote: '不用交給服務人員。',
}

/** 一行版領票資訊，給憑證頁、後台列印抬頭這類小字使用 */
export const PICKUP_SUMMARY =
  `領票 ${EVENT.pickup.from}—${EVENT.pickup.to} 每日 ${EVENT.pickup.slots.join('、')}` +
  ` ｜ ${EVENT.pickup.place}（${EVENT.pickup.room}）`

export function priceOf(floor: Floor) {
  return EVENT.prices.find((p) => p.floor === floor)!
}
