-- Fiscalize ON: amostra de valores do módulo de fiscal.
-- Só leitura. Traz listas de valores possíveis, contagens, 1 checklist de exemplo
-- e o domínio das fotos. Não traz nomes de pessoas nem endereços.
-- Rodar no SQL Editor do Supabase → Export → Download CSV → salvar nesta pasta.

select json_build_object(
  'visitas_status',        (select json_agg(distinct status)       from "VISITAS"),
  'visitas_status_geral',  (select json_agg(distinct status_geral) from "VISITAS"),
  'visitas_tipo',          (select json_agg(distinct tipo)         from "VISITAS"),
  'itens_status',          (select json_agg(distinct status)       from "VISTORIA_ITENS"),
  'itens_nota',            (select json_agg(distinct nota)         from "VISTORIA_ITENS"),
  'pend_status',           (select json_agg(distinct status)       from "VISTORIA_PENDENCIAS"),
  'pend_prioridade',       (select json_agg(distinct prioridade)   from "VISTORIA_PENDENCIAS"),
  'relatorio_status',      (select json_agg(distinct status)       from "RELATORIOS_FISCAL"),
  'clientes_status',       (select json_agg(distinct status)       from "CLIENTES"),
  'perfis_usuarios',       (select json_agg(x) from (select perfil, nivel_acesso, count(*) qtd
                                                     from "USUARIOS" group by 1,2) x),
  'formato_checkin',       (select json_agg(checkin) from (select checkin from "VISITAS"
                                                     where coalesce(checkin,'') <> '' limit 3) x),
  'clientes_com_lat',      (select count(*) from "CLIENTES" where coalesce(lat,'') <> ''),
  'clientes_com_raio',     (select count(*) from "CLIENTES" where coalesce(raio_m,'') <> ''),
  'raios_usados',          (select json_agg(distinct raio_m) from "CLIENTES"),
  'checklist_exemplo',     (select blocos_json from "CHECKLIST_CLIENTE"
                            order by data_atualizacao desc limit 1),
  'fotos_onde',            (select json_agg(distinct substring(u from '^https?://[^/]+'))
                            from (select foto_url u from "VISTORIA_ITENS"
                                  union all select foto_fachada_url from "VISITAS"
                                  union all select foto_url from "VISTORIA_PENDENCIAS") f
                            where u like 'http%'),
  'config_chaves',         (select json_agg(chave) from "CONFIG")
) as amostra;
