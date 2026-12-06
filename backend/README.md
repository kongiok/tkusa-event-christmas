# 搶票後端（Bun + Hono + Valkey + PostgreSQL）

## 本機啟動

在專案根目錄用 Docker 啟動前後端與資料庫（本機不需安裝 Postgres、Valkey），修改程式碼後會自動重新載入：

```sh
docker compose -f docker-compose.dev.yml up -d   # 啟動時會自動 bun install 與 migrate
docker compose -f docker-compose.dev.yml exec backend bun run seed:seats            # 產生座位表（暫定 1F 30×50、2F 10×30）
docker compose -f docker-compose.dev.yml exec backend bun run preload               # 依 Postgres 重建 Redis 搶票資料
docker compose -f docker-compose.dev.yml exec -it backend bun run admin:create <學號> # 以學號建立後台帳號（會提示輸入密碼）
```

前端 http://localhost:5173、後端 http://localhost:3000；Postgres 與 Valkey 也開放在本機的 5432、6379。

也可以只用 Docker 跑資料庫、後端在本機執行：

```sh
docker compose -f ../docker-compose.dev.yml up -d postgres valkey
bun install
bun run migrate
bun run dev
```

下方指令在本機執行時直接用 `bun run ...`；在容器內執行時前面加上 `docker compose -f docker-compose.dev.yml exec backend`。

## 開賣操作

```sh
bun run sale status
bun run sale open --at 2026-12-10T12:00:00+08:00   # 預約開賣；省略 --at 則立即開賣
bun run sale close
bun run reconcile                                   # 核對 Redis 與 Postgres 是否一致
```

開賣中不可執行 `preload`。若 `reconcile` 回報不一致，停售後執行 `preload` 即可依 Postgres 重建。

## 後台帳號

```sh
bun run admin:create 412345678   # 以學號建立後台帳號（會提示輸入密碼，至少 10 字元；學號已存在時更新密碼）
```

## 密碼與訂單查詢

所有雜湊都在 `src/security/hash.ts`，使用兩把只存在伺服器的密鑰（至少 32 字元）：

| 用途 | 雜湊內容 | 方式 | 密鑰 |
|---|---|---|---|
| 後台登入 | 學號＋密碼 | HMAC-SHA256 後再 Argon2id（每筆加隨機鹽） | `PASSWORD_PEPPER` |
| 訂單查詢、QR Code 核對 | 序號＋學號＋姓名 | HMAC-SHA256（結果固定，以唯一索引查詢） | `LOOKUP_HASH_KEY` |

- 姓名比對前會統一格式（`src/names.ts`）：全形轉半形、去除所有空白、小寫。下單、查詢、後台查序號都使用同一套規則。
- 資料庫只存雜湊，不存密碼明文；沒有密鑰就無法離線暴力破解。
- 正式環境以 Docker secret 提供密鑰（`PASSWORD_PEPPER_FILE`、`LOOKUP_HASH_KEY_FILE`），產生方式見專案根目錄 `.env.example`。
- **密鑰遺失或更換後，所有後台密碼與訂單查詢雜湊都會失效，務必另外備份。**
- 修改查詢方式時，所有雜湊都要重算：`bun run rehash`（可重複執行）。

## 訂單序號

- 格式：12 碼英文字母與數字，例如 `ABCD-EFGH-JKLM`（顯示時每 4 碼加連字號，儲存與比對不含連字號）。
- 字元排除 0、O、1、I，方便念出與手動輸入；輸入時空白、連字號與大小寫都會被忽略。
- 由後端以密碼學亂數產生（`src/serial.ts`），不使用計數器。
- 舊格式（`1F-000001`）的序號已改為新格式，執行 `bun run rehash` 會自動轉換並重算雜湊；舊序號會失效。

## 領票與入場

兩者分開記錄（`claimed_at`、`checked_in_at`），`status` 只有 `active` / `cancelled`。
使用者的 QR Code 內容為 `TKUSA2:序號:學號:姓名`（姓名經 URL 編碼），管理員在後台掃描頁（`/admin/scan`）掃描後由後端核對，
通過後再按「核發紙本票」或「確認入場」。已領票或已入場的訂單不能換座位。

## API

使用者

| Method | Path | 說明 |
|---|---|---|
| GET | `/api/stock` | 開賣狀態與各樓層剩餘張數（快取 1 秒） |
| POST | `/api/orders` | `{ studentId, name, floor: '1F'\|'2F', qty: 1-4, requestId? }` |
| POST | `/api/pass/lookup` | `{ serial, studentId, name }` 比對通過回傳訂單（含領票、入場時間），否則 404 |

後台（`/api/admin`，需登入，使用 HttpOnly cookie）

| Method | Path | 說明 |
|---|---|---|
| POST | `/login`、`/logout` | 登入 `{ studentId, password }` / 登出 |
| GET | `/orders?q=&state=&floor=&page=&pageSize=` | 搜尋（學號、序號、姓名）；`state`：`unclaimed`、`claimed`、`checked_in`、`cancelled` |
| GET | `/orders/:id`、`/orders/:id/audit-logs` | 訂單明細、修改紀錄 |
| PATCH | `/orders/:id` | `{ name?, studentId? }`；改名或改學號都會重算查詢雜湊 |
| PUT | `/orders/:id/seats` | `{ seats: ['1F-03-12', ...] }` 換座位、改樓層、增減張數（限未領票、未入場） |
| DELETE | `/orders/:id` | 取消訂單，座位放回可售 |
| GET | `/serial-lookup?studentId=&name=` | 依學號＋姓名找出該使用者的所有訂單序號（含已取消，姓名比對已正規化） |
| POST | `/tickets/verify` | `{ serial, studentId, name }` 核對 QR Code 或手動輸入，通過回傳訂單 |
| POST | `/orders/:id/claim` | 核發紙本票 |
| POST | `/orders/:id/check-in` | 確認入場 |
| GET | `/seats/free?floor=1F` | 目前空位 |
| GET / PUT | `/sale` | 查看 / 設定開賣狀態 `{ status, openAt? }` |

錯誤回應格式：`{ error: 'SOLD_OUT', message: '1F 已額滿', ... }`

## 測試

```sh
bun test                                  # Lua 腳本、同時下單（使用 Redis db 15）與雜湊測試
RATE_LIMIT_IP=10000000 RATE_LIMIT_STUDENT=1000 bun run dev
bun run scripts/loadtest.ts 5000 2F 3000  # HTTP 壓力測試
```
