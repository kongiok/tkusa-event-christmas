#!/usr/bin/env bash
# 備份正式環境的 Postgres。在 repo 根目錄（docker-compose.yml 所在處）執行：
#   ops/backup.sh            備份到 ./backups，保留最近 14 天
#   KEEP_DAYS=30 ops/backup.sh
#
# 排程（每小時一次）：crontab -e 加入
#   0 * * * * cd /path/to/tkusa-event-christmas && ops/backup.sh >> backups/backup.log 2>&1
#
# 還原：
#   podman exec -i <postgres 容器> sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < backups/xxx.dump
#   podman exec <backend 容器> bun run preload     # 依 Postgres 重建 Redis（須在停售狀態）
#
# 支援 Docker 與 Podman：預設有 docker 就用 docker，否則用 podman；可用 ENGINE=podman 指定。
#
# 備份檔含個資，./backups 已被 .gitignore 排除；請另外複製一份到主機以外的地方。
# secrets/ 內的兩把金鑰也必須另外備份，否則還原後所有後台密碼與訂單查詢都會失效。
set -euo pipefail

cd "$(dirname "$0")/.."
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p backups
chmod 700 backups

ENGINE="${ENGINE:-$(command -v docker >/dev/null 2>&1 && echo docker || echo podman)}"
# 容器名稱：docker compose 為 tkusa-xmas-postgres-1，podman-compose 為 tkusa-xmas_postgres_1
PG="$($ENGINE ps --format '{{.Names}}' | grep -E "^${PROJECT:-tkusa-xmas}[-_]postgres[-_]" | head -1 || true)"
if [ -z "$PG" ]; then
  echo "$(date '+%F %T') backup FAILED: 找不到執行中的 postgres 容器（$ENGINE ps）" >&2
  exit 1
fi

file="backups/tkusa-$(date +%Y%m%d-%H%M%S).dump"
tmp="$file.partial"

$ENGINE exec "$PG" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$tmp"
# 確認備份檔可以被讀取，避免留下壞掉的備份
$ENGINE exec -i "$PG" pg_restore --list < "$tmp" > /dev/null
mv "$tmp" "$file"
chmod 600 "$file"

find backups -name 'tkusa-*.dump' -mtime +"$KEEP_DAYS" -delete
echo "$(date '+%F %T') backup ok: $file ($(du -h "$file" | cut -f1))"
