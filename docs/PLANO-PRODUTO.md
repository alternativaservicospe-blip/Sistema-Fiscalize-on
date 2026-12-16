# Fiscalize ON — o que já existe e plano por fases

Análise de 03/12/2026, frente à [especificação do produto](ESPECIFICACAO-PRODUTO.md).

## Stack atual
- Frontend: React 19 + TypeScript + Vite, react-router, react-three-fiber (painel 3D), CSS próprio (sem Tailwind).
- "Backend": API simulada como plugin do Vite (`scripts/api-simulada.mjs`, rotas `/api/v1`), contrato em `docs/openapi.yaml`.
- Dados: cópia somente leitura do sistema integrado (Supabase, `npm run puxar`) em `dados-sistema-integrado/`; o que o Fiscalize ON cria fica em `fiscalize-local/alteracoes.json`.
- **Não há banco de dados, sessão nem testes automatizados.**

## Já existe (protótipo funcional)
| Área da especificação | Situação hoje |
|---|---|
| Perfis | fiscal, supervisor, gerente, administrador (do sistema integrado) + gestor, gerente e autônomo cadastrados no Fiscalize ON. Falta superadministrador. |
| Autenticação | e-mail e senha com hash scrypt, senha provisória e primeiro acesso. **Sem sessão/token**: o perfil fica no navegador e a API não confere quem chama. |
| Organização | uma empresa por ambiente (nome, CNPJ/CPF, segmentos, tipo empresa/autônomo). Sem departamentos, sem várias organizações, sem isolamento. |
| Equipes | equipe por supervisor/gestor (fiscais + segmentos). |
| Locais | cadastro com segmento, endereço, raio do check-in e QR Code. Faltam cidade/UF/CEP, responsável, documento, fotos, status. |
| Modelos (checklists) | construtor com grupos, itens C/NC/NA e nota 0–10, blocos (fotos, observações), versão e envio por segmento. Faltam os tipos de campo da seção 3.7, regras e critérios. |
| Fiscalizações (vistorias) | agendada, em andamento, concluída, atrasada, reavaliação, aprovada, cancelada; criação manual; aprovação/devolução pela gestão. Faltam OS, prioridade, aceite e a máquina de estados completa. |
| Campo | check-in por geocerca, checklist, observação obrigatória em NC, rascunho local, progresso ao vivo, comprovante. Faltam evidências reais (upload) e assinatura. |
| Ocorrências | tela de ocorrências a partir das não conformidades. Falta ciclo de vida próprio completo. |
| Agenda, relatórios, ao vivo | agenda, relatórios com gráficos, painel 3D por estabelecimento. Faltam exportação PDF/Excel, recorrência e mapa geográfico real. |
| Autônomo | conta, segmentos, fiscais, estabelecimentos, checklists, ir a campo. Faltam clientes, serviços, financeiro e links seguros. |

## Problemas estruturais a resolver primeiro
1. **Sem banco**: tudo num JSON. Não dá para ter várias organizações, auditoria ou isolamento.
2. **Sem autorização no backend**: qualquer chamada à API faz tudo; o perfil só existe no navegador.
3. **API dentro do Vite**: funciona para teste, mas não é um servidor de produção.
4. Arquivos grandes (`api-simulada.mjs`, `base.ts`, páginas de 500+ linhas) e nenhum teste.

## Plano
**Fase 1 — Fundação** (pré-requisito de tudo)
- Banco PostgreSQL com migrações e as tabelas de base: organizations, users, user_profiles, roles, permissions, teams, team_members, audit_logs.
- Servidor de API próprio (Node + TypeScript, monólito modular), mantendo o contrato `/api/v1` que o frontend já usa.
- Sessão segura, RBAC e isolamento por organização validados no servidor; superadministrador.
- Importar o sistema integrado continua somente leitura.
- Testes da autenticação e das permissões.

**Fases 2 a 11**: seguem a ordem da especificação, migrando cada tela atual para o banco no lugar de reescrevê-la.

## Decisão do usuário (03/12/2026)
Banco fica para depois. Por agora, tudo o que der com a plataforma local: API do Vite + arquivos em `dados-sistema-integrado/fiscalize-local/`.

## Feito localmente (03/12/2026)
- **Sessão e RBAC no servidor**: token no login (só o hash fica gravado, 12 h), permissões por papel conferidas antes de cada escrita, fiscal só executa as próprias vistorias.
- **Auditoria**: toda escrita aceita fica em `alteracoes.json`, chave `auditoria` (quem, quando, o quê), tela Auditoria para administrador e gerente.
- **Vistoria**: devolução e cancelamento exigem motivo (10+ letras), aprovação registra quem, histórico de cada mudança, concluída não muda em silêncio.
- **Ocorrências**: 7 status com transições controladas, resolução obrigatória, reabrir/cancelar com motivo, providências e prazo, comentários, histórico, repetições no mesmo local (sem chamar de reincidência legal). Cada NC de vistoria concluída vira ocorrência.
- **Evidências**: foto/PDF/MP4 anexados durante a vistoria, tipo conferido pelos bytes, SHA-256, arquivo por hash em `fiscalize-local/evidencias/` (nunca sobrescrito), retirar só marca (histórico preservado), arquivo servido só com sessão.

- **Construtor de modelos**: grupo "Formulário" com 16 tipos de campo (texto curto/longo, número, valor, data, horário, sim/não, seleção única/múltipla, lista, lista de verificação, endereço, localização, foto, arquivo, assinatura); por item: obrigatório, ajuda, foto exigida na NC, gravidade da ocorrência; no modelo: categoria, descrição, orientações para o fiscal e critérios (nota mínima, NC grave, assinatura). Cada versão salva fica guardada e a vistoria usa a versão do check-in. O servidor confere obrigatórios, foto e assinatura ao concluir.
- **Ordens de serviço**: número sequencial (OS-ano-0001), solicitante, local, tipo de serviço, descrição, prioridade (baixa a urgente), prazo, responsável; gera uma ou várias vistorias, que herdam prioridade e prazo; situação calculada pelas vistorias (aberta, em execução, em análise, concluída); cancelamento com motivo cancela junto as vistorias não iniciadas. Fiscal aceita a vistoria no celular (o check-in também conta como aceite); a gestão vê quem aceitou.
- **Ambiente do autônomo** (Meu negócio, só o dono da conta de autônomo): painel (receitas, despesas, saldo do mês, a receber/vencido, a pagar, serviços, clientes, relatórios), clientes (CPF/CNPJ, contato, estabelecimentos ligados, desativar em vez de apagar), serviços com preço, financeiro (receitas e despesas em centavos, vencimento, recebido/pago com forma, cancelamento com motivo, nada é apagado). Cobrança da vistoria vira receita (uma por vistoria). **Relatório por link seguro**: token só na criação (fica o hash), validade de 1 a 90 dias, revogável, conta acessos, página pública sem login e sem ids internos, só CNPJ do emissor (CPF não vai para o link), pronta para imprimir/PDF.

- **Catálogo de segmentos e biblioteca de modelos** (08/12/2026): 16 áreas com 221 tipos de estabelecimento (`src/data/segmentos.ts`) na escolha dos segmentos da empresa, com busca sem acento e criação de segmento próprio (o segmento continua sendo texto livre; o servidor limpa espaços, repetidos, 80 letras, até 100). Cada segmento aponta para a maquete/capa mais próxima e para um modelo sugerido; os nomes antigos (Condomínio, Indústria...) continuam valendo. Biblioteca (`src/data/biblioteca.ts`, tela /checklists/biblioteca) com 25 modelos: o geral (com identificação da empresa), 18 por segmento e 6 para qualquer empresa (segurança do trabalho, patrimonial, ambiental, manutenção predial, documentação, qualidade). Todo modelo traz a identificação da fiscalização (tipo legal / auditoria interna / inspeção operacional, motivo, setor, quem acompanhou), itens críticos com foto exigida e gravidade alta, critério "não atende com NC grave" e orientações. Usar um modelo abre o construtor já preenchido; ao salvar vira um checklist da empresa (versão 1), sem mexer em nada já salvo.

- **Início da gestão** (10/12/2026): a tela `/` (`src/pages/Home.tsx`, `src/styles/home.css`) abre o dia de relance: saudação e frase do dia, a etiqueta do dia (um furo por vistoria, na ordem do horário), os quatro números, "Precisa de você" (atrasadas, check-in fora do raio, ocorrências vencidas ou graves, vistorias para aprovar, devolvidas), quem está em campo agora e o que vem a seguir, vistorias por semana, a carteira no mês, os locais com atalho para a maquete e um atalho por tela conforme o perfil. O "Ao vivo" passou para `/ao-vivo` (`/ao-vivo?local=ID` abre a maquete de um local). Capa em `public/img/inicio.jpg`.

- **Home (apresentação)** (10/12/2026): página pública em `/home` (`src/pages/Site.tsx`, `src/styles/site.css`), separada da tela de entrada, que passou a responder em `/entrar`. Quem chega pela primeira vez a `/` vê a Home; o aparelho que já entrou alguma vez vai direto para a entrada (chave `fiscalize:conhece`), e QR Codes e demais endereços continuam abrindo a entrada. As telas mostradas são capturas reais com dados de demonstração (`public/img/tela-*.jpg`).
- **Home em vitrine** (16/12/2026): a `/home` foi refeita em cartões grandes: abertura em vídeo (`public/video/home.mp4`, com a foto `home-capa.jpg` para movimento reduzido), grade com Campo, Gestão, Checklists e Ocorrências, "Como funciona", segmentos e "Por dentro". Os botões "Saiba mais" abrem uma janela com o conteúdo de `src/pages/siteConteudo.ts`; "Ande pela maquete" abre a maquete 3D de verdade com percurso simulado (`src/pages/SiteMaquete.tsx`, carregada só quando pedida). Os cartões levam direto à porta certa: `/entrar?porta=fiscal` e `/entrar?porta=gestao`. Fotos e vídeo gerados no Higgsfield (`public/img/home-*.jpg`); as telas `home-tela-*.jpg` são capturas reais com dados de demonstração. Na mesma entrega, corrigido o erro dos rótulos da maquete ao trocar de local (`src/three/Planta.tsx`).

### Da especificação da biblioteca (08/12), ainda não feito
- Respostas "Parcialmente conforme" e "Não verificado", justificativa no NA e opções de resposta configuráveis por pergunta.
- Gravidade "crítica" (hoje: baixa, média, alta) e pontuação configurável (100/50/0, NA fora do cálculo) com faixas Excelente…Crítico, sem esconder ocorrência crítica.
- Status de ocorrência da especificação (aguardando validação, reprovada na validação, encerrada) e reinspeção da correção.
- Painel administrativo da biblioteca: subsegmentos e categorias editáveis pela tela, duplicar/arquivar modelo, perguntas reutilizáveis, normas de referência (vigência e jurisdição) por pergunta, permissões de edição.
- Combinar vários modelos numa mesma fiscalização; biblioteca no painel do fiscal; operação offline.
- Indicadores do gestor (comparativo entre estabelecimentos, desempenho dos fiscais) e relatórios PDF/Excel.

## Próximas fases locais
1. Superadministrador e dashboards por perfil.
2. Relatórios PDF/Excel, agenda com recorrência, notificações internas.
