-- 從舊系統（Firebase）匯入的訂單保留原本的票號（例如 TKU2026-000000），
-- 用來避免重複匯入，並讓後台可以用舊票號搜尋。新訂單為 null。
alter table orders add column legacy_pass_id text;
create unique index orders_legacy_pass_id_uniq on orders (legacy_pass_id) where legacy_pass_id is not null;
