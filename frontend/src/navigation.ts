/**
 * 全站主导航定义 — header 横向导航与整页 sidebar 共用同一份数据
 */
export interface NavItem {
  /** 中文标签（sidebar 巨型排字用） */
  zh: string
  /** 英文标签（header / 副标用） */
  en: string
  to: string
}

export const NAV_ITEMS: NavItem[] = [
  { zh: '首頁', en: 'Home', to: '/' },
  { zh: '索票', en: 'Ticket', to: '/ticket' },
  { zh: '查詢', en: 'Pass', to: '/pass' },
]
