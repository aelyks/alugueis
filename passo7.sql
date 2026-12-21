-- Passo 7: dados do locador (um cadastro só) e detalhes dos imóveis para o contrato.
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez.
-- Depois preencha pelo site: menu do usuário > Dados do locador (uma vez só); e Editar imóvel (descrição e unidade consumidora).
-- Rode ANTES de usar o site novo: sem ele, enviar contrato assinado dá erro.

create table if not exists locador (
  id int primary key default 1 check (id = 1),
  nome text, nacionalidade text default 'brasileiro', estado_civil text, rg text, cpf text, endereco text,
  curatela boolean not null default false,
  curador_nome text, curador_nacionalidade text default 'brasileiro', curador_estado_civil text, curador_rg text, curador_cpf text,
  curatela_termo text default 'Termo de Curatela Provisória', curatela_vara text, curatela_processo text,
  pix text
);
alter table locador enable row level security;
grant select, insert, update on locador to authenticated;
drop policy if exists locador_familia on locador;
create policy locador_familia on locador for all to authenticated using (eh_permitido()) with check (eh_permitido());

alter table imoveis add column if not exists descricao text;
alter table imoveis add column if not exists unidade_consumidora text;

notify pgrst, 'reload schema';

-- Conferência: deve mostrar 1 | 2
select (select count(*) from information_schema.tables where table_name = 'locador') as locador,
       (select count(*) from information_schema.columns where table_name = 'imoveis' and column_name in ('descricao','unidade_consumidora')) as imoveis;

-- Aviso para registrar a nova unidade consumidora quando um contrato novo fica ativo
alter table contratos add column if not exists uc_pendente boolean not null default false;
notify pgrst, 'reload schema';
