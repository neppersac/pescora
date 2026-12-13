# Da Água à Sua Mesa — Passaporte Digital e Rastreabilidade do Pescado

MVP de rastreabilidade e venda direta desenvolvido pela **Equipe Santa Cruz** (Niterói-RJ) para o **InovaHack Rio 2026**. Aplicação React + TypeScript para navegador, mobile-first e offline-first, sem backend: os registros de lotes ficam no `localStorage` do navegador.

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

- Vitrine filtrável de quatro lotes ativos simulados de pesca artesanal e maricultura de Niterói; o histórico inclui três pedidos concluídos.
- Filtros de vitrine por transporte próprio ou de terceiros; cadastro com condições rápidas e indicação de frete incluso.
- Cadastro em etapas com logística de entrega, geolocalização e coordenadas locais de fallback.
- Página do Passaporte Digital com QR Code, hash demonstrativo, conservação e mapa OpenStreetMap.
- Solicitação demonstrativa de contato B2B e persistência de reserva.
- Gravação/leitura de etiquetas NDEF pelo Web NFC no Chrome para Android, com simulação de UID no fluxo do lote e confirmação local de entrega.
- Avaliações de produtores e lotes após a entrega, com notas de frescor e pontualidade, tags rápidas e prevenção de avaliação duplicada por lote. Dois pedidos iniciais já têm avaliações demonstrativas vinculadas à Tag NFC de Rastreabilidade; um pedido está disponível para avaliação ao vivo.
- Reputação por produtor e espécie nos cards da vitrine e no Passaporte Digital, com notas recentes e indicadores de subcritérios; tela de pedidos concluídos para avaliar entregas.
- Painel de impacto e pesquisa piloto (n = 6); indicadores de água apresentados como ilustrativos.
- Manifesto, ícone e service worker para instalação e cache básico do app shell.
- Rotas com `HashRouter`, compatíveis com hospedagem estática.

Os dados da pesquisa e do monitoramento ambiental são informados como demonstrativos; não substituem laudos oficiais ou uma integração com INEA/MAPA. O QR Code leva um snapshot do lote para permitir verificar o registro em outro aparelho sem backend. Para abri-lo, esse aparelho ainda precisa alcançar o endereço da aplicação (na apresentação, mesma rede Wi-Fi); reservas e novos registros continuam locais e não sincronizam entre dispositivos.

### Avaliações e reputação

As avaliações ficam no `localStorage` do navegador e atualizam a vitrine em tempo real dentro do mesmo app. A tela **Pedidos concluídos** lista lotes entregues e permite avaliar cada lote uma única vez por navegador. Avaliações e vendas iniciais são dados demonstrativos; não representam transações ou opiniões reais. A indicação de Entrega Verificada aparece nas avaliações vinculadas a um lote entregue com dados da Tag NFC de Rastreabilidade. Não há servidor, identidade de comprador nem sincronização entre dispositivos, então esses dados locais não constituem uma reputação compartilhada ou independente.

## NFC e etiquetas NTAG

O projeto atual é uma aplicação React para navegador, sem projeto React Native, `AndroidManifest.xml` ou `Info.plist`. A integração usa Web NFC no Chrome para Android; requer aparelho com NFC, permissão do navegador e origem HTTPS (ou `localhost`). Emulador, desktop e navegadores sem Web NFC podem usar os cenários de demonstração. UIDs simulados usam 7 bytes em hexadecimal com prefixo `04`.

A etiqueta NTAG215 recebe dois registros NDEF: uma URI que abre a rota pública do lote em [GitHub Pages](https://neppersac.github.io/pescora/) e um JSON offline com espécie, zona, peso, produtor, horário de origem, status ambiental, modalidade de transporte (`tr`: `P` para próprio ou `T` para terceiros) e assinatura. A URI carrega `id`, `u` (UID de 7 bytes) e `sig`. `sig` é um HMAC-SHA256 truncado para 96 bits e vinculado ao UID, lote, espécie, zona, horário de origem, status ambiental e modalidade de transporte. O serviço tenta Web Crypto API e tem implementação TypeScript de fallback.

A capacidade física de usuário do NTAG215 é 504 bytes; a estimativa de espaço NDEF usado pelo aplicativo é comparada ao limite de 492 bytes. O navegador Web NFC não fornece um campo padronizado para consultar o tamanho máximo da etiqueta, portanto a ocupação exibida é uma estimativa. O aplicativo não grava bloqueios permanentes; a etiqueta permanece regravável para novos lotes.

O registro é local ao navegador, sem backend para sincronizar lotes criados em outro aparelho. A página pública abre a aplicação e os lotes disponíveis naquele dispositivo; a verificação de dados offline é feita pelo segundo registro NDEF.

**Limite de segurança desta demonstração:** `EXPO_PUBLIC_TRACE_SECRET` e `VITE_TRACE_SECRET` são incorporadas ao JavaScript do cliente e podem ser extraídas. O fallback também é público. Portanto, HMAC local permite demonstrar assinatura, divergência de UID e reuso, mas não impede falsificação em produção. NTAG213/215/216 não fornecem autenticação criptográfica de originalidade pelo UID; `PWD_AUTH` não substitui autenticação criptográfica. Para segurança de produção, a chave e a verificação devem ficar no servidor e a Tag NFC deve suportar autenticação criptográfica com chave protegida no backend.

Os lotes, UIDs, assinatura, URI, status e comprovantes ficam no `localStorage` deste navegador. O QR/snapshot pode transportar os dados do lote para outro aparelho, mas não há backend para sincronizar atualizações e confirmar recebimento entre dispositivos.

### Permissões para uma futura build React Native

Esses arquivos nativos não existem neste repositório e os trechos abaixo são instruções para a integração nativa, não arquivos aplicados ao build web.

No `android/app/src/main/AndroidManifest.xml`, dentro de `<manifest>` e fora de `<application>`:

```xml
<uses-permission android:name="android.permission.NFC" />
<uses-feature android:name="android.hardware.nfc" android:required="false" />
```

No `ios/<NomeDoApp>/Info.plist`, dentro do dicionário raiz:

```xml
<key>NFCReaderUsageDescription</key>
<string>Usamos NFC para ler e gravar o Passaporte Digital de procedência dos lotes de pescado.</string>
```

Para Core NFC no iOS, a build também precisa da capability **Near Field Communication Tag Reading** e do entitlement `com.apple.developer.nfc.readersession.formats` com `NDEF`, além da configuração exigida pela versão do `react-native-nfc-manager`. A implementação nativa com `react-native-nfc-manager` exige migrar/criar um app React Native; instalar o pacote neste projeto Vite não habilitaria NFC nativo.

## Build e prévia

```bash
npm run build
npm run preview
```

O deploy em hospedagens estáticas deve servir o conteúdo de `dist/`. Os dados gravados no `localStorage` são locais ao navegador/dispositivo e não são sincronizados entre aparelhos.

## Publicação no GitHub Pages

O workflow em `.github/workflows/deploy.yml` compila e publica o site ao enviar alterações para `main`.

**Endereço público:** [https://neppersac.github.io/pescora/](https://neppersac.github.io/pescora/)
