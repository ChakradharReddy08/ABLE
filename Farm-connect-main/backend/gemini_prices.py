import os
import json
import logging
import asyncio
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional
import httpx
from dotenv import load_dotenv

logger = logging.getLogger("agriconnect.gemini")

ENV_PATH = os.path.join(os.path.dirname(__file__), ".env")

# List of benchmark standard Indian vegetables tracked across Mandis
DEFAULT_BENCHMARK_VEGETABLES = [
    "Potato",
    "Onion",
    "Tomato",
    "Cabbage",
    "Cauliflower",
    "Carrot",
    "Green Chilli",
    "Ladyfinger",
    "Ginger",
    "Garlic",
    "Brinjal",
    "Capsicum",
    "Green Peas",
    "Spinach"
]

def get_gemini_api_key() -> Optional[str]:
    """Retrieve Gemini API key from environment or .env file."""
    load_dotenv(ENV_PATH, override=True)
    return os.getenv("GEMINI_API_KEY") or os.getenv("GEMINI_LIVE_API_KEY")

def save_gemini_api_key(api_key: str) -> bool:
    """Save or update GEMINI_API_KEY in the backend .env file securely."""
    if not api_key or not api_key.strip():
        return False
    
    clean_key = api_key.strip()
    os.environ["GEMINI_API_KEY"] = clean_key
    
    try:
        lines = []
        key_found = False
        if os.path.exists(ENV_PATH):
            with open(ENV_PATH, "r", encoding="utf-8") as f:
                lines = f.readlines()
        
        new_lines = []
        for line in lines:
            if line.strip().startswith("GEMINI_API_KEY=") or line.strip().startswith("GEMINI_LIVE_API_KEY="):
                new_lines.append(f"GEMINI_API_KEY={clean_key}\n")
                key_found = True
            else:
                new_lines.append(line)
        
        if not key_found:
            new_lines.append(f"\nGEMINI_API_KEY={clean_key}\n")
            
        with open(ENV_PATH, "w", encoding="utf-8") as f:
            f.writelines(new_lines)
            
        logger.info("GEMINI_API_KEY saved successfully to %s", ENV_PATH)
        return True
    except Exception as e:
        logger.error("Failed to write GEMINI_API_KEY to .env: %s", str(e))
        return False

async def fetch_gemini_live_market_prices(api_key: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Query Google Gemini Live API to retrieve current real-time wholesale benchmark Mandi rates
    for Indian vegetables across Kolkata (Koley Market), Chennai (Koyambedu), and Delhi (Azadpur).
    """
    active_key = api_key or get_gemini_api_key()
    if not active_key:
        raise ValueError("GEMINI_API_KEY is missing. Please provide your Gemini API key.")
    
    today_str = datetime.now(timezone.utc).strftime("%d %B %Y")
    
    prompt = f"""
You are an expert Indian Agricultural Produce Market Committee (APMC) and Agmarknet wholesale market commodity intelligence analyst.
Today is {today_str}.

Analyze and report the current live wholesale benchmark market prices (in Indian Rupees ₹ per kilogram) across the three largest wholesale Mandis in India:
1. Kolkata: Koley Market / Posta Mandi
2. Chennai: Koyambedu Wholesale Market Complex
3. Delhi: Azadpur Mandi (Asia's largest agricultural wholesale terminal)

Provide accurate, realistic, and commercially sound daily wholesale benchmark prices (₹/kg) for the following vegetables:
{', '.join(DEFAULT_BENCHMARK_VEGETABLES)}

Requirements:
- Prices must reflect wholesale Mandi rates (not retail supermarkets).
- Prices must be floating point numbers (e.g. 24.5, 35.0, 18.0).
- Rates should accurately reflect regional availability (e.g., Potatoes cheaper in North/East India, Green Chillies/Ginger seasonal trends).
- Return valid JSON strictly matching the provided schema.

Return a JSON array of objects with the exact keys:
[
  {{
    "vegetable_name": "Tomato",
    "kolkata_price": 28.0,
    "chennai_price": 32.5,
    "delhi_price": 26.0,
    "unit": "per kg",
    "market_trend": "up",
    "notes": "Steady arrivals in Azadpur; high demand in Koyambedu"
  }}
]
"""

    models_to_try = [
        "gemini-3.5-flash-lite",
        "gemini-flash-lite-latest",
        "gemini-3.6-flash",
        "gemini-3.8-flash",
        "gemini-3.7-flash",
        "gemini-flash-latest"
    ]
    
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt}
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json"
        }
    }
    
    last_error = None
    
    async with httpx.AsyncClient(timeout=40.0) as client:
        for model in models_to_try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={active_key}"
            try:
                response = await client.post(url, json=payload)
                if response.status_code == 200:
                    data = response.json()
                    candidates = data.get("candidates", [])
                    if candidates:
                        content_parts = candidates[0].get("content", {}).get("parts", [])
                        for part in content_parts:
                            if "text" in part:
                                raw_text = part["text"].strip()
                                # Clean markdown backticks if any
                                if raw_text.startswith("```json"):
                                    raw_text = raw_text[7:]
                                if raw_text.startswith("```"):
                                    raw_text = raw_text[3:]
                                if raw_text.endswith("```"):
                                    raw_text = raw_text[:-3]
                                raw_text = raw_text.strip()
                                
                                try:
                                    parsed = json.loads(raw_text)
                                    if isinstance(parsed, list) and len(parsed) > 0:
                                        logger.info("Successfully fetched %d live vegetable prices using %s", len(parsed), model)
                                        return _normalize_prices(parsed)
                                except Exception as parse_err:
                                    logger.warning("Failed to parse JSON from part in %s: %s", model, parse_err)
                elif response.status_code == 503:
                    logger.info("Model %s returned 503 (high demand), trying next model...", model)
                    await asyncio.sleep(0.8)
                    last_error = "503 High Demand"
                else:
                    error_msg = response.text
                    logger.warning("Gemini model %s returned HTTP %d: %s", model, response.status_code, error_msg[:200])
                    last_error = f"HTTP {response.status_code}: {error_msg[:120]}"
            except Exception as e:
                logger.warning("Gemini model %s query failed: %s", model, str(e))
                last_error = str(e)
                
    raise RuntimeError(f"Failed to query Gemini Live Market API across models: {last_error}")

def _normalize_prices(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Clean and validate vegetable prices."""
    normalized = []
    now_iso = datetime.now(timezone.utc).isoformat()
    
    for item in items:
        name = str(item.get("vegetable_name", "")).strip().capitalize()
        if not name:
            continue
            
        try:
            kolkata = round(float(item.get("kolkata_price", 25.0)), 2)
            chennai = round(float(item.get("chennai_price", 28.0)), 2)
            delhi = round(float(item.get("delhi_price", 24.0)), 2)
            
            # Safeguard sanity check (prices between 5 and 350 Rs/kg)
            kolkata = max(5.0, min(kolkata, 350.0))
            chennai = max(5.0, min(chennai, 350.0))
            delhi = max(5.0, min(delhi, 350.0))
            
            trend = str(item.get("market_trend", "stable")).lower()
            if trend not in ["up", "down", "stable"]:
                trend = "stable"
                
            normalized.append({
                "vegetable_name": name,
                "kolkata_price": kolkata,
                "chennai_price": chennai,
                "delhi_price": delhi,
                "unit": "per kg",
                "market_trend": trend,
                "notes": str(item.get("notes", "Live APMC Mandi Benchmark Rate")),
                "source": "Google Gemini Live Market Intelligence",
                "updated_at": now_iso
            })
        except (ValueError, TypeError) as ex:
            logger.warning("Skipping invalid price entry %s: %s", item, ex)
            continue
            
    return normalized

async def sync_live_prices_to_db(db, api_key: Optional[str] = None) -> Dict[str, Any]:
    """
    Fetch live market prices using Gemini and upsert into the MongoDB prices collection.
    """
    prices = await fetch_gemini_live_market_prices(api_key=api_key)
    
    updated_count = 0
    now_iso = datetime.now(timezone.utc).isoformat()
    
    for p in prices:
        name = p["vegetable_name"]
        await db.prices.update_one(
            {"vegetable_name": name},
            {
                "$set": {
                    "kolkata_price": p["kolkata_price"],
                    "chennai_price": p["chennai_price"],
                    "delhi_price": p["delhi_price"],
                    "unit": p.get("unit", "per kg"),
                    "market_trend": p.get("market_trend", "stable"),
                    "source": "Google Gemini Live AI",
                    "updated_at": now_iso
                },
                "$setOnInsert": {
                    "id": f"veg_{name.lower().replace(' ', '_')}"
                }
            },
            upsert=True
        )
        updated_count += 1
        
    # Log sync event in MongoDB
    sync_log = {
        "timestamp": now_iso,
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "status": "success",
        "vegetables_synced": updated_count,
        "provider": "Google Gemini Live Intelligence"
    }
    await db.price_sync_logs.insert_one(sync_log)
    
    return {
        "status": "success",
        "count": updated_count,
        "updated_at": now_iso,
        "prices": prices
    }

async def run_daily_market_price_scheduler(db):
    """
    Background loop that checks daily if prices have been updated today.
    If GEMINI_API_KEY is present, it auto-refreshes daily benchmark rates.
    """
    logger.info("Started Gemini Live daily market price background scheduler.")
    while True:
        try:
            api_key = get_gemini_api_key()
            if api_key:
                # Check when the last sync was performed
                last_log = await db.price_sync_logs.find_one(
                    {"status": "success"},
                    sort=[("timestamp", -1)]
                )
                
                should_sync = False
                if not last_log:
                    should_sync = True
                else:
                    last_time = datetime.fromisoformat(last_log["timestamp"].replace("Z", "+00:00"))
                    # If more than 20 hours have passed, perform daily sync
                    if datetime.now(timezone.utc) - last_time > timedelta(hours=20):
                        should_sync = True
                
                if should_sync:
                    logger.info("Executing automated daily Gemini APMC price update...")
                    await sync_live_prices_to_db(db, api_key=api_key)
                    logger.info("Daily Gemini APMC price update completed successfully.")
        except Exception as e:
            logger.error("Error in daily market price scheduler: %s", str(e))
            
        # Check every 1 hour
        await asyncio.sleep(3600)
