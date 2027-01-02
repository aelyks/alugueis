-- Passo 11: saldo inicial da conta (o valor fica só no banco, nunca no código)
create table if not exists saldo_inicial (
  id int primary key default 1,
  data date not null,          -- saldo no fim deste dia; lançamentos até esta data já estão nele
  valor numeric(12,2) not null
);
alter table saldo_inicial enable row level security;
grant select, insert, update, delete on saldo_inicial to authenticated;
drop policy if exists acesso_familia on saldo_inicial;
create policy acesso_familia on saldo_inicial for all to authenticated using (eh_permitido()) with check (eh_permitido());
notify pgrst, 'reload schema';
