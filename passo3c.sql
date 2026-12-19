-- Passo 3c: comprovantes de pagamento e contratos assinados (arquivos enviados do computador)
-- (pode rodar de novo sem problema; não apaga nada)

-- 1) pagamentos: onde está o comprovante (recibo assinado) e quantas vias o recibo tem
alter table pagamentos add column if not exists recibo_assinado text;
alter table pagamentos add column if not exists recibo_vias smallint default 2;

-- 2) contratos: novo contrato fica "aguardando assinaturas" até o arquivo assinado ser enviado
--    (os contratos que já existem continuam ativos normalmente)
alter table contratos add column if not exists assinatura_pendente boolean not null default false;
alter table contratos add column if not exists contrato_assinado text;

-- 3) pasta privada "documentos" no Storage do Supabase (não é pública: só abre com login)
insert into storage.buckets (id, name, public)
values ('documentos', 'documentos', false)
on conflict (id) do nothing;

-- 4) só os usuários permitidos enviam e abrem os arquivos
drop policy if exists documentos_familia on storage.objects;
create policy documentos_familia on storage.objects
  for all to authenticated
  using (bucket_id = 'documentos' and public.eh_permitido())
  with check (bucket_id = 'documentos' and public.eh_permitido());

-- Conferência: deve mostrar 4 | 1 | 1
select
  (select count(*) from information_schema.columns where table_schema='public'
     and ((table_name='pagamentos' and column_name in ('recibo_assinado','recibo_vias'))
       or (table_name='contratos' and column_name in ('assinatura_pendente','contrato_assinado')))) as colunas,
  (select count(*) from storage.buckets where id='documentos') as pasta,
  (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname='documentos_familia') as regra;
