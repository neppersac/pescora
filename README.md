# 🐟 Da Água à Sua Mesa — Selo Digital de Procedência do Pescado

> **Projeto desenvolvido pela Equipe Santa Cruz (Niterói-RJ) para o Inova Hack Rio**  
> *Rastreabilidade acessível, monitoramento ambiental e conexão comercial direta para pescadores artesanais e maricultores.*

---

## 📌 O Problema

Ajudamos **pescadores artesanais e pequenos produtores de pescado** que sofrem com a **desvalorização de seus produtos e a dificuldade de comprovar sua origem** a conquistar **mercados mais rentáveis, reduzir perdas e aumentar sua renda**, sem **depender excessivamente de atravessadores ou enfrentar burocracias complexas**.

Em Niterói-RJ, produtores das colônias **Z-7 (Itaipu/Região Oceânica)** e **Z-8 (Jurujuba/Baía de Guanabara)** desembarcam pescado fresco diariamente com infraestrutura limitada de conservação. Sem comprovação formal de origem e sanidade, vendem a carga rapidamente na areia ou no píer por preços baixos, ficando excluídos do mercado B2B formal (restaurantes, hotéis e peixarias especializadas).

---

## 💡 A Solução

O **Da Água à Sua Mesa** funciona como um **passaporte digital do pescado artesanal**, composto por quatro módulos integrados:

1. **Registro Rápido no Desembarque (PWA Mobile-First):** Interface simples em poucos cliques para registrar espécie, peso, colônia, temperatura de conservação e geolocalização GPS — com persistência local para operação mesmo com internet instável.
2. **Selo Digital Verificável (QR Code):** Geração instantânea de etiqueta rastreável contendo origem georreferenciada, horário da captura/cultivo, condições ambientais da água e hash de integridade.
3. **Vitrine B2B Direta:** Canal comercial que conecta colônias e associações diretamente a restaurantes, hotéis e peixarias, eliminando intermediários e aumentando a margem líquida do produtor.
4. **Painel de Inteligência & Validação:** Indicadores de impacto econômico, monitoramento sanitário e dados da pesquisa primária de mercado.

---

## 📊 Evidências da Pesquisa de Validação

Os indicadores exibidos no painel analítico da aplicação refletem os resultados coletados pela equipe junto a consumidores, pesquisadores e produtores:

- **100% (6/6)** dos entrevistados declararam disposição para pagar ágio por pescado com origem documentada (**66,7%** até 5% a mais; **16,7%** entre 6% e 10%; **16,7%** acima disso).
- **83,3% (5/6)** afirmaram que dados de origem e conservação influenciam diretamente a decisão de compra.
- **100% (6/6)** apontaram **Frescor** como critério decisivo na compra, seguido por **Preço (83,3%)** e **Qualidade (83,3%)**.
- **66,7% (4/6)** relataram problemas nos últimos 6 meses — com destaque para **má conservação (33,3%)**, gerando prejuízo financeiro direto.
- **83,3% (5/6)** não consultam regularmente ou desconhecem onde verificar a qualidade da água nas regiões de pesca e cultivo.

---

## 🛠️ Stack Tecnológica

- **Frontend:** React + TypeScript + Vite
- **Estilização:** Tailwind CSS (Layout responsivo *Mobile-First* / PWA)
- **Rastreabilidade:** Geração dinâmica de QR Code (`qrcode.react`) e geolocalização nativa (`Geolocation API`)
- **Persistência Demo:** `localStorage` com base inicial simulada das colônias Z-7 e Z-8 de Niterói-RJ (funcionamento garantido sem dependência de servidor externo durante apresentações)

---

## 🚀 Como Executar Localmente (Windows)

### Pré-requisitos
- [Node.js](https://nodejs.org/) (versão 18 ou superior)
- Git e VS Code

### Passo a Passo

1. **Clone o repositório:**
   ```bash
   git clone [https://github.com/seu-usuario/da-agua-a-sua-mesa.git](https://github.com/seu-usuario/da-agua-a-sua-mesa.git)
   cd da-agua-a-sua-mesa
