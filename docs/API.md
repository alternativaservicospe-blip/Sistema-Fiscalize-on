# API do módulo Fiscal — Fiscalize ON

Contrato da API que alimenta o Fiscalize ON. A especificação formal está em [`openapi.yaml`](openapi.yaml).
Este documento explica **como o sistema funciona**, **o que é copiado do sistema integrado** e **por que** cada regra existe.

> Base: `https://<fiscalize-on>/api/v1` · JSON · UTF-8 · datas em ISO 8601 com fuso (`2026-11-26T10:42:00-03:00`).

---

## 1. Visão geral

```
┌────────────────────────┐   sincronização (cópia)   ┌──────────────────────────┐
│   SISTEMA INTEGRADO    │ ────────────────────────► │   API FISCALIZE ON       │
│  (origem dos dados do  │   fiscais, locais (lat/   │  login próprio           │
│   fiscal, como é hoje) │   lng), vistorias, fotos, │  checklists por local    │
│                        │   ocorrências, histórico  │  check-in, laudo,        │
│  armazenamento de fotos│ ◄──────────────────────── │  aprovação, tempo real   │
└────────────────────────┘   fotos novas vão p/ lá   └────────────┬─────────────┘
                                                                  │
                                       ┌──────────────────────────┴──────────┐
                                       │  front Fiscalize ON                 │
                                       │  central (supervisor) · celular     │
                                       └─────────────────────────────────────┘
```

- A API **copia do sistema integrado** tudo o que o módulo de fiscal tem hoje: quem são os fiscais, os locais e suas coordenadas, o histórico de vistorias, as ocorrências e as fotos. O funcionamento é o mesmo de lá.
- O que é **novo** no Fiscalize ON e não existe lá: login próprio, checklist variável por local criado pelo supervisor, aprovação de laudo, tempo real.
- **Fotos** continuam no armazenamento que o sistema integrado já usa. A API guarda só a referência (URL/caminho) e envia as fotos novas para o mesmo lugar.

---

## 2. Quem usa

| Papel | Onde | O que faz |
| --- | --- | --- |
| **Fiscal** | celular, no local | vê o roteiro do dia, faz check-in, responde o checklist, tira fotos, conclui |
| **Supervisor / Gerente** | central | agenda vistorias, acompanha ao vivo, **cria os checklists**, **aprova os laudos**, trata ocorrências. Gerente tem as mesmas permissões |
| **Admin** | central | usuários e acessos, configurações, sincronização |

---

## 3. Ciclo de uma vistoria

```
 supervisor agenda ──► AGENDADA ──(1 h depois do previsto sem check-in)──► ATRASADA
                          │                                                   │
                          └──────────────── fiscal faz check-in ◄─────────────┘
                                                 │
                                                 ▼
                                            EM ANDAMENTO ── checklist do local + fotos
                                                 │
                                                 ▼  fiscal conclui (check-out)
                                             CONCLUÍDA ── cada NC vira uma OCORRÊNCIA
                                                 │
                               supervisor ou gerente revisa o laudo
                                     ┌───────────┴───────────┐
                                     ▼                       ▼
                                 APROVADA          REAVALIACAO_PENDENTE → o fiscal refaz
```

Situações que **já existem** no sistema integrado: `concluida`, `cancelada`, `reavaliacao_pendente`.
**Novas** no Fiscalize ON: `agendada`, `atrasada`, `andamento`, `aprovada`. Lá a visita só é gravada ao concluir, então agenda e acompanhamento ao vivo são novidade.
Tipos de visita (iguais aos de lá): `vistoria` e `ocorrencia`.

Cada passo gera um **evento** que a central recebe em tempo real (seção 9).

---

## 4. Sincronização com o sistema integrado

A sincronização é a parte que "copia de lá para cá". Ela roda **dentro da API**, num job agendado, e pode ser disparada pelo admin.

### O que é copiado

| Do sistema integrado | Vira no Fiscalize ON | Observação |
| --- | --- | --- |
| cadastro de fiscais | `Fiscal` | nome, matrícula, jornada, ativo/inativo |
| locais / condomínios | `Local` | nome, endereço, bairro, **latitude e longitude** |
| vistorias (agendadas e histórico) | `Vistoria` | inclusive as já feitas, para o histórico de 12 meses |
| check-ins já registrados | `Checkin` | hora, posição |
| checklist de condomínio e respostas | `ModeloChecklist` "Condomínio (importado)" + `Resposta` | preserva o histórico; vistorias novas usam o checklist do local |
| não conformidades / pendências | `Ocorrencia` | com status e prazo |
| fotos | `Evidencia` | **só a referência**, o arquivo fica onde está |

### Regras

1. **Toda entidade copiada guarda `idExterno`**, o id dela no sistema integrado. É assim que a sincronização sabe se cria ou atualiza, e nunca duplica.
2. **Direção: do sistema integrado para cá.** Cadastros (fiscais, locais) são sempre mestres lá: mudou lá, muda aqui na próxima sincronização. No Fiscalize ON eles são só leitura, exceto o raio e o checklist do local, que são daqui.
3. **Frequência:** cadastros a cada 15 min; vistorias e ocorrências a cada 5 min; disparo manual em `POST /sincronizacao/executar`.
4. **Incremental:** cada execução busca só o que mudou desde a última (`atualizadoEm > ultimaSincronizacao`).
5. Registros que somem lá ficam `ativo: false` aqui. Nada é apagado, para não perder histórico.
6. Cada execução fica registrada em `GET /sincronizacao/execucoes`: quantos criados, atualizados, com erro e quais.

> **A preencher com o sistema integrado:** de quais tabelas ou rotas de lá cada linha da tabela acima sai, e por qual meio a API lê esses dados (leitura direta no banco, API existente ou exportação). Ver seção 13.

---

## 5. Login (separado do sistema integrado)

- O Fiscalize ON tem **usuários próprios**: `POST /auth/login` → `{ accessToken, refreshToken, usuario }`. Enviar `Authorization: Bearer <token>`.
- Um usuário com papel `fiscal` é **vinculado** a um fiscal copiado do sistema integrado (`fiscalId`). Assim o login é separado, mas o fiscal é o mesmo de lá.
- O admin cria os usuários em `POST /usuarios`. Senha com hash (bcrypt/argon2); token de acesso curto (15 min) e refresh token (30 dias).
- `POST /auth/esqueci-senha` e `POST /auth/redefinir-senha` para recuperação.

| Papel | Pode |
| --- | --- |
| `fiscal` | ler **as próprias** vistorias; check-in, respostas, fotos, concluir |
| `supervisor` e `gerente` | tudo de leitura; agendar, reatribuir, cancelar; **criar e editar checklists**; **aprovar e devolver laudos**; tratar ocorrências; definir raio do local |
| `admin` | o mesmo que o supervisor, mais usuários, configurações e sincronização |

Um fiscal que tenta mexer na vistoria de outro recebe `403`.

---

## 6. Checklist variável por local (criado pelo supervisor)

No sistema integrado o checklist é de condomínio, guardado por cliente em `CHECKLIST_CLIENTE.blocos_json` (40 clientes têm um próprio). No Fiscalize ON **cada local tem o seu**, no **mesmo formato de blocos**:

| Tipo de bloco | Como o fiscal responde | Exemplo de lá |
| --- | --- | --- |
| `nota_0_10` | nota de 0 a 10 por item | 1. Equipe Operacional (uniforme, postura, pontualidade...) |
| `conforme` | ok / nok / na por item (tela mostra C / NC / NA) | 2. Portaria e Segurança, 3. Zeladoria e Conservação |
| `nao_conformidade` | seção livre: não conformidades e plano de ação | |
| `fotos` | evidências fotográficas | |
| `obs_gerais` | observações gerais e próximos passos | |

- O supervisor monta **modelos** pela própria tela: nome, blocos (título, tipo, cor) e itens. Cada item tem texto, gravidade padrão (alta/média/baixa), se exige foto quando for nok, se é **sensível** (não aparece no laudo do cliente) e se **avalia um colaborador** do posto.
- Um modelo pode ser usado por vários locais (ex.: "Supermercado" para todos os supermercados), e o supervisor escolhe o modelo de cada local em `PUT /locais/{id}/checklist`.
- **Versionamento:** editar um modelo em uso cria uma **nova versão**. Vistorias já feitas continuam mostrando a versão com que foram respondidas. A vistoria grava `versaoChecklist` no check-in.
- Modelo sem uso pode ser arquivado (nunca apagado se já tiver respostas).
- O checklist de condomínio do sistema integrado entra como o modelo **"Condomínio (importado)"**, já vinculado aos condomínios copiados.

| Método | Rota | Uso |
| --- | --- | --- |
| GET | `/checklists` | lista de modelos (`?ativo=true`) |
| GET | `/checklists/{id}` | modelo na versão atual (`?versao=` para uma antiga) |
| POST | `/checklists` | supervisor cria |
| PUT | `/checklists/{id}` | supervisor edita (gera nova versão se já estiver em uso) |
| POST | `/checklists/{id}/duplicar` | cria uma cópia para adaptar |
| POST | `/checklists/{id}/arquivar` | tira de uso |
| PUT | `/locais/{id}/checklist` | define o modelo do local |

---

## Checklist montado pelo supervisor

Cada supervisor (ou gerente) monta o checklist do **seu segmento** e envia para a **sua equipe**.

| Conceito | Como funciona |
| --- | --- |
| **Perfil** | cada pessoa entra escolhendo o próprio nome (sem senha no ambiente local). Fiscal vê o modo campo e "Meus checklists"; supervisão e central veem tudo |
| **Segmento** | tipo de estabelecimento: Indústria, Empresarial, Comércio, Supermercado, Lanchonete e restaurante, Hotel e resort, Condomínio, Escola, Clínica, Outro. Os locais copiados do sistema integrado são condomínios |
| **Equipe** | começa pelo que os clientes do sistema integrado ligam (`CLIENTES.supervisor_id → fiscal_id`); o supervisor inclui ou tira fiscais |
| **Montar** | grupos de itens com resposta C / NC / NA ou nota de 0 a 10, e as seções extras (não conformidades, fotos, observações). Editar gera nova versão |
| **Enviar** | o checklist passa a valer nos locais do supervisor naquele segmento (os dele e os sem supervisor atendidos pela equipe dele; nunca os de outro supervisor). É o que abre no QR Code desses locais |

Rotas: `GET /equipes`, `PUT /equipes/{supervisorId}`, `POST /checklists`, `PUT /checklists/{id}` (só os montados aqui; os importados são modelo para duplicar), `GET /checklists/{id}/alcance`, `POST /checklists/{id}/enviar`, `GET /envios`.

---

## QR Code por estabelecimento

Como no sistema integrado, o checklist pode ser aberto por QR Code. No Fiscalize ON isso vale para **qualquer estabelecimento** (condomínio, empresa, comércio...):

1. O supervisor cadastra o estabelecimento (`POST /locais`) e escolhe o checklist dele, ou usa um local já copiado do sistema integrado.
2. Cada local tem um QR Code com o endereço `/q/{localId}`, que pode ser impresso ou baixado na tela **Locais**.
3. O fiscal aponta a câmera do celular e abre o checklist **daquele local**:
   - se há vistoria aberta hoje ali, segue para ela (check-in ou checklist);
   - se não há, inicia uma na hora (`POST /vistorias`) e vai para o check-in.

O QR Code guarda só o endereço da página, nenhum dado. Quem abre continua passando pelo check-in com GPS (prova de presença).

---

## 7. Demais endpoints

### Sessão e usuários
| Método | Rota | Uso |
| --- | --- | --- |
| POST | `/auth/login` · `/auth/refresh` · `/auth/esqueci-senha` · `/auth/redefinir-senha` | sessão |
| GET | `/me` | usuário logado, papel, `fiscalId` |
| GET / POST | `/usuarios` | admin lista e cria |
| PATCH | `/usuarios/{id}` | admin altera papel, vínculo, desativa |

### Cadastros (copiados do sistema integrado, só leitura exceto o raio e o checklist)
| Método | Rota | Uso |
| --- | --- | --- |
| GET | `/locais` · `/locais/{id}` | locais |
| PATCH | `/locais/{id}` | supervisor define `raioM` |
| GET | `/locais/{id}/historico?ano=` | etiqueta de 12 meses |
| GET | `/fiscais` | equipe com status e jornada |
| GET | `/fiscais/{id}/roteiro?data=` | vistorias do dia em ordem |
| POST | `/fiscais/me/posicao` | celular envia posição (opcional, mapa ao vivo) |

### Vistorias
| Método | Rota | Uso |
| --- | --- | --- |
| GET | `/vistorias` | `?data=`, `?de=&ate=`, `?situacao=`, `?fiscalId=`, `?localId=`, paginação |
| GET | `/vistorias/{id}` | detalhe: check-in, checklist, respostas, evidências, ocorrências |
| POST | `/vistorias` | supervisor agenda |
| PATCH | `/vistorias/{id}` | supervisor reatribui ou reagenda (só `agendada`/`atrasada`) |
| POST | `/vistorias/{id}/cancelar` | supervisor, com motivo |
| POST | `/vistorias/{id}/checkin` | fiscal |
| PUT | `/vistorias/{id}/respostas` | fiscal (salva parcial, pode repetir) |
| POST | `/vistorias/{id}/evidencias` | fiscal envia foto |
| POST | `/vistorias/{id}/concluir` | fiscal (check-out) |
| POST | `/vistorias/{id}/aprovar` | **supervisor** |
| POST | `/vistorias/{id}/devolver` | **supervisor**, com motivo |

### Ocorrências, ao vivo, relatórios, configuração, sincronização
| Método | Rota | Uso |
| --- | --- | --- |
| GET / PATCH | `/ocorrencias`, `/ocorrencias/{id}` | lista e tratativa |
| GET | `/eventos?desde=` · `/eventos/stream` | linha do tempo e tempo real |
| GET | `/painel/resumo?data=` · `/relatorios/semanal` | números e gráficos |
| GET / PATCH | `/configuracoes` | admin: raio padrão, tolerância, prazos |
| POST | `/sincronizacao/executar` | admin dispara a cópia |
| GET | `/sincronizacao/execucoes` | histórico e erros da cópia |

---

## 8. Regras de negócio (o servidor decide, não o celular)

Valores configuráveis em `/configuracoes`:

| Configuração | Valor | Situação |
| --- | --- | --- |
| `toleranciaAtrasoMin` | **60** | confirmado |
| `raioPadraoM` | 50 | **provisório**. `CLIENTES.raio_m` existe lá mas está vazio em todos; vale até ser preenchido |
| `prazoOcorrenciaDias` | alta 1 · média 7 · baixa 14 | provisório, aceito por enquanto |
| `precisaoMaximaM` | 100 | provisório |
| `atrasoSincronizacaoMin` | 120 | provisório |

**Check-in**
1. O celular envia a **coordenada bruta** (`lat`, `lng`, `precisaoM`, `capturadoEm`). O servidor calcula a distância até a coordenada do local copiada do sistema integrado (Haversine). Nunca confiar numa distância vinda do cliente.
2. Raio usado: `local.raioM` se o supervisor definiu; senão `raioPadraoM`.
3. Fora do raio → check-in **aceito** com `foraDoRaio: true` e evento `fora_raio`. Quem decide é o supervisor, na aprovação.
4. `precisaoM > precisaoMaximaM` → aceito com `precisaoBaixa: true`.
5. Só o fiscal da vistoria, e só se `agendada` ou `atrasada`. Senão `409`.
6. Um fiscal tem **uma** vistoria `andamento` por vez. Senão `409` com o id da aberta.
7. Local sem coordenada no sistema integrado → check-in aceito com `semCoordenada: true` (não dá para medir).

**Checklist e conclusão**
8. No check-in, a vistoria grava o modelo e a versão do checklist do local.
9. Concluir exige todos os itens respondidos, `observacao` em cada NC e foto nos itens com `exigeFotoSeNC`. Senão `422` listando os itens.
10. Ao concluir, cria uma ocorrência por NC, com gravidade do item e prazo pela tabela acima.

**Aprovação (supervisor)**
11. Só vistorias `concluida` podem ser aprovadas ou devolvidas. Devolver exige motivo e muda a vistoria para `reavaliacao_pendente` (mesmo status do sistema integrado), para o mesmo fiscal refazer.
12. A tela de aprovação mostra os alertas da prova de presença (`foraDoRaio`, `precisaoBaixa`, `sincronizadoTarde`, `semCoordenada`).

**Situação automática**
13. Job a cada minuto: `agendada` → `atrasada` quando passa **1 hora** de `previstoEm` sem check-in. Gera evento `atrasada`.
14. Ocorrência com prazo vencido e não resolvida → `vencida: true` (calculado).

**Histórico do local (12 meses)**
15. `feita` = vistoria concluída no mês · `pendente` = mês corrente ainda sem · `vencida` = mês passado sem · `futura` = à frente. Usa também o histórico copiado do sistema integrado.

---

## 9. Tempo real

`GET /eventos/stream` (Server-Sent Events). Cada mensagem:

```
id: E1043
event: checkin
data: {"id":"E1043","em":"2026-11-26T10:42:00-03:00","tipo":"checkin","fiscalId":"F01","localId":"LOC-00458","vistoriaId":"VST-2611-007","detalhe":"a 12 m do ponto"}
```

Tipos: `checkin`, `fora_raio`, `concluida`, `aprovada`, `devolvida`, `atrasada`, `ocorrencia_aberta`, `ocorrencia_resolvida`, `posicao`.

- Ao reconectar, o navegador manda `Last-Event-ID` e recebe o que perdeu.
- Fallback: polling em `GET /eventos?desde=<último id>` a cada 10 s, no mesmo formato.

---

## 10. Fotos

- Ficam **no mesmo armazenamento que o sistema integrado usa hoje**.
- Fotos antigas: a sincronização copia só a referência para `Evidencia.url`.
- Fotos novas: o celular envia para `POST /vistorias/{id}/evidencias`; a API grava no armazenamento do sistema integrado e guarda a referência.
- Se o armazenamento de lá não for acessível pelo navegador, a API serve a foto por `GET /evidencias/{id}/arquivo`, sem expor o caminho interno.

---

## 11. Campo sem sinal

- Toda ação do fiscal aceita **`Idempotency-Key`** (UUID gerado no celular). Repetir devolve a mesma resposta, sem duplicar.
- O corpo traz **`capturadoEm`**, a hora real no celular. O servidor grava `capturadoEm` e `recebidoEm`. Se a diferença passar de `atrasoSincronizacaoMin`, marca `sincronizadoTarde: true`.

---

## 12. Erros

```json
{ "erro": "checklist_incompleto", "mensagem": "Faltam 2 itens.", "detalhes": { "itens": ["IT-07", "IT-09"] } }
```

| HTTP | Quando |
| --- | --- |
| 400 | corpo inválido |
| 401 | sem token / expirado |
| 403 | sem permissão ou vistoria de outro fiscal |
| 404 | não existe |
| 409 | transição inválida, ou tentativa de editar campo que vem do sistema integrado |
| 422 | regra de negócio (checklist incompleto, NC sem observação ou sem foto) |

---

## 13. O que ainda falta definir

1. **Mapa da cópia:** de quais tabelas ou rotas do sistema integrado sai cada item da seção 4, e se a API lê direto do banco de lá, por uma API existente ou por exportação.
2. **Raio do check-in:** usar 50 m até definir.
3. **Volta para o sistema integrado:** vistorias, laudos aprovados e ocorrências feitos no Fiscalize ON precisam ser gravados de volta lá? Hoje o contrato só copia de lá para cá.
4. **Armazenamento das fotos:** qual é (pasta no servidor, S3, outro) e como a API grava nele.
