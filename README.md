# UfesProof: Certificados Acadêmicos Descentralizados

Aplicação descentralizada (dApp) desenvolvida para a disciplina **INF17402 (Blockchain)** da UFES, voltada à **emissão, gestão e validação pública de certificados de participação em eventos acadêmicos** (palestras, minicursos, seminários e semanas acadêmicas) na rede de teste **Ethereum Sepolia**.

---

## Informações da Entrega

- **Autores (Dupla):** Arthur Maciel e Pedro Bravim
- **Endereço da `CertificateFactory` na Sepolia:** `0x6201f136419ECF3EAe795979AFeD4aE3A646566d`
- **Link no Sepolia Etherscan:** https://sepolia.etherscan.io/address/0x6201f136419ECF3EAe795979AFeD4aE3A646566d
- **URL Pública da dApp (Vercel):** https://trabalho-blockchain.vercel.app

---

## Problema e Solução

Certificados acadêmicos emitidos em PDF costumam depender de portais centralizados que podem sair do ar, dificultando a verificação de autenticidade por coordenações, empresas ou outras instituições.

O **UfesProof** registra eventos e certificados diretamente na blockchain Ethereum (Sepolia):
- **Validação pública sem carteira:** qualquer pessoa pode verificar a autenticidade de um certificado informando o evento e a carteira do participante (ou abrindo um link direto `?event=0x...&participant=0x...`), sem precisar instalar MetaMask.
- **Imutabilidade após encerramento:** enquanto o evento está ativo, o organizador pode emitir certificados (individualmente ou em lote) e revogar registros emitidos por engano. Após o encerramento (`closeEvent`), os certificados ativos tornam-se permanentemente irrevogáveis.

---

## Arquitetura da Solução

### 1. Padrão Contract Factory + Chamada ao Contrato Filho
- **`CertificateFactory` (`contracts/contracts/CertificateFactory.sol`):** contrato principal que controla administradores (`owner` e `isAdmin`), cria novos eventos instanciando contratos filhos `EventCertificate` (`createEvent`), mantém o registro oficial (`deployedEvents` e `isRegisteredEvent`) e **interage diretamente com os contratos filhos** por meio da interface tipada `IEventCertificate` nas funções `validateCertificate` e `getEventSummary`.
- **`EventCertificate` (`contracts/contracts/EventCertificate.sol`):** contrato filho dedicado a um evento acadêmico específico. Armazena metadados, estado de atividade (`isActive`) e o mapeamento de certificados por carteira, suportando emissão individual (`issueCertificate`), emissão em lote (`issueBatchCertificates`), revogação com motivo (`revokeCertificate`) e encerramento (`closeEvent`).

### 2. Uso de `modifiers`
- **`CertificateFactory`:** `onlyOwner`, `onlyAdmin`, `onlyRegisteredEvent`, `validAddress` e `validString`.
- **`EventCertificate`:** `onlyOrganizer`, `eventIsActive`, `validAddress`, `notAlreadyIssued` e `hasActiveCertificate`.

### 3. Eventos On-Chain (`events`) e Reação em Tempo Real na UI
- **Eventos emitidos:** `EventCreated`, `AdminUpdated`, `CertificateIssued`, `CertificateRevoked` e `EventClosed`.
- **Reação no frontend:** a interface escuta `EventCreated`, `CertificateIssued`, `CertificateRevoked` e `EventClosed` via Ethers.js v6, atualizando automaticamente listas e contadores, exibindo notificações (toasts) e alimentando o **Feed de Atividades em Tempo Real** sem recarregar a página.

### 4. Stack Tecnológica
- **Smart Contracts:** Solidity `0.8.24`, Hardhat, TypeScript, TypeChain, Mocha e Chai.
- **Frontend:** React, Vite, TypeScript, TailwindCSS e Ethers.js v6.
- **Rede:** Ethereum Sepolia (`chainId: 11155111`).

---

## Estrutura do Repositório

```text
.
├── contracts/
│   ├── contracts/
│   │   ├── CertificateFactory.sol
│   │   └── EventCertificate.sol
│   ├── scripts/
│   │   ├── deploy.ts
│   │   └── export-abis.ts
│   ├── test/
│   │   └── CertificateSystem.test.ts
│   ├── hardhat.config.ts
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── abis/
    │   │   ├── CertificateFactory.json
    │   │   └── EventCertificate.json
    │   ├── components/
    │   │   ├── AdminOrganizerTab.tsx
    │   │   ├── EventsFeedTab.tsx
    │   │   ├── ToastContainer.tsx
    │   │   └── ValidateTab.tsx
    │   ├── lib/
    │   │   └── web3.ts
    │   ├── types/
    │   │   └── contracts.ts
    │   ├── App.tsx
    │   └── main.tsx
    ├── package.json
    └── .env.example
```

---

## Como Executar o Projeto

### Pré-requisitos
- Node.js 18+ e npm
- Carteira MetaMask configurada na rede **Sepolia** com ETH de teste (apenas para criar eventos e emitir/revogar certificados)

### 1. Instalar dependências e rodar os testes dos contratos
```bash
cd contracts
npm install
npx hardhat compile
npx hardhat test
```

### 2. Exportar ABIs para o frontend
```bash
cd contracts
npm run export-abis
```

### 3. Fazer deploy na Ethereum Sepolia
1. Copie `contracts/.env.example` para `contracts/.env` e preencha:
   ```env
   SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
   PRIVATE_KEY=0xSUA_CHAVE_PRIVADA_DE_TESTE
   ```
2. Execute o deploy:
   ```bash
   cd contracts
   npm run deploy:sepolia
   ```
   *(Opcional: defina `SEED_DEMO_EVENT=true` para já criar um evento demonstrativo junto com o deploy.)*

### 4. Rodar o frontend localmente
1. Copie `frontend/.env.example` para `frontend/.env` e informe o endereço da Factory implantada:
   ```env
   VITE_FACTORY_ADDRESS=0xENDERECO_DA_FACTORY_NA_SEPOLIA
   VITE_SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
   ```
2. Instale as dependências e inicie o servidor de desenvolvimento:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### 5. Build de produção (Vercel / Netlify)
- **Diretório raiz (Root Directory):** `frontend`
- **Comando de build:** `npm run build`
- **Diretório de saída:** `dist`
- **Variáveis de ambiente:** `VITE_FACTORY_ADDRESS` e `VITE_SEPOLIA_RPC_URL`
