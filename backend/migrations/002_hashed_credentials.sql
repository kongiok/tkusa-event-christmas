-- 改用雜湊驗證：
--   後台：學號＋密碼（Argon2id，先以伺服器密鑰做 HMAC）
--   訂單查詢：學號＋序號＋驗證碼（HMAC-SHA256），不再保存驗證碼明文
-- 舊資料一律作廢。執行後請在停售狀態下執行 bun run preload，讓 Redis 依 Postgres 重建。

-- ---- 訂單 ----

update tickets set status = 'cancelled' where status = 'active';
update orders set status = 'cancelled', updated_at = now() where status <> 'cancelled';

-- 領票與入場分開記錄；status 只保留有效 / 取消
alter table orders drop constraint orders_status_check;
alter table orders add constraint orders_status_check check (status in ('active', 'cancelled'));
alter table orders add column claimed_at timestamptz;

alter table orders drop column verify_code;
alter table orders add column lookup_hash text;
create unique index orders_lookup_hash_uniq on orders (lookup_hash);
-- 作廢的舊訂單沒有雜湊；之後新增的訂單一定要有
alter table orders add constraint orders_lookup_hash_required check (lookup_hash is not null or status = 'cancelled');

-- ---- 後台帳號：改以學號登入，舊帳號全部刪除後重建 ----

update audit_logs set admin_id = null;
delete from admin_users;
alter table admin_users drop column username;
alter table admin_users add column student_id char(9) not null unique;
