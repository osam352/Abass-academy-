-- app_tasks: مهام تُكتب من تطبيق خارجي (OSAMA AI) وتُقرأ/تُنفَّذ من المنصة.
-- الوصول كله من السيرفر بمفتاح الخدمة؛ RLS مقفول بلا أي سياسة.

create table if not exists app_tasks (
    id uuid primary key default gen_random_uuid(),
    title text not null check (char_length(title) between 1 and 300),
    note text not null default '',
    due_date date,
    assignee text not null default 'main',
    status text not null default 'open' check (status in ('open', 'in_progress', 'done', 'canceled')),
    source text not null default 'osama-ai',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists app_tasks_status_idx on app_tasks (status, created_at desc);

alter table app_tasks enable row level security;
revoke all on app_tasks from anon, authenticated;

create or replace function app_tasks_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists app_tasks_touch on app_tasks;
create trigger app_tasks_touch before update on app_tasks
for each row execute function app_tasks_touch_updated_at();
