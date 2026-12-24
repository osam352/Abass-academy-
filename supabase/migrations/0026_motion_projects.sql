-- ABASS ACADEMY — جدول مشاريع استوديو الموشن (0026)
-- جدول جديد فقط: لا تعديل ولا حذف لأي جدول موجود.
-- الكود يعمل بدونه (fallback للتخزين المحلي)، فهو إضافة آمنة.
-- آمن لو اتنفذ أكثر من مرة.

create table if not exists public.motion_projects (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null references auth.users (id) on delete cascade,
    title text not null default 'مشروع',
    style text not null default 'cinematic',
    ratio text not null default '16:9',
    data jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists motion_projects_owner_idx
    on public.motion_projects (owner_id, updated_at desc);

alter table public.motion_projects enable row level security;

grant select, insert, update, delete on public.motion_projects to authenticated;

-- صاحب المشروع بس يشوفه، والمدير يشوف الكل
drop policy if exists motion_projects_select on public.motion_projects;
create policy motion_projects_select on public.motion_projects
    for select to authenticated
    using (owner_id = auth.uid() or private.is_admin());

-- الإنشاء للمعلم/المدير النشط فقط، وباسمه هو
drop policy if exists motion_projects_insert on public.motion_projects;
create policy motion_projects_insert on public.motion_projects
    for insert to authenticated
    with check (owner_id = auth.uid() and private.is_staff());

-- التعديل لصاحب المشروع أو المدير
drop policy if exists motion_projects_update on public.motion_projects;
create policy motion_projects_update on public.motion_projects
    for update to authenticated
    using (owner_id = auth.uid() or private.is_admin())
    with check (owner_id = auth.uid() or private.is_admin());

-- الحذف لصاحب المشروع أو المدير
drop policy if exists motion_projects_delete on public.motion_projects;
create policy motion_projects_delete on public.motion_projects
    for delete to authenticated
    using (owner_id = auth.uid() or private.is_admin());
