# Fiscalize ON

Sistema do fiscal: check-in no local e vistoria, acompanhados em tempo real pela central.
Este repositório contém o front-end (React + Vite + TypeScript) e uma API simulada que serve os dados copiados do sistema integrado. Sem esses dados, as telas mostram uma demonstração.

## Rodar

```bash
npm install
npm run puxar    # copia do sistema integrado (só leitura); precisa de .env.local, ver docs/PUXAR-DADOS.md
npm run dev      # http://127.0.0.1:5180, com a API simulada em /api/v1
npm run build    # verificação de tipos + build de produção em dist/
```

Sem `npm run puxar`, o `npm run dev` abre com os dados de demonstração.

## Telas

| Rota | Tela |
| --- | --- |
| `/` | Painel de hoje: maquete 3D/2D, check-ins ao vivo, vistorias do dia |
| `/vistorias` | Lista com filtros e gaveta de detalhe (prova de presença, checklist, evidências) |
| `/agenda` | Roteiro de cada fiscal contra o relógio |
| `/fiscais` | Equipe: situação, paradas do dia, jornada |
| `/locais` | Locais com a etiqueta de 12 meses picotada |
| `/ocorrencias` | Não conformidades com prazo |
| `/relatorios` | Gráficos das últimas semanas |
| `/campo` | Modo campo: a tela do fiscal no celular (check-in e checklist) |

## Dados e API

| Arquivo | Papel |
| --- | --- |
| `docs/API.md`, `docs/openapi.yaml` | contrato da API do Fiscalize ON |
| `docs/MAPEAMENTO-SISTEMA-INTEGRADO.md` | de qual tabela/coluna do sistema integrado vem cada campo |
| `scripts/puxar-sistema-integrado.mjs` | lê o Supabase do sistema integrado (só GET) |
| `scripts/converter-sistema-integrado.mjs` | converte para o formato do contrato |
| `scripts/api-simulada.mjs` | API em `/api/v1` dentro do `npm run dev`; o que as telas gravam fica em `dados-sistema-integrado/fiscalize-local/` |
| `src/data/base.ts` | carrega da API antes de abrir o app e converte para as telas; sem API, usa `demo.ts` |
| `src/data/store.tsx` | estado e ações (agendar, check-in, concluir, aprovar, devolver) |
| `src/three/city.ts` | maquete: posiciona os locais de hoje pela latitude/longitude real |

Quando existir o banco do Fiscalize ON, sai a API simulada e entra a API real com o mesmo contrato; as telas não mudam.
`dados-sistema-integrado/` e `.env.local` ficam fora do Git (dados pessoais e chave).

## Design

- `PRODUCT.md` — contexto do produto.
- `DESIGN.md` — sistema visual ("Etiqueta de Vistoria").
- `public/demo/*.jpg` — fotos ilustrativas geradas por IA para a demonstração; substituir pelas evidências reais.
