-- Organizador de aluguéis: estrutura do banco (Supabase / PostgreSQL)
-- Rascunho do passo 2. Rodar no SQL Editor do Supabase.

-- Quem pode entrar (só os e-mails listados aqui veem os dados)
create table if not exists usuarios_permitidos (
  email text primary key,
  nome  text not null,
  whatsapp text
);

create or replace function public.eh_permitido() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from usuarios_permitidos where email = auth.jwt() ->> 'email');
$$;

create table if not exists imoveis (
  id uuid primary key default gen_random_uuid(),
  nome text not null,                       -- ex.: Apto A, Loja 1
  tipo text not null check (tipo in ('apartamento','loja')),
  endereco text,
  cep text,
  ordem int default 0,
  criado_em timestamptz default now()
);

create table if not exists inquilinos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cpf_cnpj text,
  telefone text,
  email text,
  endereco text,
  observacoes text,
  criado_em timestamptz default now()
);

create table if not exists contratos (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null references imoveis(id),
  inquilino_id uuid not null references inquilinos(id),
  inicio date not null,
  fim date not null,
  valor numeric(10,2) not null,
  dia_vencimento int not null check (dia_vencimento between 1 and 31),
  ativo boolean default true,
  criado_em timestamptz default now()
);

-- Passo 3: pagamentos e recibos
create table if not exists pagamentos (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references contratos(id),
  referencia date not null,                 -- mês de referência (dia 1)
  pago_em date not null,
  valor numeric(10,2) not null,
  forma text,                               -- PIX, espécie
  registrado_por text default (auth.jwt() ->> 'email'),
  criado_em timestamptz default now(),
  unique (contrato_id, referencia)
);

-- Passo 4: entradas e saídas
create table if not exists lancamentos (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  tipo text not null check (tipo in ('entrada','saida')),
  descricao text not null,
  valor numeric(10,2) not null,
  imovel_id uuid references imoveis(id),
  criado_em timestamptz default now()
);

-- Acesso pela API só para quem fez login (o RLS abaixo filtra quem é permitido)
grant usage on schema public to authenticated;
grant select, insert, update, delete on usuarios_permitidos, imoveis, inquilinos, contratos, pagamentos, lancamentos to authenticated;
grant execute on function public.eh_permitido() to authenticated;

-- Segurança: todas as tabelas fechadas, só usuários permitidos leem e escrevem
do $$ declare t text; begin
  foreach t in array array['usuarios_permitidos','imoveis','inquilinos','contratos','pagamentos','lancamentos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists acesso_familia on %I', t);
    execute format('create policy acesso_familia on %I for all to authenticated using (eh_permitido()) with check (eh_permitido())', t);
  end loop;
end $$;

-- ============================================================
-- Dados iniciais (pode rodar de novo sem duplicar)
-- Troque os e-mails pelos de vocês
-- ============================================================
insert into usuarios_permitidos (email, nome) values
  ('SEU_EMAIL@exemplo.com', 'Alexandre'),
  ('EMAIL_DA_IRMA@exemplo.com', 'Irmã'),
  ('EMAIL_DA_MAE@exemplo.com', 'Mãe')
on conflict (email) do update set nome = excluded.nome;
-- remove e-mails de exemplo que ainda não foram trocados
delete from usuarios_permitidos where email like '%@exemplo.com';

insert into imoveis (nome, tipo, ordem)
select v.nome, v.tipo, v.ordem from (values
  ('Apto A','apartamento',1), ('Apto B','apartamento',2), ('Apto C','apartamento',3),
  ('Loja 1','loja',1), ('Loja 2','loja',2), ('Loja 3','loja',3), ('Loja 4','loja',4)
) as v(nome, tipo, ordem)
where not exists (select 1 from imoveis i where i.nome = v.nome);

-- Conferência: deve mostrar os 3 e-mails e 7 imóveis
select (select string_agg(email, ', ') from usuarios_permitidos) as usuarios,
       (select count(*) from imoveis) as imoveis;
