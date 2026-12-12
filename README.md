# Da Água à Sua Mesa — Selo Digital de Procedência do Pescado

MVP de rastreabilidade e venda direta desenvolvido pela **Equipe Santa Cruz** (Niterói-RJ) para o **Inova Hack Rio**. Aplicação React + TypeScript, mobile-first e offline-first, sem backend: os registros de lotes ficam no `localStorage` do navegador.

## Executar localmente

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev -- --host
```

Abra no próprio computador o endereço mostrado pelo Vite. Para apresentar em um celular conectado à mesma rede Wi-Fi:

1. Descubra o IPv4 do computador (por exemplo, no Windows: `ipconfig`).
2. No celular, abra `http://IP-DO-COMPUTADOR:5173` (por exemplo, `http://192.168.1.25:5173`).
3. Se necessário, permita o acesso do Node.js à rede privada no Firewall do Windows.

## Funcionalidades

- Vitrine filtrável dos quatro lotes simulados de Niterói.
- Cadastro em etapas com geolocalização e coordenadas locais de fallback.
- Página de selo com QR Code, hash demonstrativo, conservação e mapa OpenStreetMap.
- Solicitação demonstrativa de contato B2B e persistência de reserva.
- Painel de impacto e pesquisa piloto (n = 6); indicadores de água apresentados como ilustrativos.
- Manifesto, ícone e service worker para instalação e cache básico do app shell.
- Rotas com `HashRouter`, compatíveis com hospedagem estática.

Os dados da pesquisa e do monitoramento ambiental são informados como demonstrativos; não substituem laudos oficiais ou uma integração com INEA/MAPA. O QR Code leva um snapshot do lote para permitir verificar o registro em outro aparelho sem backend. Para abri-lo, esse aparelho ainda precisa alcançar o endereço da aplicação (na apresentação, mesma rede Wi-Fi); reservas e novos registros continuam locais e não sincronizam entre dispositivos.

## Build e prévia

```bash
npm run build
npm run preview
```

O deploy em hospedagens estáticas deve servir o conteúdo de `dist/`. Os dados gravados no `localStorage` são locais ao navegador/dispositivo e não são sincronizados entre aparelhos.

## Publicação no GitHub Pages

O workflow em `.github/workflows/deploy.yml` compila e publica o site ao enviar alterações para `main`. Depois que o GitHub Pages estiver habilitado para o repositório, o endereço será:

`https://neppersac.github.io/pescora/`
