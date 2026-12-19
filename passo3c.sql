-- Passo 3c: recibo assinado (arquivo enviado do computador)
-- (pode rodar de novo sem problema; não apaga nada)

-- 1) coluna que guarda onde está o arquivo do recibo assinado
alter table pagamentos add column if not exists recibo_assinado text;

-- 2) pasta privada "recibos" no Storage do Supabase (não é pública: só abre com login)
insert into storage.buckets (id, name, public)
values ('recibos', 'recibos', false)
on conflict (id) do nothing;

-- 3) só os usuários permitidos enviam e abrem os recibos
drop policy if exists recibos_familia on storage.objects;
create policy recibos_familia on storage.objects
  for all to authenticated
  using (bucket_id = 'recibos' and public.eh_permitido())
  with check (bucket_id = 'recibos' and public.eh_permitido());

-- Conferência: deve mostrar 1 | 1 | 1
select
  (select count(*) from information_schema.columns where table_schema='public' and table_name='pagamentos' and column_name='recibo_assinado') as coluna,
  (select count(*) from storage.buckets where id='recibos') as pasta,
  (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname='recibos_familia') as regra;
