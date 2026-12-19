-- Passo 3b: cadastro de inquilino com pessoa física/jurídica, RG e endereço em partes
-- (pode rodar de novo sem problema; não apaga nada)
alter table inquilinos
  add column if not exists tipo_pessoa text default 'PF',
  add column if not exists rg text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists bairro text,
  add column if not exists cidade text,
  add column if not exists uf text default 'PA',
  add column if not exists representante_nome text,
  add column if not exists representante_cpf text;

-- Conferência: deve mostrar 9
select count(*) as colunas_novas from information_schema.columns
where table_schema='public' and table_name='inquilinos'
  and column_name in ('tipo_pessoa','rg','logradouro','numero','bairro','cidade','uf','representante_nome','representante_cpf');
