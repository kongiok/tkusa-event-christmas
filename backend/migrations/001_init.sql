create table seats (
  label        text primary key,
  floor        text not null check (floor in ('1F', '2F')),
  row_no       integer not null,
  col_no       integer not null,
  sort_score   integer not null,
  is_sellable  boolean not null default true,
  unique (floor, row_no, col_no),
  unique (floor, sort_score)
);

create table orders (
  id             integer generated always as identity primary key,
  serial_no      text not null unique,
  student_id     char(9) not null,
  name           text not null,
  floor          text not null check (floor in ('1F', '2F')),
  verify_code    text not null,
  status         text not null default 'active'
                 check (status in ('active', 'checked_in', 'cancelled')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  checked_in_at  timestamptz
);

create index orders_student_id_idx on orders (student_id);
create index orders_created_at_idx on orders (created_at desc);

create table tickets (
  id          integer generated always as identity primary key,
  order_id    integer not null references orders (id),
  seat_label  text not null references seats (label),
  status      text not null default 'active' check (status in ('active', 'cancelled')),
  created_at  timestamptz not null default now()
);

create index tickets_order_id_idx on tickets (order_id);
-- 資料庫層再擋一次：同一個座位不能有兩張有效的票
create unique index tickets_active_seat_uniq on tickets (seat_label) where status = 'active';

create table admin_users (
  id             integer generated always as identity primary key,
  username       text not null unique,
  password_hash  text not null,
  created_at     timestamptz not null default now()
);

create table audit_logs (
  id          integer generated always as identity primary key,
  admin_id    integer references admin_users (id),
  action      text not null,
  order_id    integer references orders (id),
  before      jsonb,
  after       jsonb,
  created_at  timestamptz not null default now()
);

create index audit_logs_order_id_idx on audit_logs (order_id);
