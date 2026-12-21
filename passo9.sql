-- Passo 9: categoria das saídas (aba Financeiro).
-- Rodar no SQL Editor do Supabase DEPOIS do passo8.sql. Pode rodar mais de uma vez.

alter table lancamentos add column if not exists categoria text;
alter table lancamentos drop constraint if exists lancamentos_categoria_check;
alter table lancamentos add constraint lancamentos_categoria_check
  check (categoria is null or categoria in ('Alimentação','Remédios','Transporte','Manutenção','Compras','Fixas','Taxas','Outros'));

-- saídas que vieram de uma fixa ficam na categoria Fixas
update lancamentos set categoria = 'Fixas' where fixa_id is not null and categoria is distinct from 'Fixas';

notify pgrst, 'reload schema';

-- Conferência: deve mostrar 1
select count(*) from information_schema.columns where table_name = 'lancamentos' and column_name = 'categoria';
