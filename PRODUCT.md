# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + TypeScript (escolha confirmada pelo usuário em 2026-11-26). SPA que consome a API do "sistema integrado", mantido em outro repositório. Camada 3D com three.js.

## Users

- **Fiscal** (confirmado): funcionário da empresa que vai a campo, faz check-in no local e realiza a vistoria. Uso presumido no celular, em pé, no local vistoriado. *(o dispositivo é suposição, não confirmado)*
- **Gestor / central** *(suposição, não confirmado)*: acompanha do escritório onde estão os fiscais, quais vistorias foram feitas e o que ficou pendente.

## Product Purpose

Sistema do fiscal: registrar o check-in do fiscal no local e a vistoria que ele faz ali. Hoje esse módulo existe dentro do "sistema integrado"; este projeto o reconstrói como produto próprio, mais completo, consumindo os dados por API.

## Operating Context

- O fiscal chega ao local, faz check-in e executa a vistoria.
- Os dados reais virão da API do sistema integrado, que ainda não foi entregue. Até lá, toda informação nas telas é de demonstração.

## Capabilities and Constraints

- Confirmado: check-in do fiscal; vistoria.
- Pedido do usuário: layout bem interativo, com possibilidade de "reformulação 3D" (a interface precisa funcionar com e sem a camada 3D).
- Em aberto (definir quando a API chegar): o que exatamente é vistoriado (postos, obras, lojas, contratos), campos do checklist, regras de check-in (GPS, raio, foto), papéis e permissões, relatórios existentes, módulos do sistema atual além de check-in e vistoria.

## Brand Commitments

- Nome de trabalho: "Fiscalize ON" (vem do nome da pasta do projeto; não confirmado como marca).
- Nenhum logotipo, cor ou fonte foi definido pelo usuário.

## Evidence on Hand

- Nenhum dado real, tela do sistema atual ou documentação da API disponível ainda. Não inventar números de clientes, contratos ou resultados como se fossem reais.

## Product Principles

1. O check-in é a prova: hora, lugar e quem — sempre visíveis e inequívocos.
2. Campo primeiro: o que o fiscal faz no local precisa caber em uma mão e poucos toques.
3. A central enxerga o dia inteiro de relance: quem está onde, o que foi feito, o que atrasou.
4. O 3D é uma lente sobre os mesmos dados, nunca um requisito para trabalhar.
