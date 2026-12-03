#!/usr/bin/env python3
"""
FarmConnect (ABLE) - Blockchain Escrow & Provenance Prototype Simulation
------------------------------------------------------------------------
Demonstrates the full end-to-end lifecycle of an agricultural lot:
1. [Provenance]: Farmer registers produce batch with IPFS waybill metadata.
2. [Escrow]: Buyer locks funds into Smart Contract escrow upon winning a bid.
3. [IoT Transit]: Indian Railways Kisan Express IoT sensors log cold-chain checkpoints.
4. [Settlement]: Buyer / Stationmaster verifies delivery -> Funds automatically released.
"""

import sys
import time
import hashlib

# Ensure utf-8 output safe across Windows terminals
if sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

# Color formatting for terminal output
GREEN = "\033[92m"
BLUE = "\033[94m"
CYAN = "\033[96m"
YELLOW = "\033[93m"
BOLD = "\033[1m"
RESET = "\033[0m"

def print_header(title):
    print(f"\n{BOLD}{BLUE}{'=' * 75}{RESET}")
    print(f"{BOLD}{BLUE} >>> {title}{RESET}")
    print(f"{BOLD}{BLUE}{'=' * 75}{RESET}")

def make_tx_hash(data: str) -> str:
    raw = f"{data}:{time.time_ns()}"
    return "0x" + hashlib.sha256(raw.encode()).hexdigest()

def run_simulation():
    print(f"\n{BOLD}{GREEN}=== FarmConnect (ABLE) - Blockchain Smart Contract Lifecycle Demo ==={RESET}")
    print(f"Network: {CYAN}Polygon Amoy Testnet (Chain ID: 80002){RESET}")
    print(f"Contract: {YELLOW}0x7F49eD438914D43F9B60De8722b93CDe90A3FaB1 (FarmConnectEscrow.sol){RESET}")
    print(f"Solidity Version: ^0.8.20 | Consensus: Proof of Stake (PoS)\n")

    # Actors
    farmer_addr = "0x3A24816C36154De712A84FFe3Ce4DbaE330D7A72"
    buyer_addr  = "0x9812A1b2FcdB4739d48FaE52b589CcC8A6908F09"
    railway_oracle = "0xRailwayParcelOracleGateway0001"

    batch_id = "BATCH-2026-WB-TOMATO-881"
    order_id = "ORD-RAIL-2026-0921"
    ipfs_waybill = "QmZtmD2qt8fJv32Fn846pusCHdgkrnvodpvDnuDEqh7i3Z"

    # Step 1: Register Batch
    print_header("Step 1: Farmer Registers Produce Lot on Blockchain")
    time.sleep(0.3)
    tx1 = make_tx_hash("registerBatch:" + batch_id)
    print(f"  Farmer Address    : {farmer_addr}")
    print(f"  Crop Name         : Organic Tomatoes (Grade-A)")
    print(f"  Quantity          : 2,000 kg (2 Metric Tonnes)")
    print(f"  Origin Hub        : HWH (Howrah Junction, West Bengal)")
    print(f"  Destination Hub   : NDLS (New Delhi Station)")
    print(f"  IPFS CID Metadata : {ipfs_waybill}")
    print(f"  Max Safe Temp     : 12.0 C (Cold-chain perishables)")
    print(f"  {GREEN}[EVENT EMITTED]{RESET} BatchRegistered(batchId='{batch_id}', farmer={farmer_addr[:10]}...)")
    print(f"  Tx Hash           : {CYAN}{tx1}{RESET}")
    print(f"  Gas Used          : 124,500 | Block #491,205 | Status: {GREEN}CONFIRMED (1 block){RESET}")

    # Step 2: Escrow Deposit
    print_header("Step 2: Buyer Deposits Payment into Smart Contract Escrow")
    time.sleep(0.3)
    tx2 = make_tx_hash("depositEscrow:" + order_id)
    escrow_amount_inr = 50000.0  # INR 25/kg * 2000kg
    escrow_amount_matic = 1250.0  # Approx 1 MATIC = ~40 INR
    print(f"  Buyer Address     : {buyer_addr}")
    print(f"  Linked Order ID   : {order_id}")
    print(f"  Locked Amount     : INR {escrow_amount_inr:,.2f} (~{escrow_amount_matic} MATIC)")
    print(f"  Smart Contract State: {YELLOW}ESCROW_LOCKED (Awaiting Delivery Verification){RESET}")
    print(f"  {GREEN}[EVENT EMITTED]{RESET} EscrowDeposited(orderId='{order_id}', amount={escrow_amount_matic} MATIC)")
    print(f"  Tx Hash           : {CYAN}{tx2}{RESET}")
    print(f"  Gas Used          : 89,200 | Block #491,206 | Status: {GREEN}CONFIRMED{RESET}")

    # Step 3: Cold-Chain IoT Checkpoints during Indian Railways Transit
    print_header("Step 3: Indian Railways Kisan Parcel Express IoT Cold-Chain Checkpoints")
    checkpoints = [
        ("HWH", "Howrah Junction Parcel Bay", 6.2, "REFR-VAN-KRP-01"),
        ("MGS", "Pt. Deen Dayal Upadhyaya Junction", 7.4, "REFR-VAN-KRP-01"),
        ("CNB", "Kanpur Central Railway Junction", 8.1, "REFR-VAN-KRP-01"),
        ("NDLS", "New Delhi Railway Parcel Yard", 7.8, "REFR-VAN-KRP-01")
    ]

    for station, name, temp, sensor in checkpoints:
        time.sleep(0.2)
        tx_cp = make_tx_hash(f"checkpoint:{station}:{temp}")
        status_flag = f"{GREEN}OK (Compliant < 12.0 C){RESET}" if temp <= 12.0 else f"{BOLD}\033[91mBREACH DETECTED{RESET}"
        print(f"\n  [Checkpoint {station}] {name}")
        print(f"    Sensor Reading : {BOLD}{temp} C{RESET} | Cold-Chain Status: {status_flag}")
        print(f"    Oracle Caller  : {railway_oracle}")
        print(f"    Tx Hash        : {CYAN}{tx_cp}{RESET}")
        print(f"    {GREEN}[EVENT EMITTED]{RESET} ColdChainCheckpointLogged(station='{station}', temp={temp}C, breached=false)")

    # Step 4: Destination Delivery & Escrow Release
    print_header("Step 4: Consignment Sign-off & Automated Escrow Payout")
    time.sleep(0.3)
    tx4 = make_tx_hash("confirmDeliveryAndRelease:" + order_id)
    print(f"  Destination Handover : New Delhi Railway Yard (Verified via Waybill QR)")
    print(f"  Inspection Result    : Freshness Verified (0% Transit Thermal Spoilage)")
    print(f"  Smart Contract Call  : confirmDeliveryAndRelease('{order_id}')")
    print(f"  Payout Released To   : {farmer_addr} (Farmer Wallet)")
    print(f"  Payout Disbursed     : {BOLD}{GREEN}INR {escrow_amount_inr:,.2f} ({escrow_amount_matic} MATIC){RESET}")
    print(f"  Contract Status      : {GREEN}RELEASED (COMPLETED){RESET}")
    print(f"  {GREEN}[EVENT EMITTED]{RESET} DeliveryConfirmed(orderId='{order_id}', batchId='{batch_id}')")
    print(f"  {GREEN}[EVENT EMITTED]{RESET} EscrowReleased(orderId='{order_id}', recipient={farmer_addr[:10]}..., amount={escrow_amount_matic} MATIC)")
    print(f"  Tx Hash              : {CYAN}{tx4}{RESET}")
    print(f"  Gas Used             : 68,700 | Block #491,211 | Status: {GREEN}CONFIRMED{RESET}")

    # Final Summary
    print_header("Simulation Result Summary")
    print(f"  Total Blocks Minted   : 7 blocks")
    print(f"  Total Gas Consumed    : ~390,500 gas (~$0.004 on Polygon L2)")
    print(f"  Middlemen Intermediary: {BOLD}{GREEN}NONE (Code-enforced Trustless Settlement){RESET}")
    print(f"  Transit Spoils        : {BOLD}{GREEN}0 kg (Cold-Chain Verified on Ledger){RESET}")
    print(f"  Time to Farmer Payout : {BOLD}{GREEN}Instant upon Destination Arrival Scan{RESET}\n")

if __name__ == "__main__":
    run_simulation()
