# Click Way 🚌📍
 
Sistema de navegação interna (indoor) para rodoviárias, que conecta o mundo digital ao mundo físico do terminal. Desenvolvido como MVP acadêmico para o **Challenge FIAP 2026 — ClickBus**.
 
Com o Click Way, o passageiro escaneia um QR Code espalhado pelo terminal, visualiza sua localização em um mapa interno e traça a rota até sua plataforma, banheiro, praça de alimentação ou qualquer outro ponto — tudo direto do navegador, sem precisar baixar nenhum aplicativo.
 
---
 
## ✨ Funcionalidades
 
**Perfil Administrador**
- Upload da planta do terminal e configuração de escala (metros reais).
- Cadastro de locais (POIs): plataformas, banheiros, alimentação, lojas e outros.
- Criação de grafo de navegação (nós e conexões) usado para calcular rotas.
- Geração de QR Codes vinculados a locais ou pontos do grafo.
- Cadastro de viagens (empresa, destino, horário, plataforma, status).
- Simulação de notificações (gerais ou por viagem específica), com níveis de severidade.
**Perfil Passageiro**
- Visualização do mapa interno do terminal, com busca por local ou categoria.
- Simulação de localização atual no mapa.
- Cálculo automático da menor rota até o destino (algoritmo de Dijkstra).
- Acompanhamento de viagem em destaque no mapa, com navegação até a plataforma.
- Recebimento de notificações em tempo real (gerais ou da viagem selecionada).
> Não é necessário login para usar o sistema. O login (simulado) com a conta ClickBus desbloqueia vantagens extras, como a viagem já aparecer marcada automaticamente no mapa.
 
---
 
## 🛠️ Tecnologias utilizadas
 
| Camada | Tecnologia |
|---|---|
| Build | Vite |
| UI | React + TypeScript |
| Rotas | React Router |
| Mapa | Leaflet (`CRS.Simple`, mapa como imagem estática) |
| Grafo / rotas | `graphology` + `graphology-shortest-path` (Dijkstra) |
| Leitura de QR Code | `html5-qrcode` |
| Geração de QR Code | `qrcode` |
| Ícones | `react-icons` |
| Notificações (UI) | `react-toastify` |
| Estado global | `zustand` |
| Persistência | `localStorage` + `IndexedDB` (via `idb`) |
 
> ⚠️ Este é um **MVP acadêmico sem backend**. Todos os dados são salvos localmente no navegador (localStorage / IndexedDB). Não há servidor, banco de dados remoto ou autenticação real.
 
---
 
## ✅ Pré-requisitos
 
Antes de começar, você precisa ter instalado:
 
- [Node.js](https://nodejs.org/) versão 18 ou superior
- [npm](https://www.npmjs.com/) (instalado junto com o Node.js) ou [yarn](https://yarnpkg.com/)
- [Git](https://git-scm.com/)
Para verificar se já tem o Node e o npm instalados, rode no terminal:
 
```bash
node -v
npm -v
```
 
---
 
## 📥 Como baixar o projeto
 
Clone o repositório na sua máquina:
 
```bash
git clone https://github.com/Crednom/click-way.git
```
 
Entre na pasta do projeto:
 
```bash
cd click-way
```
 
---
 
## ▶️ Como executar
 
1. Instale as dependências do projeto:
```bash
npm install
```
 
2. Rode o servidor de desenvolvimento:
```bash
npm run dev
```
 
3. Abra o navegador no endereço mostrado no terminal (geralmente):
```
http://localhost:5173
```
 
> O projeto é mobile-first. Para uma experiência mais fiel, abra o DevTools do navegador (F12) e ative o modo de visualização mobile, ou acesse pelo celular na mesma rede (usando o IP da sua máquina em vez de `localhost`).
 
### Outros comandos úteis
 
```bash
npm run build     # gera a versão de produção (pasta dist/)
npm run preview   # roda localmente a versão de produção já buildada
```
 
> ⚠️ A leitura de QR Code via câmera (`html5-qrcode`) exige HTTPS em produção. Em `localhost`, funciona normalmente sem HTTPS.
 
---
 
## 📱 Como usar
 
O projeto tem dois perfis simulados **no mesmo navegador/dispositivo**. Ao abrir a aplicação, escolha entre **Sou passageiro** ou **Sou administrador** na tela inicial.
 
### 🔧 Perfil Administrador
 
Use este perfil primeiro, para configurar o terminal do zero.
 
1. **Mapa e escala**
   - Clique em **Alterar planta** e faça upload de uma imagem da planta baixa do terminal.
   - Clique em **Configurar escala**, marque dois pontos no mapa e informe a distância real entre eles (em metros). Isso é o que permite calcular distâncias reais nas rotas.
2. **Locais**
   - Clique em **Adicionar local**, posicione o ponto no mapa e preencha nome, categoria (plataforma, banheiro, alimentação, etc.) e descrição opcional.
3. **Grafo**
   - Clique em **Grafo**, toque no mapa para adicionar os nós (pontos por onde as pessoas podem caminhar).
   - Clique em **Conectar nós** para ligar os nós entre si, formando os caminhos possíveis. É esse grafo que o algoritmo usa para traçar a menor rota.
   - Clique em **Concluir** ao finalizar.
4. **Viagens**
   - Clique em **Nova viagem** e cadastre empresa, destino, horário, plataforma e status (no horário, atrasado, cancelado, embarque iniciado, etc.).
5. **Notificações**
   - Escolha se a notificação é **Geral** (aparece para todos os passageiros) ou vinculada a uma **viagem específica** (só aparece para quem estiver com aquela viagem selecionada).
   - Escolha a severidade (Informação, Atenção, Urgente) e escreva a mensagem.
   - Clique em **Simular notificação** para disparar. O histórico de notificações fica salvo logo abaixo.
### 🚶 Perfil Passageiro
 
Depois de configurar o terminal como administrador, clique em **Trocar perfil** e entre como passageiro para testar a experiência.
 
1. **Localização**
   - Clique em qualquer ponto do mapa para simular onde você está (em um cenário real, isso seria feito escaneando um QR Code físico no terminal).
2. **Buscar destino**
   - Use a barra de busca ou os filtros por categoria (Banheiro, Alimentação, Bilheteria, etc.) para encontrar um local.
   - Toque no local desejado no mapa para traçar a rota a partir da sua posição.
3. **Selecionar viagem**
   - Clique em **Selecionar viagem** para escolher uma das viagens cadastradas pelo administrador. A viagem selecionada aparece em destaque no mapa (maior e em amarelo).
   - Clique em **Ir para minha plataforma** para traçar automaticamente a rota até a plataforma da sua viagem.
4. **Notificações**
   - Notificações simuladas pelo administrador aparecem como toasts em tempo real. Notificações gerais aparecem para qualquer passageiro; notificações de uma viagem específica só aparecem se essa for a viagem selecionada no momento.
> 💡 Dica para testar o fluxo de notificações: abra duas abas do navegador — uma como Administrador e outra como Passageiro — para simular dois dispositivos diferentes ao mesmo tempo.
 
---
 
## 📂 Estrutura do projeto
 
```
src/
  app/            # rotas e tela inicial de seleção de perfil
  features/
    map/          # mapa (Leaflet) e configuração de escala
    graph/        # editor de grafo (nós e arestas)
    routing/      # cálculo de rota (Dijkstra) e navegação passo a passo
    qrcode/       # leitura e geração de QR Code
    admin/        # telas do perfil administrador
    passenger/    # telas do perfil passageiro
    notifications/# central de notificações
  shared/
    components/
    hooks/
    lib/          # storage.ts (localStorage/IndexedDB) e coordinates.ts
    types/        # modelo de dados do projeto
  store/          # estado global (zustand)
```
 
---
 
## ⚠️ Limitações conhecidas (MVP acadêmico)
 
- Não há backend nem autenticação real — tudo roda e é salvo no próprio navegador.
- A localização do passageiro é simulada (toque no mapa / leitura de QR Code), não há GPS ou sensores indoor reais (ex: beacons, Wi-Fi RTT).
- O projeto suporta apenas um andar/planta por vez (o modelo de dados já está preparado para múltiplos andares no futuro, mas isso não foi implementado nesta versão).
- As notificações funcionam via simulação local (storage do navegador), não são notificações push reais.
---
 
## 👥 Equipe
 
Projeto desenvolvido para o **Challenge 2026 — Engenharia de Software (FIAP ON)**, em parceria com a **ClickBus**.
 