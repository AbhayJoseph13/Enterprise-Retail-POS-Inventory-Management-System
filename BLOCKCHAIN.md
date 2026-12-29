# LEDGER — Blockchain Supply Chain & "Chain of Custody" Architecture

## 1. Overview
The LEDGER "Chain of Custody" subsystem provides immutable provenance, temperature monitoring, and verifiable supply chain custody tracking for all retail batches. It bridges physical retail operations with smart contract ledgers on Ethereum / EVM-compatible networks, with seamless in-memory cryptographic fallback for disconnected environments.

---

## 2. Smart Contract: `SupplyChainLedger.sol`
Located at `server/src/blockchain/contracts/SupplyChainLedger.sol`.

### Key Structs & Events
```solidity
struct Handoff {
    uint256 id;
    string batchNumber;
    string location;
    string handlerName;
    string action;
    string tempCelsius;
    uint256 timestamp;
    bytes32 recordHash;
}

struct Recall {
    string batchNumber;
    string reason;
    string initiatedBy;
    uint256 timestamp;
}
```

### Core Methods
- `recordHandoff(string batchNumber, string location, string handlerName, string action, string tempCelsius)`: Records a new custodial step, calculates `keccak256` digest, and commits to on-chain state.
- `verifyBatch(string batchNumber)`: Retrieves provenance trail, checks if recalled, returns root verification hash.
- `triggerRecall(string batchNumber, string reason, string initiatedBy)`: Flags a contaminated or compromised batch for emergency recall, preventing any subsequent checkout or movement.
- `getBatchHistory(string batchNumber)`: Returns complete historical timeline of handoffs.
- `getStats()`: Returns total batches registered, total handoff events, and active recalls.

---

## 3. Backend Service: `blockchainService.ts`
Located at `server/src/blockchain/blockchainService.ts`.

- **Hybrid Network Architecture**:
  - Connects to Ethereum / Hardhat RPC via `ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:8545')`.
  - If node is unreachable, automatically defaults to an in-memory cryptographically-anchored ledger so POS operations never crash.
- **Automatic Checkout Handoff**: Every completed POS sale asynchronously dispatches a `SALE_CHECKOUT_DELIVERY` handoff event linking the batch number to the customer invoice.

---

## 4. REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/blockchain/status` | Network status, RPC connectivity, and ledger summary |
| `GET` | `/api/blockchain/batches` | List all tracked product batches and their latest event |
| `GET` | `/api/blockchain/batch/:batchNumber` | Full custodial timeline for a batch |
| `GET` | `/api/blockchain/verify/:batchNumber` | Cryptographic verification & safety status |
| `POST` | `/api/blockchain/handoff` | Record physical receipt / transport handoff |
| `POST` | `/api/blockchain/recall` | Emergency product recall trigger |

---

## 5. Frontend UI: `ChainOfCustody.tsx`
Located at `src/components/blockchain/ChainOfCustody.tsx`.

- **Provenance Timeline**: Visual Neobrutalist timeline displaying origin plant, transit hubs, cold-chain temperatures, and store arrival.
- **Cryptographic Verification Card**: Computes keccak256 hash match, block height, and verifiable seal.
- **Emergency Product Recall Terminal**: Allows Quality Assurance managers to immediately freeze a compromised batch across all stores.
- **Live Custody Scanner**: Enables warehouse and inward dock staff to scan batch barcodes and append timestamped handoffs with temperature telemetry.

