# Mapeamento: sistema integrado → Fiscalize ON

Feito a partir da estrutura do banco (Supabase) exportada em `estrutura fiscalize on/` em 2026-11-30.
Só estrutura: nenhum dado foi lido. Itens marcados com **?** dependem das amostras da seção 6.

O banco tem 191 tabelas (RH, financeiro, frota, escalas...). As do fiscal são estas:

```
USUARIOS (fiscal, supervisor)
   │ fiscal_id / supervisor_id
   ▼
CLIENTES (condomínio: lat, lng, raio_m) ──── CHECKLIST_CLIENTE (blocos_json, 1 por cliente)
   │ cliente_id                                   │ define os itens
   ▼                                              ▼
VISITAS (check-in, check-out, GPS, nota, assinaturas) ──► VISTORIA_ITENS (resposta de cada item, foto)
   │ visita_id                                            │ gera_pendencia
   ├──► RELATORIOS_FISCAL (laudo: html, link público, resumo IA)
   └──► VISTORIA_PENDENCIAS (não conformidade, prioridade, resposta do cliente)

DIARIO_BORDO (dia do fiscal: veículo, km, postos visitados)
```

Observações gerais:
- **Não há chaves estrangeiras.** As ligações são por convenção de nome (`cliente_id`, `visita_id`, `fiscal_id`). A cópia precisa tratar ids que não batem.
- **Quase tudo é `text`**, inclusive datas, números e coordenadas. A cópia converte os tipos.
- Muitos campos de **Google Drive** (`foto_drive_id`, `drive_url_*`): as fotos e os laudos estão, pelo menos em parte, no Google Drive, não só no Supabase Storage.
- `OCORRENCIAS` **não** é do fiscal: é ocorrência de RH (falta, advertência, cobertura). A não conformidade do fiscal é `VISTORIA_PENDENCIAS`.

---

## 1. Fiscais e supervisores ← `USUARIOS`

| Fiscalize ON | Sistema integrado | Nota |
| --- | --- | --- |
| `Fiscal.idExterno` | `USUARIOS.id` | é o `fiscal_id` usado em `VISITAS` e `CLIENTES` |
| `nome` | `nome` | |
| `matricula` | `matricula` | |
| `ativo` | `ativo` | já é boolean |
| `posicao` | `ultima_lat`, `ultima_lng`, `ultimo_geolocalizacao` | última posição conhecida, **já existe** |
| quem é fiscal | `perfil` / `nivel_acesso` / `cargo` | **?** qual valor identifica fiscal e supervisor |
| foto | `foto_url` | |

O login do Fiscalize ON é separado (decisão tomada), então **`senha_hash` não é copiado**.

## 2. Locais ← `CLIENTES`

| Fiscalize ON | Sistema integrado | Nota |
| --- | --- | --- |
| `Local.idExterno` | `id` | |
| `nome` | `nome_fantasia` (ou `razao_social`) | |
| `endereco` | `logradouro`, `numero`, `complemento` | |
| `bairro` | `bairro` | também `municipio`, `uf`, `cep` |
| `lat`, `lng` | `lat`, `lng` | **já existe** |
| `raioM` | `raio_m` | a coluna existe, mas está **vazia em todos** (ver seção 9) |
| fiscal responsável | `fiscal_id`, `fiscal_nome` | **novo no contrato**: cada cliente tem um fiscal fixo |
| supervisor responsável | `supervisor_id`, `supervisor_nome` | **novo no contrato** |
| `ativo` | `status` | **?** valores |
| `tipo` | `tipo_cadastro` / `perfil_parceiro` | **?** |
| observações para o fiscal | `particularidades` | útil mostrar no celular antes do check-in |
| contato do síndico | `administradora*`, `sindico_usuario_id` | o síndico tem usuário (portal do cliente) |

`POSTOS` também tem `lat`, `lng` e `raio_m`, mas a visita é por **cliente**, não por posto. **?** Confirmar se o fiscal faz check-in no cliente ou em cada posto.

Não copiar: dados fiscais/financeiros (`inscricao_*`, `valor_honorarios`, `senha` etc.).

## 3. Checklist ← `CHECKLIST_CLIENTE`

| Fiscalize ON | Sistema integrado |
| --- | --- |
| `ModeloChecklist` (um por cliente) | uma linha por `cliente_id` |
| grupos e itens | `blocos_json` (**?** formato) |
| `atualizadoPor`, `atualizadoEm` | `atualizado_por`, `data_atualizacao` |

**Descoberta importante:** lá o checklist **já é por cliente** (40 dos 177 clientes têm um próprio). Os demais provavelmente usam um padrão de condomínio (**?** onde está, talvez em `CONFIG`). O modelo do Fiscalize ON (modelo reutilizável + versão + escolha por local) cobre isso: cada `CHECKLIST_CLIENTE` vira um modelo ligado àquele local, e o padrão vira o modelo "Condomínio".

## 4. Vistorias ← `VISITAS`

| Fiscalize ON | Sistema integrado | Nota |
| --- | --- | --- |
| `Vistoria.idExterno` | `id` | |
| `localId` | `cliente_id` | |
| `fiscalId` | `fiscal_id` | |
| `tipo` | `tipo` | **?** valores |
| `situacao` | `status`, `status_geral` | **?** valores |
| `checkin.capturadoEm` | `checkin` | **?** formato da data |
| `checkin.lat/lng` | `lat_checkin`, `lng_checkin` | |
| `checkin.distanciaM` | `distancia_checkin_m` | **já calculado lá** |
| `checkin.foraDoRaio` | `dentro_perimetro_checkin` (invertido) | |
| `checkin.fotoId` | `foto_fachada_url` | **foto da fachada no check-in já existe** |
| `checkoutEm` | `checkout` | |
| **novo:** check-out com GPS | `lat_checkout`, `lng_checkout`, `distancia_checkout_m`, `dentro_perimetro` | lá o check-out também é verificado |
| `pendencias` | `itens_nok`, `pendencias_abertas` | |
| **novo:** nota | `nota_geral`, `nota_fiscal` | a vistoria tem nota |
| **novo:** contagem | `total_itens`, `itens_ok`, `itens_nok`, `itens_pendentes` | |
| **novo:** assinatura do cliente | `assinatura_url`, `assinatura_nome`, `assinatura_cargo`, `assinatura_data` | |
| **novo:** assinatura do fiscal | `assinatura_fiscal_*` | |
| observação geral | `observacoes_finais` | |
| evidências | `fotos_evidencia_json` | **?** formato |
| **novo:** próxima visita | `proxima_visita` | |
| laudo | `relatorio_id`, `relatorio_url_*` | |

**Agendamento:** `VISITAS` não tem "horário previsto". **?** A agenda do fiscal pode estar em `AGENDA` (`origem`/`origem_ref`), em `ROTAS_SALVAS` (vazia hoje), em `DIARIO_BORDO.postos_json` ou só em `proxima_visita`.

## 5. Respostas do checklist ← `VISTORIA_ITENS`

| Fiscalize ON | Sistema integrado | Nota |
| --- | --- | --- |
| `Resposta.itemId` | `item_id` (+ `item_label`) | |
| grupo | `bloco`, `bloco_titulo` | |
| `resultado` C/NC/NA | `status` | **?** valores |
| **novo:** nota por item | `nota` | |
| `observacao` | `observacao` | |
| foto | `foto_url`, `foto_drive_id` | |
| gera ocorrência | `gera_pendencia`, `pendencia_id` | |
| **novo:** sensível | `sensivel` | item que não aparece para o cliente |
| **novo:** colaborador avaliado | `funcionario_matricula`, `funcionario_nome`, `funcionario_cargo` | o fiscal avalia o funcionário do posto |

## 6. Ocorrências ← `VISTORIA_PENDENCIAS`

| Fiscalize ON | Sistema integrado | Nota |
| --- | --- | --- |
| `Ocorrencia.idExterno` | `id` | |
| `vistoriaId` | `visita_origem_id` | |
| `localId` | `cliente_id` | |
| `item`, grupo | `item_label`, `bloco` | |
| `titulo` / descrição | `descricao` | |
| `gravidade` | `prioridade` | **?** valores |
| `status` | `status` | **?** valores |
| `abertaEm` | `data_abertura` | |
| `prazo` | `agendamento_retorno` | lá o "prazo" é o **retorno agendado** |
| `resolvidaEm` | `data_resolucao`, `visita_resolucao_id` | resolvida **numa visita de retorno** |
| foto | `foto_url`, `foto_drive_id` | |
| **novo:** resposta do cliente | `resposta_cliente*`, `cliente_marcou_resolvido`, `assumida_pelo_cliente` | o síndico responde pelo portal |
| **novo:** lembretes | `notif_36h`, `notif_24h`, `notif_2h`, `notif_1h` | avisos antes do retorno |

## 7. Laudo ← `RELATORIOS_FISCAL`

Lá o laudo já é gerado em **duas versões** (cliente e operacional), com resumo por IA e **link público com validade** para o cliente (`token_publico`, `link_expira_em`, `link_aberturas`). `status`, `data_envio`: **?** valores. A aprovação pelo supervisor do Fiscalize ON entra antes do envio ao cliente.

## 8. Fotos

Confirmado pela listagem do Storage (2026-11-30):

| Onde | Arquivos | Uso |
| --- | --- | --- |
| Supabase Storage → balde **`anexos`** → pasta **`vistorias/`** | 11.749 | **fotos das vistorias** (em uso hoje, último envio em 30/11) |
| `anexos/relatorios-vistoria/` | 1 | laudo congelado (`html_congelado_path`), pouco usado |
| `anexos/diarios/` | 29 | anexos do diário de bordo |
| Google Drive | ? | `foto_drive_id`, `drive_url_*`: provavelmente registros antigos, de antes do Storage (jun/2026) |

Para o Fiscalize ON:
- **Ler** as fotos: a URL pública do Supabase (`.../storage/v1/object/public/anexos/vistorias/...`) já serve, sem copiar arquivo.
- **Gravar** fotos novas: no mesmo balde e pasta (`anexos/vistorias/`), como o sistema integrado faz.
- O balde `anexos` é **público**: qualquer pessoa com o link abre a foto, sem login. Ver alerta abaixo.

### Alerta de segurança (fora do escopo do fiscal, mas importante)

O mesmo balde público `anexos` guarda **`colab_holerites/` (5.760 arquivos)**, `funcionarios/`, `docs_assinatura/`, `contratos/`, `juridico/` e `prestacao_contas/`. Holerites e documentos de funcionários acessíveis por link, sem login, expõem dados pessoais e salariais (LGPD). Recomendação para quem mantém o sistema integrado: mover esses arquivos para um balde privado e servir por URL assinada com validade.

---

## 9. Valores confirmados pela amostra (2026-11-30)

| Campo | Valores lá | No Fiscalize ON |
| --- | --- | --- |
| `USUARIOS.perfil` | `Fiscal` (4), `Supervisor` (6), `Gerente` (2), `SINDICO` (175), `COLABORADOR` (777), outros setores | fiscal = `Fiscal`; supervisor = `Supervisor` (**?** `Gerente` também aprova?) |
| `VISITAS.status` | `concluida`, `cancelada`, `reavaliacao_pendente` | **não existe `agendada` nem `andamento`**: lá a visita só é gravada ao concluir. **?** `reavaliacao_pendente` ≈ devolvida |
| `VISITAS.status_geral` | `tudo_conforme`, `atencao`, vazio | resumo do resultado |
| `VISITAS.tipo` | `vistoria`, `ocorrencia` | substitui rotina/retorno/denúncia |
| `VISITAS.checkin` | texto `dd/MM/aaaa HH:mm` (ex.: `08/07/2026 16:01`), sem fuso | converter assumindo America/Sao_Paulo |
| `VISTORIA_ITENS.status` | `ok`, `nok`, `na`, `pendente` | C, NC, NA, sem resposta |
| `VISTORIA_ITENS.nota` | **texto livre** (anotação), não número | é a observação do item. Há lixo de teste (`[p[po[`) a filtrar |
| `VISTORIA_PENDENCIAS.status` | `aberta`, `em_andamento`, `resolvida` | aberta, tratativa, resolvida |
| `VISTORIA_PENDENCIAS.prioridade` | `alta`, `media`, `baixa`, `normal` | `normal` → média (**?**) |
| `RELATORIOS_FISCAL.status` | `gerado`, `pronto_para_envio` | |
| `CLIENTES.status` | `Ativo`, `Inativo` | `ativo` |
| `CLIENTES.lat/lng` | preenchido em **109 de 177** | 68 clientes sem coordenada: check-in sem medição |
| `CLIENTES.raio_m` | **vazio em todos** | a coluna existe, mas nunca foi preenchida. Usar o raio padrão |
| fotos (todas as colunas `*_url`) | um único domínio: o projeto Supabase | tudo no Storage; Drive só em ids antigos |

### Formato do checklist (`CHECKLIST_CLIENTE.blocos_json`)

```json
[
  { "id": "equipe", "titulo": "1. Equipe Operacional", "emoji": "🦺", "cor": "#1565C0",
    "tipo": "nota_0_10", "obs_label": "Observações da equipe",
    "itens": [ { "id": "uniforme", "label": "Uniforme completo" }, ... ] },
  { "id": "portaria",  "titulo": "2. Portaria e Segurança",    "tipo": "conforme", "itens": [...] },
  { "id": "zeladoria", "titulo": "3. Zeladoria e Conservação", "tipo": "conforme", "itens": [...] },
  { "id": "nao_conformidade", "titulo": "Não Conformidades e Plano de Ação", "tipo": "nao_conformidade" },
  { "id": "fotos",      "titulo": "Evidências Fotográficas",              "tipo": "fotos" },
  { "id": "obs_gerais", "titulo": "Observações Gerais e Próximos Passos", "tipo": "obs_gerais" }
]
```

Tipos de bloco: `nota_0_10` (cada item recebe nota de 0 a 10), `conforme` (ok/nok/na), e três seções especiais (`nao_conformidade`, `fotos`, `obs_gerais`). O modelo de checklist do Fiscalize ON precisa ter **tipo por grupo** e aceitar nota 0–10.

**Confirmado pelos dados puxados (30/11):** na prática, os itens dos blocos `nota_0_10` também são respondidos com `ok`/`nok`/`na` (10.458 itens, nenhum com nota numérica). **Não existe nota 0–10 por item gravada**; só `VISITAS.nota_geral` (0 a 10, uma por visita). Registros antigos gravavam o título do bloco ("1. Equipe Operacional") no lugar do id, e o conversor normaliza isso.

## 10. Dados puxados (30/11/2026, 22/06 → 30/11)

181 clientes (72 sem coordenada), 52 checklists próprios, 1.126 visitas, 32.729 respostas, 9.185 fotos de evidência, 585 pendências, 977 laudos.

- **Supervisores também fazem vistoria** (~240 visitas). No Fiscalize ON, "fiscal" = quem vai a campo, de qualquer perfil.
- Visitas de **contas de teste** no banco de produção: "FISCAL DE DEMONSTRAÇÃO [FICTÍCIO]" (9), "Allyson TI", "ANDREY DEV IA", "Administrador". Ficam marcadas como `foraDoCadastro`.

### Alerta: chaves de API em `CONFIG`

A tabela `CONFIG` guarda segredos (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `QUESTOR_ZEN_SENHA`, `QUESTOR_ZEN_TOKEN` etc.). Só os nomes foram lidos. Se o RLS dessa tabela permitir leitura pela chave pública (anon) do Supabase, essas chaves ficam expostas. Vale conferir. O Fiscalize ON **não deve copiar** `CONFIG`.

## O que isso muda no contrato da API

1. **Raio:** a coluna `CLIENTES.raio_m` existe, mas está vazia em todos. Vale o raio padrão (configurável) até alguém preencher.
2. Local ganha **fiscal e supervisor responsáveis**.
3. Vistoria ganha **check-out com GPS**, **nota**, **assinaturas** (cliente e fiscal), **próxima visita** e **foto da fachada** no check-in.
4. Resposta do checklist ganha **nota**, **sensível** e **colaborador avaliado**.
5. Ocorrência: **prazo = retorno agendado**, resolução numa visita de retorno, **resposta do cliente**.
6. Laudo em duas versões, com link público para o cliente.
7. O fluxo existente tem **portal do síndico**, que o Fiscalize ON ainda não previa.
