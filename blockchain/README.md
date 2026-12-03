# FarmConnect (ABLE) - Blockchain Escrow & Provenance Prototype

This directory contains the **Smart Contract Prototype** and **Web3 Integration Layer** for **FarmConnect (ABLE)**, bridging direct farmer-to-buyer transactions with Indian Railways Kisan Rail cold-chain logistics.

---

## Architecture Overview

```mermaid
sequenceDiagram
    autonumber
    actor Farmer
    actor Buyer
    participant API as FarmConnect Backend
    participant SC as FarmConnectEscrow.sol (Polygon L2)
    participant IoT as Indian Railways Kisan Sensor

    Farmer->>SC: registerBatch(batchId, crop, 2000kg, HWH, IPFS_Hash)
    Note over SC: Mint on-chain batch & emit BatchRegistered

    Buyer->>SC: depositEscrow{value: 1250 MATIC}(orderId, batchId, farmerWallet)
    Note over SC: Funds locked in Trustless Escrow

    loop Indian Railways Transit (HWH -> MGS -> CNB -> NDLS)
        IoT->>SC: logColdChainCheckpoint(batchId, station, temp, sensorId)
        Note over SC: Immutable temperature audit (< 12°C)
    end

    Buyer->>SC: confirmDeliveryAndRelease(orderId)
    Note over SC: Escrow auto-transfers payout directly to Farmer!
```

---

## Directory Structure

```
blockchain/
├── contracts/
│   ├── FarmConnectEscrow.sol     # Core Solidity Smart Contract (^0.8.20)
│   └── FarmConnectEscrow.json    # Application Binary Interface (ABI)
├── simulate_lifecycle.py         # Standalone end-to-end interactive simulation
└── README.md                     # Documentation & Deployment Guide
```

---

## 1. Quick Start: Run the Simulation

You can test the entire smart contract lifecycle locally without needing external cryptocurrency wallets or testnet faucets:

```bash
python blockchain/simulate_lifecycle.py
```

### What the Simulation Runs:
1. **Batch Registration:** Farmer registers 2,000 kg Grade-A Organic Tomatoes originating at Howrah Junction (`HWH`) bound for New Delhi (`NDLS`) with IPFS waybill hash `QmZtmD2...`.
2. **Escrow Locking:** Buyer deposits INR 50,000 (1,250 MATIC) into the smart contract.
3. **IoT Cold-Chain Tracking:** Indian Railways refrigerated parcel van logs 4 station checkpoints (`HWH` @ 6.2°C, `MGS` @ 7.4°C, `CNB` @ 8.1°C, `NDLS` @ 7.8°C), proving zero thermal spoilage.
4. **Instant Settlement:** Destination arrival is confirmed, and funds are automatically released to the farmer's wallet with zero platform cut or intermediary delay.

---

## 2. Integrated Backend API Endpoints

The smart contract service is mounted into the FarmConnect FastAPI backend under `/api/blockchain`:

| HTTP Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/blockchain/status` | Network name, contract address, block height & gas stats |
| `POST` | `/api/blockchain/batches` | Register a new agricultural lot with IPFS metadata |
| `GET` | `/api/blockchain/batches/{batch_id}` | Retrieve immutable batch provenance & cold-chain sensor logs |
| `POST` | `/api/blockchain/escrow/deposit` | Lock buyer payment into the smart contract escrow |
| `POST` | `/api/blockchain/transit/checkpoint` | Railway IoT sensor checkpoint submission |
| `POST` | `/api/blockchain/escrow/release` | Release escrow funds to the farmer upon delivery |
| `GET` | `/api/blockchain/transactions` | Real-time on-chain transaction audit trail |

---

## 3. Deploying to Testnet (Polygon Amoy / Ethereum Sepolia)

### Using Remix IDE:
1. Open [Remix IDE](https://remix.ethereum.org/).
2. Create a new file `FarmConnectEscrow.sol` and paste the contents of `blockchain/contracts/FarmConnectEscrow.sol`.
3. In the Solidity Compiler tab, select compiler version `0.8.20` or higher and click **Compile**.
4. In the **Deploy & Run Transactions** tab:
   * **Environment:** Select `Injected Provider - MetaMask`.
   * **Network:** Connect MetaMask to **Polygon Amoy Testnet** (RPC: `https://rpc-amoy.polygon.technology/`, Chain ID: `80002`).
   * Pass the Indian Railways Oracle address to the constructor.
   * Click **Deploy**.
5. Copy the deployed contract address and add it to your `backend/.env`:
   ```env
   CONTRACT_ADDRESS=0xYourDeployedContractAddressHere
   BLOCKCHAIN_NETWORK="Polygon Amoy Testnet"
   BLOCKCHAIN_CHAIN_ID=80002
   ```

---

## 4. Key Advantages for FarmConnect (ABLE)

* **Code-Enforced Trust:** Neither party has to trust each other or the marketplace admin; conditions are enforced deterministically by Solidity code.
* **Perishable Loss Prevention:** Cold-chain temperature telemetry is tamper-proof, eliminating liability disputes between railway operators and traders.
* **Credit Building:** Farmers develop an on-chain verifiable track record of completed consignments, enabling collateral-free agricultural micro-loans.
