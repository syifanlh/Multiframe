create table if not exists public.packages (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique,
    name text not null,
    category text not null default '',
    price_label text not null default '',
    price_amount integer not null default 0 check (price_amount >= 0),
    summary text not null default '',
    description text not null default '',
    includes text[] not null default '{}',
    price_options jsonb not null default '[]'::jsonb,
    photos text[] not null default '{}',
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.packages enable row level security;

drop policy if exists "packages_public_read" on public.packages;
create policy "packages_public_read"
    on public.packages for select
    to anon, authenticated
    using (true);

drop policy if exists "packages_admin_manage" on public.packages;
create policy "packages_admin_manage"
    on public.packages for all
    to authenticated
    using ((auth.jwt() ->> 'email') = 'arsip@unida.gontor.ac.id')
    with check ((auth.jwt() ->> 'email') = 'arsip@unida.gontor.ac.id');

grant select on public.packages to anon, authenticated;
grant insert, update, delete on public.packages to authenticated;

insert into public.packages (
    slug, name, category, price_label, price_amount, summary, description,
    includes, price_options, photos, sort_order
) values
(
    'foto-3x4',
    'Foto 3x4',
    'Foto Identitas',
    'Rp 15.000',
    15000,
    'Foto ukuran 3x4 untuk kebutuhan dokumen dan identitas.',
    'Sesi foto potret dengan hasil yang cocok untuk dokumen, kartu identitas, dan keperluan resmi.',
    array['Berkas digital foto', '5 foto diedit', 'Cetak foto +Rp5.000'],
    '[{"label":"Paket 1 Foto","price":"Rp 10.000","price_amount":10000,"duration":"30 menit","capacity":"1 orang"},{"label":"Paket 20 Orang","price":"Rp 100.000","price_amount":100000,"duration":"30 menit","capacity":"20 orang / individu satu jepret"}]'::jsonb,
    array['foto/foto 3x4 1.jpg', 'foto/foto 3x4 3.JPG', 'foto/3x4 3.JPG'],
    1
),
(
    'foto-indoor',
    'Foto Indoor',
    'Sesi Foto Indoor',
    'Rp 15.000–50.000',
    15000,
    'Sesi foto di dalam studio dengan suasana yang nyaman.',
    'Pilih sesi foto indoor untuk potret personal maupun foto bersama dengan pilihan paket sesuai kebutuhan.',
    array['Sesi foto di studio', 'Arahan pose dari tim', 'Hasil foto sesuai paket', 'Berkas digital foto', '5 foto diedit', 'Cetak foto +Rp5.000'],
    '[{"label":"Foto Personal","price":"Rp 15.000","price_amount":15000,"duration":"30 menit","capacity":"1 orang"},{"label":"Foto Group","price":"Rp 50.000","price_amount":50000,"duration":"30 menit","capacity":"5 orang"}]'::jsonb,
    array['foto/foto group 3.jpg', 'foto/indoor-photo.jpg', 'foto/foto group 1.jpg'],
    2
),
(
    'foto-outdoor',
    'Foto Outdoor',
    'Sesi Foto Outdoor',
    'Rp 50.000',
    50000,
    'Abadikan momen dengan latar dan suasana luar ruangan.',
    'Sesi foto outdoor untuk potret personal maupun grup dengan suasana yang lebih terbuka.',
    array['Arahan pose dari tim', 'Hasil foto sesuai paket', 'Berkas digital foto', '5 foto diedit', 'Cetak foto +Rp5.000'],
    '[{"label":"Paket Outdoor","price":"Rp 50.000","price_amount":50000,"duration":"20 menit","capacity":"1 orang"}]'::jsonb,
    array['foto/outdoor group 1.jpg', 'foto/outdoor group 2.jpg', 'foto/outdoor group 3.jpg'],
    3
),
(
    'foto-strobist',
    'Foto Strobist',
    'Sesi Foto Strobist',
    'Rp 15.000',
    15000,
    'Sesi foto dengan pencahayaan strobist untuk hasil yang lebih dramatis.',
    'Gunakan layanan foto strobist untuk mendapatkan potret dengan pengaturan cahaya yang terarah.',
    array['Sesi foto di studio', 'Arahan pose dari tim', 'Hasil foto sesuai paket', 'Berkas digital foto', '5 foto diedit', 'Cetak foto +Rp5.000'],
    '[{"label":"Paket Strobist","price":"Rp 15.000","price_amount":15000,"duration":"30 menit","capacity":"1 orang"}]'::jsonb,
    array['foto/strobist 1.JPG', 'foto/strobist 2.jpg', 'foto/strobist 3.jpg'],
    4
),
(
    'foto-personal',
    'Foto Wisuda',
    'Sesi Foto Wisuda',
    'Rp 50.000',
    50000,
    'Sesi foto untuk mengabadikan momen wisuda.',
    'Pilih sesi foto wisuda untuk mendapatkan koleksi potret diri dan momen kelulusan yang berkesan.',
    array['Arahan pose dari tim', 'Hasil foto sesuai paket', 'Berkas digital foto', '5 foto diedit', 'Cetak foto +Rp5.000'],
    '[{"label":"Paket Wisuda","price":"Rp 50.000","price_amount":50000,"duration":"30 menit","capacity":"1 orang"}]'::jsonb,
    array['foto/outdoor 2.jpg', 'foto/outdoor 1.jpg', 'foto/outdoor 3.jpg'],
    5
)
on conflict (slug) do nothing;

update public.packages
set includes = array_remove(includes, 'Sesi foto di studio')
where slug = 'foto-outdoor';

update public.packages
set price_label = 'Rp 15.000–50.000',
price_options = jsonb_set(
    jsonb_set(
        jsonb_set(price_options, '{1,price}', '"Rp 50.000"'::jsonb),
        '{1,price_amount}', '50000'::jsonb
    ),
    '{1,capacity}', '"5 orang"'::jsonb
    )
where slug = 'foto-indoor';

update public.packages
set includes = array_remove(includes, 'Sesi foto di studio'),
    price_label = 'Rp 50.000',
    price_amount = 50000,
    price_options = jsonb_set(
        jsonb_set(price_options, '{0,price}', '"Rp 50.000"'::jsonb),
        '{0,price_amount}', '50000'::jsonb
    )
where slug = 'foto-personal';

do $$
begin
    if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'packages'
    ) then
        alter publication supabase_realtime add table public.packages;
    end if;
end
$$;
