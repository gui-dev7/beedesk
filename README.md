# BeeDesk

BeeDesk é uma interface web de help desk interno criada para centralizar chamados, acompanhar SLA, visualizar indicadores operacionais e organizar colaboradores por setor.

## Funcionalidades

- Fila de chamados em linhas horizontais para leitura rápida.
- Drawer de detalhes com descrição, histórico, responsável e alteração de status.
- Dashboard com gráficos informativos de status, SLA, setores e fluxo semanal.
- Kanban para acompanhamento complementar.
- Colaboradores agrupados por setor com cards simples.
- Central de informações para procedimentos internos.
- Atualizações simuladas lentas e discretas, sem reposicionamento da página.

## Execução local

```bash
node scripts/dev-server.mjs
```

Acesse:

```txt
http://localhost:4173/BeeDesk/chamados
```

## Verificação

```bash
node scripts/verify.mjs
```

## Stack

- HTML
- CSS
- JavaScript ES Modules
- Node.js para servidor local

O projeto não depende de instalação de pacotes para rodar localmente.
