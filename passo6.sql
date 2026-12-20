-- Passo 6: Financeiro (entradas e saídas além dos aluguéis).
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez.
-- Os aluguéis e pagamentos avulsos já registrados em Recebimentos entram sozinhos como entradas;
-- esta tabela guarda o resto: despesas (manutenção, IPTU, contas...) e outras entradas.

create table if not exists lancamentos (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  tipo text not null check (tipo in ('entrada','saida')),
  descricao text not null,
  valor numeric(10,2) not null,
  imovel_id uuid references imoveis(id),
  criado_em timestamptz default now()
);
alter table lancamentos add column if not exists categoria text;
alter table lancamentos add column if not exists forma text;            -- PIX, Espécie, Cartão, Boleto...
alter table lancamentos add column if not exists observacao text;
alter table lancamentos add column if not exists comprovante text;      -- caminho do arquivo no armazenamento
alter table lancamentos add column if not exists registrado_por text default (auth.jwt() ->> 'email');
create index if not exists lancamentos_data on lancamentos (data);

alter table lancamentos enable row level security;
grant select, insert, update, delete on lancamentos to authenticated;
drop policy if exists acesso_familia on lancamentos;
create policy acesso_familia on lancamentos for all to authenticated
  using (eh_permitido()) with check (eh_permitido());

notify pgrst, 'reload schema';

-- Conferência: deve mostrar 5
select count(*) from information_schema.columns
 where table_name = 'lancamentos' and column_name in ('categoria','forma','observacao','comprovante','registrado_por');
