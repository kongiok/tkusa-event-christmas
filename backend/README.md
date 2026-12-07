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

## 正式部署（Vultr + Cloudflare）

架構：使用者 ⇄ Cloudflare（HTTPS）⇄ Vultr 上的 nginx（HTTPS）⇄ backend。nginx 只信任 Cloudflare 送來的 `CF-Connecting-IP`，限流才會以使用者的真實 IP 計算（`frontend/nginx/cloudflare-realip.conf`）。

**Cloudflare**

1. DNS 的 A 記錄指向 Vultr 主機，並開啟 Proxy（橘色雲朵）。
2. SSL/TLS 模式設為 **Full (strict)**，並開啟 Always Use HTTPS。
3. 在 SSL/TLS → Origin Server 建立 Origin Certificate，存成主機上的 `certs/origin.pem`、`certs/origin.key`（不進 git）。
4. 壓力測試時 Cloudflare 可能把流量當成攻擊擋掉：請直接對主機測，或暫時把壓測機的 IP 加入白名單。

**Vultr 防火牆**：80、443 只允許 [Cloudflare 的 IP](https://www.cloudflare.com/ips/)，SSH 只允許自己的 IP。否則別人可以繞過 Cloudflare 直接連到主機。

**主機上（Podman）**

請以 **root（rootful）** 執行 Podman，並以 docker-compose 作為 `podman compose` 的實作：

- rootless 的 bridge 網路預設用 rootlessport 轉發 port，**會遺失使用者的來源 IP**，nginx 就看不到 Cloudflare 的 IP，所有人會共用同一個限流額度。rootless 也不能直接使用 80、443。
- `podman compose` 只是外殼，實際交給 docker-compose 或 podman-compose 執行；兩者都有安裝時優先用 docker-compose。podman-compose 對 `depends_on` 的 `service_healthy`、`service_completed_successfully` 支援不完整，可能在 migration 完成前就啟動 backend。

```sh
# 一次性設定
sudo systemctl enable --now podman.socket            # 讓 docker-compose 透過 Podman 的 API 操作
sudo systemctl enable --now podman-restart.service   # 重開機後啟動 restart: always 的容器
# 另外安裝 docker-compose（v2）；用 sudo podman compose version 確認使用的是 docker-compose

cp .env.example .env              # 修改 POSTGRES_PASSWORD
mkdir -p secrets certs            # 產生 secrets 的方式見 .env.example；放入 Origin Certificate
sudo podman compose up -d --build
sudo podman compose exec backend bun run seed:seats        # 座位表確定後才執行，有票券後無法重建
sudo podman compose exec backend bun run preload
sudo podman compose exec backend bun run admin:create <學號>
```

**上線後確認來源 IP**：`sudo podman compose logs --tail 5 frontend`，每行開頭應該是使用者的真實 IP；若都是 `10.x`、`127.0.0.1` 之類的內部 IP，限流會失效，必須先處理。

使用 Docker 時把上面的 `sudo podman compose` 換成 `docker compose` 即可。

**備份**：`sudo ops/backup.sh` 以 `pg_dump` 備份到 `./backups`（保留 14 天），並確認備份檔可讀取。建議用 root 的 cron 每小時執行一次，並定期複製到主機以外的地方；還原方式見腳本開頭的說明。`secrets/` 的兩把金鑰也要另外備份。

**上線順序**：設定 Cloudflare、防火牆 → `podman compose up -d --build` → 確認來源 IP → `seed:seats`（座位表確定後）→ 匯入舊訂單 → `preload` → `admin:create` → 備份 → 預約開賣（`bun run sale open --at …`）。

Cloudflare 的 IP 範圍若有更新，重新產生 `frontend/nginx/cloudflare-realip.conf` 後重新 build frontend。

## 匯入舊系統訂單

`scripts/import-legacy.ts` 匯入舊 Firebase 系統的匯出檔：依下單時間配位（越早越前排、同一筆訂單盡量相鄰）、每筆產生新序號、每個學號只保留最早的 4 張，測試訂單與學號格式錯誤的訂單不匯入。

**必須在正式環境執行**（查詢雜湊使用正式環境的金鑰），且須在座位表確定、停售、還沒有任何訂單時執行。匯出檔不在 git 裡，請用 `scp` 從自己的電腦傳到主機。

```sh
sudo podman compose cp legacy.bak.json backend:/tmp/legacy.json
sudo podman compose exec backend bun run import:legacy /tmp/legacy.json            # 預覽，不寫入
sudo podman compose exec backend bun run import:legacy /tmp/legacy.json --apply --out /tmp/result.bak.csv
sudo podman compose exec backend bun run preload
sudo podman compose cp backend:/tmp/result.bak.csv ./legacy-import-result.bak.csv   # 新舊序號對照表，用來通知持票人
sudo podman compose exec -u root backend rm -f /tmp/legacy.json /tmp/result.bak.csv
rm -f legacy.bak.json                                                               # 對照表下載回自己電腦後也要刪除
```

對照表含姓名與學號，通知完畢請刪除。後台可用舊票號（例如 `TKU2026-000000`）搜尋訂單。

## 測試

```sh
bun test                                  # Lua 腳本、同時下單（使用 Redis db 15）與雜湊測試
RATE_LIMIT_IP=10000000 RATE_LIMIT_STUDENT=1000 bun run dev
bun run scripts/loadtest.ts 5000 2F 3000  # HTTP 壓力測試
```

## 壓力測試（k6）

`loadtest/spike.k6.js` 模擬開賣瞬間：一群人持續刷剩餘票數，同時每秒湧入大量使用者「看票數 → 下單」。
**只能對開發或測試環境執行**，壓測訂單會真的寫進資料庫。

```sh
brew install k6

# 1. 乾淨的環境
docker compose -f ../docker-compose.dev.yml up -d postgres valkey
bun run migrate && bun run seed:seats && bun run preload

# 2. 放寬限流啟動後端（壓測請求都來自同一個 IP）
RATE_LIMIT_IP=10000000 RATE_LIMIT_STUDENT=1000 bun run dev

# 3. 另開終端機：開賣並壓測
bun run sale open
k6 run loadtest/spike.k6.js                                # 預設：2F、5 秒爬升到每秒 1000 人、維持 20 秒
k6 run -e PEAK=3000 -e FLOOR=1F loadtest/spike.k6.js        # 加大流量、搶 1F
k6 run -e STUDENTS=50 -e FLOOR=1F loadtest/spike.k6.js      # 少量學號重複下單，測每人 4 張上限
k6 run -e API_URL=http://localhost:8080 loadtest/spike.k6.js  # 經過 nginx（docker-compose.yml）

# 4. 核對資料並清除
bun run sale close && bun run reconcile
docker compose -f ../docker-compose.dev.yml down -v
```

| 參數 | 預設 | 說明 |
|---|---|---|
| `API_URL` | `http://localhost:3000` | 後端或 nginx 位址 |
| `FLOOR` | `2F` | 搶哪一層 |
| `PEAK` | `1000` | 尖峰每秒下單人數 |
| `RAMP` / `HOLD` | `5` / `20` | 爬升秒數 / 尖峰維持秒數 |
| `STUDENTS` | 不重複 | 學號數量；設小可測限購 |
| `POLLERS` | `500` | 同時刷剩餘票數的人數 |

看結果：

- **沒有超賣**：結束時印出的「庫存減少 N 張」必須等於總結裡的 `tickets_sold`，且 `reconcile` 沒有回報不一致。
- **門檻**：`order_latency` p95 < 1 秒、p99 < 2 秒，`stock_latency` p95 < 300 ms，非預期錯誤 < 1%。未通過時 k6 以非 0 結束並標示 ✗。
- **`order_results`**：會分別列出 `OK`、`SOLD_OUT`、`LIMIT_EXCEEDED` 等次數。`RETRY`、`NETWORK` 偏多表示 Postgres 或連線撐不住；出現 `RATE_LIMITED` 表示限流沒放寬。
- 壓測工具和伺服器跑在同一台時會互搶 CPU，正式數字請從另一台機器、對正式規格的環境測。
