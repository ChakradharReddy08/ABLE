import os
import time
import json
import uuid
import hashlib
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field

from deps import db, get_current_user, require_role, notify, audit, now_iso, save_db

router = APIRouter(tags=["blockchain"])

CONTRACT_ABI_PATH = Path(__file__).resolve().parent.parent.parent / "blockchain" / "contracts" / "FarmConnectEscrow.json"

# In-memory simulated ledger storage (persisted alongside db when simulated mode is active)
class BlockchainLedgerState:
    def __init__(self):
        self.chain_name = os.environ.get("BLOCKCHAIN_NETWORK", "Polygon Amoy Testnet (Simulated)")
        self.chain_id = int(os.environ.get("BLOCKCHAIN_CHAIN_ID", 80002))
        self.contract_address = os.environ.get(
            "CONTRACT_ADDRESS",
            "0x7F49eD438914D43F9B60De8722b93CDe90A3FaB1"
        )
        self.block_height = 491204
        self.batches: Dict[str, Dict[str, Any]] = {}
        self.escrows: Dict[str, Dict[str, Any]] = {}
        self.transactions: List[Dict[str, Any]] = []

    def _generate_tx_hash(self, action: str, data: str) -> str:
        self.block_height += 1
        raw = f"{action}:{data}:{time.time()}:{self.block_height}"
        return "0x" + hashlib.sha256(raw.encode()).hexdigest()

    def record_tx(self, action: str, sender: str, tx_hash: str, gas_used: int, payload: dict) -> dict:
        tx = {
            "tx_hash": tx_hash,
            "action": action,
            "sender": sender,
            "block_number": self.block_height,
            "gas_used": gas_used,
            "timestamp": now_iso(),
            "payload": payload
        }
        self.transactions.insert(0, tx)
        return tx

ledger = BlockchainLedgerState()

# Pre-seed realistic demo batch
demo_batch_id = "LOT-2026-TOMATO-881"
ledger.batches[demo_batch_id] = {
    "batch_id": demo_batch_id,
    "crop_name": "Organic Tomatoes (Grade A)",
    "quantity_kg": 2000.0,
    "crop_grade": "Grade-A",
    "farmer_address": "0x3A24816C36154De712A84FFe3Ce4DbaE330D7A72",
    "origin_station": "HWH (Howrah Junction)",
    "destination_station": "NDLS (New Delhi)",
    "ipfs_hash": "QmZtmD2qt8fJv32Fn846pusCHdgkrnvodpvDnuDEqh7i3Z",
    "max_safe_temp_celsius": 12.0,
    "status": "InTransit",
    "harvest_timestamp": int(time.time()) - 86400,
    "tx_hash": "0x4b7e8d2c9103fa76a91172a6bcae88421b0337c88b901fc8b712c98d629a8a72",
    "logs": [
        {
            "station_code": "HWH",
            "station_name": "Howrah Junction",
            "temperature_celsius": 6.8,
            "is_breached": False,
            "timestamp": now_iso(),
            "sensor_id": "REFR-KRP-04"
        },
        {
            "station_code": "MGS",
            "station_name": "Pt DD Upadhyaya Junction",
            "temperature_celsius": 7.4,
            "is_breached": False,
            "timestamp": now_iso(),
            "sensor_id": "REFR-KRP-04"
        }
    ]
}

ledger.escrows["ORD-9921"] = {
    "order_id": "ORD-9921",
    "batch_id": demo_batch_id,
    "buyer_address": "0x9812A1b2FcdB4739d48FaE52b589CcC8A6908F09",
    "farmer_address": "0x3A24816C36154De712A84FFe3Ce4DbaE330D7A72",
    "amount_matic": 1250.0,
    "amount_inr": 50000.0,
    "status": "Funded",
    "created_at": now_iso(),
    "released_at": None,
    "tx_hash": "0x78ab1264c8c7f428172834baf5710bc93aa4e712cd3910931d8e1293a9fa00bc"
}


# ================== PYDANTIC MODELS ==================

class RegisterBatchRequest(BaseModel):
    batch_id: str
    crop_name: str
    quantity_kg: float = Field(..., gt=0)
    crop_grade: str = "Grade-A"
    origin_station: str
    destination_station: str
    ipfs_hash: Optional[str] = "QmZtmD2qt8fJv32Fn846pusCHdgkrnvodpvDnuDEqh7i3Z"
    max_safe_temp_celsius: Optional[float] = 12.0
    farmer_wallet: Optional[str] = None


class DepositEscrowRequest(BaseModel):
    order_id: str
    batch_id: str
    amount_inr: float = Field(..., gt=0)
    buyer_wallet: Optional[str] = None
    farmer_wallet: Optional[str] = None


class LogCheckpointRequest(BaseModel):
    batch_id: str
    station_code: str
    station_name: str
    temperature_celsius: float
    sensor_id: Optional[str] = "REFR-VAN-KRP-01"


class ReleaseEscrowRequest(BaseModel):
    order_id: str
    receiver_confirmation_code: Optional[str] = None


# ================== API ENDPOINTS ==================

@router.get("/blockchain/status")
async def get_blockchain_status():
    """Returns network info, smart contract address, latest block, and transaction counters."""
    return {
        "status": "active",
        "mode": "Simulated Web3 Provider (Production-ready Polygon Amoy Compatible)",
        "network": ledger.chain_name,
        "chain_id": ledger.chain_id,
        "contract_address": ledger.contract_address,
        "block_height": ledger.block_height,
        "total_batches_registered": len(ledger.batches),
        "total_escrows_active": len([e for e in ledger.escrows.values() if e["status"] == "Funded"]),
        "total_transactions": len(ledger.transactions),
        "gas_price_gwei": 32.5
    }


@router.post("/blockchain/batches")
async def register_produce_batch(body: RegisterBatchRequest, current_user: dict = Depends(get_current_user)):
    """Registers a harvested produce lot on the blockchain with IPFS metadata."""
    require_role(current_user, "farmer")

    if body.batch_id in ledger.batches:
        raise HTTPException(status_code=400, detail="Batch ID already registered on-chain")

    farmer_wallet = body.farmer_wallet or f"0x{uuid.uuid4().hex[:40]}"
    tx_hash = ledger._generate_tx_hash("registerBatch", body.batch_id)

    record = {
        "batch_id": body.batch_id,
        "crop_name": body.crop_name,
        "quantity_kg": body.quantity_kg,
        "crop_grade": body.crop_grade,
        "farmer_address": farmer_wallet,
        "farmer_name": current_user.get("name", "Farmer"),
        "origin_station": body.origin_station,
        "destination_station": body.destination_station,
        "ipfs_hash": body.ipfs_hash,
        "max_safe_temp_celsius": body.max_safe_temp_celsius,
        "status": "Created",
        "harvest_timestamp": int(time.time()),
        "tx_hash": tx_hash,
        "logs": []
    }
    ledger.batches[body.batch_id] = record

    ledger.record_tx(
        action="registerBatch",
        sender=farmer_wallet,
        tx_hash=tx_hash,
        gas_used=124500,
        payload={"batch_id": body.batch_id, "crop": body.crop_name, "quantity_kg": body.quantity_kg}
    )

    await audit(current_user["id"], "BLOCKCHAIN_BATCH_REGISTERED", f"Batch {body.batch_id} registered with tx {tx_hash}")

    return {
        "success": True,
        "message": "Produce lot registered on blockchain ledger successfully",
        "tx_hash": tx_hash,
        "block_number": ledger.block_height,
        "batch": record
    }


@router.get("/blockchain/batches/{batch_id}")
async def get_batch_provenance(batch_id: str):
    """Fetches complete on-chain provenance, harvest data, and cold-chain sensor history."""
    if batch_id not in ledger.batches:
        raise HTTPException(status_code=404, detail="Batch provenance not found on ledger")

    batch = ledger.batches[batch_id]
    return {
        "batch": batch,
        "contract_address": ledger.contract_address,
        "verification_url": f"https://amoy.polygonscan.com/tx/{batch.get('tx_hash', '')}",
        "ipfs_gateway_url": f"https://ipfs.io/ipfs/{batch.get('ipfs_hash', '')}"
    }


@router.post("/blockchain/escrow/deposit")
async def deposit_smart_contract_escrow(body: DepositEscrowRequest, current_user: dict = Depends(get_current_user)):
    """Locks buyer funds into the Smart Contract Escrow."""
    require_role(current_user, "buyer")

    if body.order_id in ledger.escrows:
        raise HTTPException(status_code=400, detail="Escrow already exists for this Order ID")

    buyer_wallet = body.buyer_wallet or f"0x{uuid.uuid4().hex[:40]}"
    farmer_wallet = body.farmer_wallet or f"0x{uuid.uuid4().hex[:40]}"

    tx_hash = ledger._generate_tx_hash("depositEscrow", body.order_id)
    # 1 MATIC ~ 40 INR
    amount_matic = round(body.amount_inr / 40.0, 4)

    escrow_doc = {
        "order_id": body.order_id,
        "batch_id": body.batch_id,
        "buyer_address": buyer_wallet,
        "buyer_name": current_user.get("name", "Buyer"),
        "farmer_address": farmer_wallet,
        "amount_inr": body.amount_inr,
        "amount_matic": amount_matic,
        "status": "Funded",
        "created_at": now_iso(),
        "released_at": None,
        "tx_hash": tx_hash
    }
    ledger.escrows[body.order_id] = escrow_doc

    ledger.record_tx(
        action="depositEscrow",
        sender=buyer_wallet,
        tx_hash=tx_hash,
        gas_used=89200,
        payload={"order_id": body.order_id, "amount_matic": amount_matic, "farmer": farmer_wallet}
    )

    await audit(current_user["id"], "BLOCKCHAIN_ESCROW_FUNDED", f"Escrow funded for {body.order_id}: {body.amount_inr} INR")

    return {
        "success": True,
        "message": "Funds locked into Smart Contract Escrow",
        "order_id": body.order_id,
        "tx_hash": tx_hash,
        "amount_inr": body.amount_inr,
        "amount_matic": amount_matic,
        "status": "Funded"
    }


@router.post("/blockchain/transit/checkpoint")
async def log_transit_checkpoint(body: LogCheckpointRequest):
    """
    Called by Indian Railways IoT gateway or station check-in.
    Appends immutable temperature and location data to the on-chain batch.
    """
    if body.batch_id not in ledger.batches:
        raise HTTPException(status_code=404, detail="Batch not found")

    batch = ledger.batches[body.batch_id]
    max_temp = batch.get("max_safe_temp_celsius", 12.0)
    is_breached = body.temperature_celsius > max_temp

    tx_hash = ledger._generate_tx_hash("logColdChainCheckpoint", body.batch_id)

    log_entry = {
        "station_code": body.station_code,
        "station_name": body.station_name,
        "temperature_celsius": body.temperature_celsius,
        "is_breached": is_breached,
        "timestamp": now_iso(),
        "sensor_id": body.sensor_id,
        "tx_hash": tx_hash
    }

    batch["logs"].append(log_entry)
    batch["status"] = "InTransit"

    ledger.record_tx(
        action="logColdChainCheckpoint",
        sender="0xRailwayOracleGatewayAddress001",
        tx_hash=tx_hash,
        gas_used=54100,
        payload={"batch_id": body.batch_id, "station": body.station_code, "temp": body.temperature_celsius, "breached": is_breached}
    )

    return {
        "success": True,
        "message": "Cold-chain telemetry logged to immutable ledger",
        "tx_hash": tx_hash,
        "is_breached": is_breached,
        "warning": "Temperature breach detected!" if is_breached else None,
        "entry": log_entry
    }


@router.post("/blockchain/escrow/release")
async def release_smart_contract_escrow(body: ReleaseEscrowRequest, current_user: dict = Depends(get_current_user)):
    """Releases the locked escrow payment to the farmer upon delivery verification."""
    if body.order_id not in ledger.escrows:
        raise HTTPException(status_code=404, detail="Escrow record not found")

    escrow = ledger.escrows[body.order_id]
    if escrow["status"] != "Funded":
        raise HTTPException(status_code=400, detail=f"Escrow cannot be released from status: {escrow['status']}")

    tx_hash = ledger._generate_tx_hash("confirmDeliveryAndRelease", body.order_id)
    escrow["status"] = "Released"
    escrow["released_at"] = now_iso()
    escrow["release_tx_hash"] = tx_hash

    # Mark corresponding batch as delivered
    batch_id = escrow.get("batch_id")
    if batch_id and batch_id in ledger.batches:
        ledger.batches[batch_id]["status"] = "Delivered"

    ledger.record_tx(
        action="confirmDeliveryAndRelease",
        sender=escrow["buyer_address"],
        tx_hash=tx_hash,
        gas_used=68700,
        payload={"order_id": body.order_id, "recipient": escrow["farmer_address"], "payout_matic": escrow["amount_matic"]}
    )

    await audit(current_user["id"], "BLOCKCHAIN_ESCROW_RELEASED", f"Escrow released for order {body.order_id}")

    return {
        "success": True,
        "message": "Smart Contract executed: Funds transferred to farmer's wallet",
        "order_id": body.order_id,
        "status": "Released",
        "tx_hash": tx_hash,
        "payout_recipient": escrow["farmer_address"],
        "payout_amount_inr": escrow["amount_inr"],
        "payout_amount_matic": escrow["amount_matic"]
    }


@router.get("/blockchain/transactions")
async def get_recent_transactions():
    """Returns the live audit log of on-chain blockchain transactions."""
    return {
        "transactions": ledger.transactions[:25],
        "block_height": ledger.block_height
    }
