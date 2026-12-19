-- Passo 4: notificações no celular/computador mesmo com o site fechado (web push).
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez sem problema.
-- No fim aparece um código: copie e cadastre no GitHub como segredo PUSH_TOKEN.

-- Aparelhos que ativaram as notificações
create table if not exists push_inscricoes (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  email text default (auth.jwt() ->> 'email'),
  criado_em timestamptz default now()
);
alter table push_inscricoes enable row level security;
grant select, insert, update, delete on push_inscricoes to authenticated;
drop policy if exists push_familia on push_inscricoes;
create policy push_familia on push_inscricoes for all to authenticated
  using (eh_permitido()) with check (eh_permitido());

-- Configuração do envio. Ninguém lê esta tabela direto pela API (RLS ligado e sem política):
-- só as funções abaixo.
create table if not exists push_config (
  id int primary key default 1 check (id = 1),
  token text not null,
  vapid_publica text,
  vapid_privada text
);
alter table push_config enable row level security;
revoke all on push_config from anon, authenticated;
insert into push_config (token)
  values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (id) do nothing;

-- Chave pública de envio (o site precisa dela para ativar as notificações)
create or replace function public.vapid_publica() returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_permitido() then raise exception 'negado'; end if;
  return (select vapid_publica from push_config where id = 1);
end $$;

-- O primeiro aparelho a ativar cria o par de chaves de envio; depois disso não muda mais.
create or replace function public.definir_vapid(pub text, priv text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not eh_permitido() then raise exception 'negado'; end if;
  update push_config set vapid_publica = pub, vapid_privada = priv
    where id = 1 and vapid_publica is null;
  return (select vapid_publica from push_config where id = 1);
end $$;

-- Usada só pelo envio automático diário (GitHub), com o código PUSH_TOKEN.
-- Devolve o mínimo: imóveis, contratos ativos, pagamentos do mês e os aparelhos.
create or replace function public.push_dados(t text) returns json
language plpgsql stable security definer set search_path = public as $$
declare cfg push_config; ref date;
begin
  select * into cfg from push_config where id = 1;
  if t is null or cfg.token is null or t <> cfg.token then raise exception 'negado'; end if;
  ref := date_trunc('month', now() at time zone 'America/Belem')::date;
  return json_build_object(
    'vapid_publica', cfg.vapid_publica,
    'vapid_privada', cfg.vapid_privada,
    'inscricoes', coalesce((select json_agg(json_build_object('endpoint', endpoint, 'keys', json_build_object('p256dh', p256dh, 'auth', auth))) from push_inscricoes), '[]'),
    'imoveis', coalesce((select json_agg(json_build_object('id', id, 'nome', nome)) from imoveis), '[]'),
    'contratos', coalesce((select json_agg(json_build_object('id', id, 'imovel_id', imovel_id, 'dia_vencimento', dia_vencimento, 'fim', fim))
                  from contratos where ativo and not coalesce(assinatura_pendente, false)), '[]'),
    'pagos', coalesce((select json_agg(contrato_id) from pagamentos where referencia = ref), '[]')
  );
end $$;

-- O envio apaga aparelhos que desinstalaram ou bloquearam as notificações.
create or replace function public.push_remover(t text, ep text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if t is null or t <> (select token from push_config where id = 1) then raise exception 'negado'; end if;
  delete from push_inscricoes where endpoint = ep;
end $$;

revoke all on function public.vapid_publica(), public.definir_vapid(text, text), public.push_dados(text), public.push_remover(text, text) from public;
grant execute on function public.vapid_publica(), public.definir_vapid(text, text) to authenticated;
grant execute on function public.push_dados(text), public.push_remover(text, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- Copie o código abaixo (coluna push_token) e cadastre no GitHub como segredo PUSH_TOKEN.
select token as push_token from push_config where id = 1;
