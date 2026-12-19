-- Passo 5: + Pagamento (mensalidades adiantadas ou várias de uma vez, e pagamentos avulsos).
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez.

alter table pagamentos add column if not exists avulso boolean not null default false;
alter table pagamentos add column if not exists descricao text;
alter table pagamentos add column if not exists grupo uuid; -- várias mensalidades pagas de uma vez

-- Antes: um pagamento por contrato e mês. Agora isso vale só para as parcelas; avulsos podem repetir o mês.
do $$ declare r record; begin
  for r in select conname from pg_constraint
    where conrelid = 'public.pagamentos'::regclass and contype = 'u' loop
    execute format('alter table public.pagamentos drop constraint %I', r.conname);
  end loop;
end $$;
create unique index if not exists pagamentos_parcela_unica on pagamentos (contrato_id, referencia) where not avulso;

-- Notificações diárias: avulsos não contam como aluguel pago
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
    'contratos', coalesce((select json_agg(json_build_object('id', id, 'imovel_id', imovel_id, 'dia_vencimento', dia_vencimento, 'inicio', inicio, 'fim', fim))
                  from contratos where ativo and not coalesce(assinatura_pendente, false)), '[]'),
    'pagos', coalesce((select json_agg(contrato_id) from pagamentos where referencia = ref and not avulso), '[]')
  );
end $$;

notify pgrst, 'reload schema';

-- Conferência: deve mostrar 3
select count(*) from information_schema.columns
 where table_name = 'pagamentos' and column_name in ('avulso','descricao','grupo');
