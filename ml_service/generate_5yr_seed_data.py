"""
5-Year Retail Historical Seed Data Generator for LEDGER POS
Generates ~1,826 days (Nov 2, 2021 to Nov 2, 2026) of realistic Indian Supermarket:
- Daily transactions & market baskets
- Multi-year festival demand peaks (Diwali, Holi, Eid, Navratri)
- Cash to UPI payment evolution (2021: 65% cash -> 2026: 18% cash)
- Cashier shift behavioral records (with calibrated fraud/leakage anomalies)
- FEFO batch movements & spoilage events
"""

import os
import sys
import json
import csv
import math
import random
from datetime import datetime, timedelta, date

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)

# ----------------------------------------------------------------------
# 1. Product Catalog Definitions
# ----------------------------------------------------------------------
PRODUCTS = [
    {"id": "prod-1", "sku": "DAI-AMUL-500", "name": "Amul Taaza Toned Milk 500ml", "category": "Dairy & Eggs", "cost": 25.5, "price": 27.0, "shelf_life": 2},
    {"id": "prod-2", "sku": "STA-TATA-1KG", "name": "Tata Salt Vacuum Evaporated 1kg", "category": "Staples & Grains", "cost": 22.0, "price": 28.0, "shelf_life": 365},
    {"id": "prod-3", "sku": "OIL-FORT-1L", "name": "Fortune Sunlite Refined Oil 1L", "category": "Edible Oils", "cost": 128.0, "price": 149.0, "shelf_life": 180},
    {"id": "prod-4", "sku": "PAC-MAGGI-70G", "name": "Maggi 2-Minute Masala Noodles 70g", "category": "Packaged Foods", "cost": 11.2, "price": 14.0, "shelf_life": 240},
    {"id": "prod-5", "sku": "BEV-TATA-TEA", "name": "Tata Tea Gold Leaf 500g", "category": "Beverages", "cost": 260.0, "price": 315.0, "shelf_life": 365},
    {"id": "prod-6", "sku": "STA-AASH-5KG", "name": "Aashirvaad Shudh Chakki Atta 5kg", "category": "Staples & Grains", "cost": 215.0, "price": 255.0, "shelf_life": 90},
    {"id": "prod-7", "sku": "DAI-AMUL-GHEE", "name": "Amul Pure Cow Ghee 1L Tin", "category": "Dairy & Eggs", "cost": 540.0, "price": 630.0, "shelf_life": 270},
    {"id": "prod-8", "sku": "SWT-BIK-GULAB", "name": "Bikano Gulab Jamun Tin 1kg", "category": "Sweets & Mithai", "cost": 180.0, "price": 240.0, "shelf_life": 180},
    {"id": "prod-9", "sku": "SNK-HALD-BHUJ", "name": "Haldiram Nagpur Aloo Bhujia 400g", "category": "Bakery & Snacks", "cost": 85.0, "price": 115.0, "shelf_life": 120},
    {"id": "prod-10", "sku": "DAI-EPIG-YOG", "name": "Epigamia Greek Yogurt Strawberry", "category": "Dairy & Eggs", "cost": 38.0, "price": 50.0, "shelf_life": 14},
    {"id": "prod-11", "sku": "BEV-REAL-MIX", "name": "Real Fruit Power Mixed Fruit 1L", "category": "Beverages", "cost": 95.0, "price": 130.0, "shelf_life": 180},
    {"id": "prod-12", "sku": "HOU-SURF-1KG", "name": "Surf Excel Easy Wash Detergent 1kg", "category": "Household & Cleaning", "cost": 110.0, "price": 138.0, "shelf_life": 730},
    {"id": "prod-13", "sku": "PER-DETT-SOAP", "name": "Dettol Original Bathing Soap 125g", "category": "Personal Care", "cost": 42.0, "price": 56.0, "shelf_life": 730},
    {"id": "prod-14", "sku": "SWT-CAD-HAMPER", "name": "Cadbury Celebrations Gift Hamper", "category": "Sweets & Mithai", "cost": 210.0, "price": 300.0, "shelf_life": 180},
    {"id": "prod-15", "sku": "STA-DAAW-RICE", "name": "Daawat Rozana Super Basmati Rice 5kg", "category": "Staples & Grains", "cost": 340.0, "price": 420.0, "shelf_life": 365},
    {"id": "prod-16", "sku": "SPI-EVER-GARAM", "name": "Everest Garam Masala 100g", "category": "Spices & Seasoning", "cost": 65.0, "price": 86.0, "shelf_life": 365},
]

CASHIERS = [
    {"id": "u-1", "name": "Vikram Malhotra", "role": "owner"},
    {"id": "u-2", "name": "Pooja Sharma", "role": "manager"},
    {"id": "u-3", "name": "Rahul Verma", "role": "cashier"},
    {"id": "u-4", "name": "Amit Kumar", "role": "cashier"}
]

# Historical Indian Festival Windows (2021 - 2026)
FESTIVAL_CALENDAR = {
    # Diwali dates (approx peak window)
    2021: {"diwali": date(2021, 11, 4), "holi": date(2021, 3, 28), "eid": date(2021, 5, 13), "navratri": date(2021, 10, 15)},
    2022: {"diwali": date(2022, 10, 24), "holi": date(2022, 3, 18), "eid": date(2022, 5, 2), "navratri": date(2022, 10, 4)},
    2023: {"diwali": date(2023, 11, 12), "holi": date(2023, 3, 7), "eid": date(2023, 4, 21), "navratri": date(2023, 10, 23)},
    2024: {"diwali": date(2024, 10, 31), "holi": date(2024, 3, 25), "eid": date(2024, 4, 10), "navratri": date(2024, 10, 12)},
    2025: {"diwali": date(2025, 10, 20), "holi": date(2025, 3, 14), "eid": date(2025, 3, 30), "navratri": date(2025, 10, 1)},
    2026: {"diwali": date(2026, 11, 8), "holi": date(2026, 3, 3), "eid": date(2026, 3, 20), "navratri": date(2026, 10, 20)},
}

def get_festival_lift(cur_date: date, category: str):
    """Calculates festival proximity and category multiplier."""
    year = cur_date.year
    fests = FESTIVAL_CALENDAR.get(year, FESTIVAL_CALENDAR[2026])
    multiplier = 1.0
    festival_name = "None"
    proximity_days = 999

    for fname, fdate in fests.items():
        delta = (cur_date - fdate).days
        if abs(delta) < abs(proximity_days):
            proximity_days = delta
            festival_name = fname

        # Active surge is 7 days leading up to festival and on the day
        if -7 <= delta <= 1:
            festival_name = fname
            if fname == "diwali":
                if category in ["Sweets & Mithai", "Dairy & Eggs", "Edible Oils"]:
                    multiplier = max(multiplier, 3.2 - abs(delta) * 0.25)
                elif category in ["Staples & Grains", "Beverages"]:
                    multiplier = max(multiplier, 2.0 - abs(delta) * 0.15)
            elif fname == "holi":
                if category in ["Bakery & Snacks", "Beverages", "Sweets & Mithai"]:
                    multiplier = max(multiplier, 2.6 - abs(delta) * 0.2)
            elif fname == "eid":
                if category in ["Dairy & Eggs", "Staples & Grains", "Spices & Seasoning"]:
                    multiplier = max(multiplier, 2.8 - abs(delta) * 0.22)
            elif fname == "navratri":
                if category in ["Dairy & Eggs", "Staples & Grains"]:
                    multiplier = max(multiplier, 2.2 - abs(delta) * 0.15)

    return multiplier, festival_name, proximity_days

def main():
    print("=" * 60)
    print("🚀 LEDGER: Generating 5-Year High-Fidelity Retail Seed Data")
    print("   Time horizon: 2021-11-02 to 2026-11-02 (~1,826 days)")
    print("=" * 60)

    start_date = date(2021, 11, 2)
    end_date = date(2026, 11, 2)
    total_days = (end_date - start_date).days + 1

    random.seed(42)

    daily_sales_records = []
    cashier_shift_records = []
    baskets_for_mba = []
    sample_transactions = []

    # Frequently bought together affinities
    basket_affinities = [
        ("prod-1", "prod-4"),   # Milk + Maggi
        ("prod-1", "prod-10"),  # Milk + Yogurt
        ("prod-6", "prod-3"),   # Atta + Oil
        ("prod-2", "prod-16"),  # Salt + Garam Masala
        ("prod-5", "prod-2"),   # Tea + Salt (household refill)
        ("prod-7", "prod-8"),   # Ghee + Gulab Jamun (festive)
        ("prod-14", "prod-8"),  # Hamper + Mithai (gifting)
        ("prod-9", "prod-11"),  # Bhujia + Juice (evening snacks)
        ("prod-15", "prod-7"),  # Basmati Rice + Ghee
        ("prod-12", "prod-13"), # Surf Excel + Dettol Soap
    ]

    cur_date = start_date
    tx_counter = 100000

    print(f"Synthesizing {total_days} days across 16 products and 4 cashiers...")

    day_idx = 0
    while cur_date <= end_date:
        dow = cur_date.weekday() # 0 = Monday, 6 = Sunday
        is_weekend = 1 if dow in [5, 6] else 0
        is_salary_week = 1 if cur_date.day <= 7 else 0

        # Yearly inflation & business growth trend (2021=1.0 -> 2026=1.55)
        year_frac = (cur_date - start_date).days / (total_days or 1)
        growth_trend = 1.0 + year_frac * 0.55

        # Digital payment share evolution over the 5 years
        # 2021: 25% UPI -> 2026: 75% UPI
        upi_prob = min(0.78, 0.25 + year_frac * 0.52)
        card_prob = 0.08
        cash_prob = max(0.14, 1.0 - (upi_prob + card_prob))

        # -------------------------------------------------------------
        # A. Generate Daily Sales per Product
        # -------------------------------------------------------------
        day_total_rev = 0.0
        day_total_units = 0

        for p in PRODUCTS:
            base_demand = 8.0
            cat = p["category"]
            if cat == "Dairy & Eggs":
                base_demand = 22.0
            elif cat == "Staples & Grains":
                base_demand = 12.0
            elif cat == "Bakery & Snacks":
                base_demand = 16.0
            elif cat == "Beverages":
                base_demand = 14.0
            elif cat == "Edible Oils":
                base_demand = 6.0
            elif cat == "Sweets & Mithai":
                base_demand = 3.5

            fest_lift, fest_name, fest_prox = get_festival_lift(cur_date, cat)

            # Day of week factor
            dow_mult = 1.45 if dow == 6 else 1.35 if dow == 5 else 1.15 if dow == 4 else 0.85 if dow == 0 else 1.0
            sal_mult = 1.25 if is_salary_week else 1.0

            # Summer / Winter season factor
            month = cur_date.month
            season_mult = 1.0
            if month in [4, 5, 6]: # Summer
                if cat == "Beverages":
                    season_mult = 1.55
                elif p["id"] == "prod-5": # Hot tea
                    season_mult = 0.75
            elif month in [11, 12, 1]: # Winter
                if p["id"] in ["prod-5", "prod-7"]: # Tea, Ghee
                    season_mult = 1.4

            noise = random.uniform(0.85, 1.18)
            units = int(round(base_demand * fest_lift * dow_mult * sal_mult * season_mult * growth_trend * noise))
            units = max(1, units)
            revenue = round(units * p["price"], 2)

            day_total_rev += revenue
            day_total_units += units

            daily_sales_records.append({
                "date": cur_date.isoformat(),
                "year": cur_date.year,
                "month": cur_date.month,
                "day_of_month": cur_date.day,
                "day_of_week": dow,
                "is_weekend": is_weekend,
                "is_salary_week": is_salary_week,
                "product_id": p["id"],
                "sku": p["sku"],
                "category": cat,
                "units_sold": units,
                "price": p["price"],
                "cost": p["cost"],
                "revenue": revenue,
                "festival": fest_name,
                "festival_lift": round(fest_lift, 2),
                "growth_factor": round(growth_trend, 3),
            })

        # -------------------------------------------------------------
        # B. Generate Market Baskets for Association Training
        # -------------------------------------------------------------
        # Generate 15-30 realistic customer baskets per day
        baskets_today_count = random.randint(18, 32)
        for b_i in range(baskets_today_count):
            basket_items = []
            # Trigger affinity pair with 60% probability
            if random.random() < 0.60:
                pair = random.choice(basket_affinities)
                basket_items.extend(list(pair))
            else:
                p_pick = random.choice(PRODUCTS)
                basket_items.append(p_pick["id"])

            # Add 1-3 random companion products
            extra_count = random.randint(1, 3)
            extras = random.sample([p["id"] for p in PRODUCTS if p["id"] not in basket_items], extra_count)
            basket_items.extend(extras)

            baskets_for_mba.append({
                "date": cur_date.isoformat(),
                "items": basket_items
            })

            # Save a subset of realistic full transactions
            if day_idx % 4 == 0 and b_i < 3:
                tx_counter += 1
                pm_roll = random.random()
                pay_method = "upi" if pm_roll < upi_prob else "card" if pm_roll < (upi_prob + card_prob) else "cash"
                subtotal = 0.0
                cart_items = []
                for pid in basket_items:
                    prod_info = next(pr for pr in PRODUCTS if pr["id"] == pid)
                    q = random.randint(1, 3)
                    tot = prod_info["price"] * q
                    subtotal += tot
                    cart_items.append({
                        "productId": prod_info["id"],
                        "productName": prod_info["name"],
                        "sku": prod_info["sku"],
                        "quantity": q,
                        "unitPrice": prod_info["price"],
                        "totalAmount": tot
                    })

                cashier_chosen = random.choice(CASHIERS)
                sample_transactions.append({
                    "id": f"tx-seed-{tx_counter}",
                    "invoiceNumber": f"INV-BR1-{cur_date.year}-{tx_counter}",
                    "date": f"{cur_date.isoformat()}T{random.randint(9, 21):02d}:{random.randint(0, 59):02d}:00Z",
                    "cashierId": cashier_chosen["id"],
                    "cashierName": cashier_chosen["name"],
                    "items": cart_items,
                    "subtotal": round(subtotal, 2),
                    "grandTotal": round(subtotal, 2),
                    "payment": {"method": pay_method},
                    "status": "completed"
                })

        # -------------------------------------------------------------
        # C. Generate Cashier Daily Shift Records (with Leakage Anomalies)
        # -------------------------------------------------------------
        # Each day has 2-3 cashier shifts
        active_cashiers = random.sample(CASHIERS, 2)
        for c in active_cashiers:
            cid = c["id"]
            # Normal shift baseline
            sales_cnt = random.randint(30, 75)
            void_cnt = int(round(sales_cnt * random.uniform(0.01, 0.04))) # 1-4% normal void rate
            tot_sales = round(sales_cnt * random.uniform(220, 380), 2)
            disc_sum = round(tot_sales * random.uniform(0.01, 0.04), 2)
            max_disc = round(random.uniform(5.0, 15.0), 1)
            kicks = 0
            edits = random.randint(0, 1) if random.random() < 0.15 else 0
            after_hours = 0
            cash_sales = int(round(sales_cnt * cash_prob))
            upi_sales = sales_cnt - cash_sales

            # Inject calibrated anomalies for ML to detect:
            # Rahul Verma (u-3) had a fraudulent period in Aug-Sep 2024
            if cid == "u-3" and (date(2024, 8, 1) <= cur_date <= date(2024, 9, 15)):
                if random.random() < 0.65:
                    void_cnt = int(round(sales_cnt * random.uniform(0.16, 0.28))) # High void rate!
                    kicks = random.randint(4, 9) # Drawer kicks!
                    max_disc = round(random.uniform(30.0, 50.0), 1)
                    edits = random.randint(3, 6)

            # Amit Kumar (u-4) had after-hours and sweet-hearting discounts in Feb 2025
            if cid == "u-4" and (date(2025, 2, 1) <= cur_date <= date(2025, 2, 28)):
                if random.random() < 0.55:
                    after_hours = random.randint(3, 8)
                    max_disc = round(random.uniform(28.0, 45.0), 1)
                    disc_sum = round(tot_sales * random.uniform(0.12, 0.22), 2)
                    kicks = random.randint(3, 7)

            cashier_shift_records.append({
                "cashier_id": cid,
                "cashier_name": c["name"],
                "date": cur_date.isoformat(),
                "sales_count": sales_cnt,
                "void_count": void_cnt,
                "total_sales_amount": tot_sales,
                "discount_sum": disc_sum,
                "max_discount_pct": max_disc,
                "no_sale_drawer_kicks": kicks,
                "post_payment_edits": edits,
                "after_hours_transactions": after_hours,
                "cash_sales_count": cash_sales,
                "upi_card_sales_count": upi_sales
            })

        cur_date += timedelta(days=1)
        day_idx += 1

    # -------------------------------------------------------------
    # D. Save Output Datasets
    # -------------------------------------------------------------
    print(f"\nWriting datasets to {DATA_DIR}...")

    # 1. Daily Sales CSV (for time-series forecasting regression)
    csv_path = os.path.join(DATA_DIR, "daily_sales_5yr.csv")
    fieldnames = list(daily_sales_records[0].keys())
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(daily_sales_records)
    print(f"  ✓ Saved {len(daily_sales_records):,} daily product sales records -> {csv_path}")

    # 2. Cashier Shift Records JSON (for Isolation Forest fraud detection)
    shifts_path = os.path.join(DATA_DIR, "cashier_shifts_5yr.json")
    with open(shifts_path, "w", encoding="utf-8") as f:
        json.dump(cashier_shift_records, f, indent=2)
    print(f"  ✓ Saved {len(cashier_shift_records):,} cashier shift records -> {shifts_path}")

    # 3. Market Baskets JSON (for Market Basket Analysis / Association Rules)
    mba_path = os.path.join(DATA_DIR, "market_baskets_5yr.json")
    with open(mba_path, "w", encoding="utf-8") as f:
        json.dump(baskets_for_mba, f)
    print(f"  ✓ Saved {len(baskets_for_mba):,} customer baskets -> {mba_path}")

    # 4. Sample Transactions JSON
    tx_path = os.path.join(DATA_DIR, "transactions_sample_5yr.json")
    with open(tx_path, "w", encoding="utf-8") as f:
        json.dump(sample_transactions, f, indent=2)
    print(f"  ✓ Saved {len(sample_transactions):,} realistic sample transactions -> {tx_path}")

    # Summary Statistics
    total_sales_val = sum(r["revenue"] for r in daily_sales_records)
    total_units_val = sum(r["units_sold"] for r in daily_sales_records)
    print("\n" + "=" * 60)
    print(f"📊 5-Year Dataset Summary:")
    print(f"   Total Days:               {total_days} days (2021-11-02 to 2026-11-02)")
    print(f"   Total Units Sold:         {total_units_val:,}")
    print(f"   Total Gross Revenue:      ₹{total_sales_val:,.2f}")
    print(f"   Cashier Shifts Evaluated: {len(cashier_shift_records):,}")
    print(f"   Market Baskets Logged:    {len(baskets_for_mba):,}")
    print("=" * 60)

if __name__ == "__main__":
    main()
