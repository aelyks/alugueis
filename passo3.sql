-- Passo 3: campos para recibos e contratos (pode rodar de novo sem problema)
alter table imoveis
  add column if not exists cidade text default 'Ananindeua',
  add column if not exists uf text default 'PA',
  add column if not exists locador_nome text,
  add column if not exists locador_cpf text,
  add column if not exists locador_nacionalidade text default 'brasileiro',
  add column if not exists locador_endereco text,
  add column if not exists locador_cep text;

alter table inquilinos
  add column if not exists nacionalidade text default 'brasileiro',
  add column if not exists cep text;

alter table pagamentos
  add column if not exists valor_dinheiro numeric(10,2) default 0,
  add column if not exists valor_pix numeric(10,2) default 0,
  add column if not exists observacao text;

-- Conferência
select count(*) as colunas_novas from information_schema.columns
where table_schema='public' and column_name in ('locador_nome','valor_pix','nacionalidade');
