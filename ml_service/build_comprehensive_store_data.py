"""
Builds comprehensive, realistic 5-Year `data.json` for LEDGER Grocery Store POS
Includes:
- Products catalog
- Suppliers
- 5-Year Purchase Orders (POs)
- 5-Year Transactions (Sales bills)
- FEFO Batches & Expiry data
- Yearly Aggregates (2021 - 2026)
- Monthly Aggregates (60 months)
- Daily Sales Summary (1,827 days)
- Cashier Shifts & Cash Register audits
- Customers & Khata ledgers
"""

import os
import sys
import json
import random
from datetime import datetime, timedelta, date

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT_DATA_JSON = os.path.join(BASE_DIR, "data.json")
SRC_DATA_JSON = os.path.join(BASE_DIR, "src", "data", "data.json")
SERVER_DATA_DIR = os.path.join(BASE_DIR, "server", "data")
os.makedirs(SERVER_DATA_DIR, exist_ok=True)
SERVER_DATA_JSON = os.path.join(SERVER_DATA_DIR, "data.json")

random.seed(42)

# 1. Master Suppliers
SUPPLIERS = [
    {
        "id": "sup-1",
        "name": "Gujarat Co-operative Milk Marketing Federation (Amul)",
        "contactPerson": "Suresh Patel",
        "phone": "+91 98250 12345",
        "email": "orders@amuldairy.coop",
        "gstin": "24AAACG1234F1Z5",
        "address": "Amul Dairy Road, Anand, Gujarat - 388001",
        "paymentTerms": "Net 15 Days",
        "averageLeadTimeDays": 1,
        "categoriesSupplied": ["Dairy & Eggs"],
        "rating": 4.9
    },
    {
        "id": "sup-2",
        "name": "Tata Consumer Products Ltd",
        "contactPerson": "Rajeev Nair",
        "phone": "+91 98111 87654",
        "email": "supply@tataconsumer.com",
        "gstin": "27AAACT9876C1Z2",
        "address": "Kirloskar Business Park, Bengaluru - 560024",
        "paymentTerms": "Net 30 Days",
        "averageLeadTimeDays": 3,
        "categoriesSupplied": ["Staples & Grains", "Beverages"],
        "rating": 4.8
    },
    {
        "id": "sup-3",
        "name": "Adani Wilmar Logistics",
        "contactPerson": "Manish Shah",
        "phone": "+91 97234 54321",
        "email": "distribution@adaniwilmar.in",
        "gstin": "24AAACA5555L1Z8",
        "address": "Fortune House, Navrangpura, Ahmedabad - 380009",
        "paymentTerms": "Net 21 Days",
        "averageLeadTimeDays": 4,
        "categoriesSupplied": ["Edible Oils", "Staples & Grains"],
        "rating": 4.7
    },
    {
        "id": "sup-4",
        "name": "Nestlé India Distribution Hub",
        "contactPerson": "Karan Mehra",
        "phone": "+91 98765 43210",
        "email": "retaildesk@in.nestle.com",
        "gstin": "07AAACN3333E1Z4",
        "address": "Connaught Place, New Delhi - 110001",
        "paymentTerms": "Net 30 Days",
        "averageLeadTimeDays": 2,
        "categoriesSupplied": ["Packaged Foods", "Beverages"],
        "rating": 4.9
    },
    {
        "id": "sup-5",
        "name": "Hindustan Unilever Ltd (HUL)",
        "contactPerson": "Deepak Joshi",
        "phone": "+91 99887 66554",
        "email": "supplychain@hul.com",
        "gstin": "27AAACH1111B1Z9",
        "address": "Andheri East, Mumbai - 400099",
        "paymentTerms": "Net 30 Days",
        "averageLeadTimeDays": 3,
        "categoriesSupplied": ["Personal Care", "Household & Cleaning"],
        "rating": 4.6
    }
]

# 2. Master Products Catalog
PRODUCTS = [
    {"id": "prod-1", "sku": "DAI-AMUL-500", "barcode": "8901262010051", "name": "Amul Taaza Fresh Toned Milk 500ml", "brand": "Amul", "category": "Dairy & Eggs", "unit": "pack", "hsnCode": "0401", "purchasePrice": 25.5, "sellingPrice": 27.0, "mrp": 27.0, "taxRate": 0, "minStockLevel": 20, "targetStockLevel": 80, "currentStock": 45, "supplierId": "sup-1", "shelfLifeDays": 2},
    {"id": "prod-2", "sku": "STA-TATA-1KG", "barcode": "8901030777123", "name": "Tata Salt Vacuum Evaporated Iodized 1kg", "brand": "Tata", "category": "Staples & Grains", "unit": "kg", "hsnCode": "2501", "purchasePrice": 22.0, "sellingPrice": 28.0, "mrp": 28.0, "taxRate": 0, "minStockLevel": 25, "targetStockLevel": 100, "currentStock": 60, "supplierId": "sup-2", "shelfLifeDays": 365},
    {"id": "prod-3", "sku": "OIL-FORT-1L", "barcode": "8906007281014", "name": "Fortune Sunlite Refined Sunflower Oil 1L", "brand": "Fortune", "category": "Edible Oils", "unit": "liter", "hsnCode": "1512", "purchasePrice": 128.0, "sellingPrice": 149.0, "mrp": 160.0, "taxRate": 5, "minStockLevel": 15, "targetStockLevel": 60, "currentStock": 38, "supplierId": "sup-3", "shelfLifeDays": 180},
    {"id": "prod-4", "sku": "PAC-MAGGI-70G", "barcode": "8901058852391", "name": "Maggi 2-Minute Masala Instant Noodles 70g", "brand": "Nestle", "category": "Packaged Foods", "unit": "pack", "hsnCode": "1902", "purchasePrice": 11.2, "sellingPrice": 14.0, "mrp": 14.0, "taxRate": 12, "minStockLevel": 40, "targetStockLevel": 150, "currentStock": 95, "supplierId": "sup-4", "shelfLifeDays": 240},
    {"id": "prod-5", "sku": "BEV-TATA-TEA", "barcode": "8901030383124", "name": "Tata Tea Gold Leaf Pouch 500g", "brand": "Tata", "category": "Beverages", "unit": "pack", "hsnCode": "0902", "purchasePrice": 260.0, "sellingPrice": 315.0, "mrp": 330.0, "taxRate": 5, "minStockLevel": 12, "targetStockLevel": 50, "currentStock": 26, "supplierId": "sup-2", "shelfLifeDays": 365},
    {"id": "prod-6", "sku": "STA-AASH-5KG", "barcode": "8901725181222", "name": "Aashirvaad Shudh Chakki Whole Wheat Atta 5kg", "brand": "Aashirvaad", "category": "Staples & Grains", "unit": "pack", "hsnCode": "1101", "purchasePrice": 215.0, "sellingPrice": 255.0, "mrp": 270.0, "taxRate": 0, "minStockLevel": 15, "targetStockLevel": 60, "currentStock": 32, "supplierId": "sup-2", "shelfLifeDays": 90},
    {"id": "prod-7", "sku": "DAI-AMUL-GHEE", "barcode": "8901262020012", "name": "Amul Pure Cow Ghee 1L Tin", "brand": "Amul", "category": "Dairy & Eggs", "unit": "liter", "hsnCode": "0405", "purchasePrice": 540.0, "sellingPrice": 630.0, "mrp": 650.0, "taxRate": 12, "minStockLevel": 10, "targetStockLevel": 40, "currentStock": 22, "supplierId": "sup-1", "shelfLifeDays": 270},
    {"id": "prod-8", "sku": "SWT-BIK-GULAB", "barcode": "8906007289999", "name": "Bikano Gulab Jamun Sweet Tin 1kg", "brand": "Bikano", "category": "Sweets & Mithai", "unit": "pack", "hsnCode": "2106", "purchasePrice": 180.0, "sellingPrice": 240.0, "mrp": 250.0, "taxRate": 5, "minStockLevel": 8, "targetStockLevel": 30, "currentStock": 16, "supplierId": "sup-4", "shelfLifeDays": 180},
    {"id": "prod-9", "sku": "SNK-HALD-BHUJ", "barcode": "8901262077771", "name": "Haldiram Nagpur Aloo Bhujia 400g", "brand": "Haldiram", "category": "Bakery & Snacks", "unit": "pack", "hsnCode": "2106", "purchasePrice": 85.0, "sellingPrice": 115.0, "mrp": 120.0, "taxRate": 12, "minStockLevel": 20, "targetStockLevel": 80, "currentStock": 44, "supplierId": "sup-4", "shelfLifeDays": 120},
    {"id": "prod-10", "sku": "DAI-EPIG-YOG", "barcode": "8906077380123", "name": "Epigamia Greek Yogurt Strawberry 90g", "brand": "Epigamia", "category": "Dairy & Eggs", "unit": "cup", "hsnCode": "0403", "purchasePrice": 38.0, "sellingPrice": 50.0, "mrp": 50.0, "taxRate": 5, "minStockLevel": 10, "targetStockLevel": 40, "currentStock": 28, "supplierId": "sup-1", "shelfLifeDays": 14},
    {"id": "prod-11", "sku": "BEV-REAL-MIX", "barcode": "8901262099999", "name": "Real Fruit Power Mixed Fruit Juice 1L", "brand": "Real", "category": "Beverages", "unit": "pack", "hsnCode": "2202", "purchasePrice": 95.0, "sellingPrice": 130.0, "mrp": 135.0, "taxRate": 12, "minStockLevel": 15, "targetStockLevel": 50, "currentStock": 31, "supplierId": "sup-4", "shelfLifeDays": 180},
    {"id": "prod-12", "sku": "HOU-SURF-1KG", "barcode": "8901030381014", "name": "Surf Excel Easy Wash Detergent Powder 1kg", "brand": "HUL", "category": "Household & Cleaning", "unit": "kg", "hsnCode": "3402", "purchasePrice": 110.0, "sellingPrice": 138.0, "mrp": 145.0, "taxRate": 18, "minStockLevel": 15, "targetStockLevel": 60, "currentStock": 32, "supplierId": "sup-5", "shelfLifeDays": 730},
    {"id": "prod-13", "sku": "PER-DETT-SOAP", "barcode": "8901030111222", "name": "Dettol Original Bathing Soap Bar 125g", "brand": "Reckitt", "category": "Personal Care", "unit": "bar", "hsnCode": "3401", "purchasePrice": 42.0, "sellingPrice": 56.0, "mrp": 58.0, "taxRate": 18, "minStockLevel": 20, "targetStockLevel": 80, "currentStock": 48, "supplierId": "sup-5", "shelfLifeDays": 730},
    {"id": "prod-14", "sku": "SWT-CAD-HAMPER", "barcode": "8901262044444", "name": "Cadbury Celebrations Rich Dry Fruit Gift Hamper", "brand": "Cadbury", "category": "Sweets & Mithai", "unit": "box", "hsnCode": "1806", "purchasePrice": 210.0, "sellingPrice": 300.0, "mrp": 325.0, "taxRate": 18, "minStockLevel": 8, "targetStockLevel": 35, "currentStock": 14, "supplierId": "sup-4", "shelfLifeDays": 180},
    {"id": "prod-15", "sku": "STA-DAAW-RICE", "barcode": "8901030888999", "name": "Daawat Rozana Super Basmati Rice 5kg", "brand": "Daawat", "category": "Staples & Grains", "unit": "pack", "hsnCode": "1006", "purchasePrice": 340.0, "sellingPrice": 420.0, "mrp": 450.0, "taxRate": 5, "minStockLevel": 10, "targetStockLevel": 45, "currentStock": 21, "supplierId": "sup-2", "shelfLifeDays": 365},
    {"id": "prod-16", "sku": "SPI-EVER-GARAM", "barcode": "8901262066666", "name": "Everest Pure Garam Masala Box 100g", "brand": "Everest", "category": "Spices & Seasoning", "unit": "box", "hsnCode": "0910", "purchasePrice": 65.0, "sellingPrice": 86.0, "mrp": 90.0, "taxRate": 5, "minStockLevel": 15, "targetStockLevel": 60, "currentStock": 35, "supplierId": "sup-2", "shelfLifeDays": 365}
]

# 3. Staff / Cashiers
EMPLOYEES = [
    {"id": "u-1", "name": "Vikram Malhotra", "role": "owner", "pin": "1234", "email": "vikram.owner@ledger-retail.com"},
    {"id": "u-2", "name": "Pooja Sharma", "role": "manager", "pin": "2345", "email": "pooja.manager@ledger-retail.com"},
    {"id": "u-3", "name": "Rahul Verma", "role": "cashier", "pin": "3456", "email": "rahul.cashier@ledger-retail.com"},
    {"id": "u-4", "name": "Amit Kumar", "role": "cashier", "pin": "4567", "email": "amit.cashier@ledger-retail.com"}
]

# 4. Generate 5-Year Chronological Timeline (2021-11-02 to 2026-11-02)
def generate_5yr_timeline():
    start_date = date(2021, 11, 2)
    end_date = date(2026, 11, 2)
    cur_date = start_date

    daily_timeline = []
    monthly_accumulators = {}
    yearly_accumulators = {}

    while cur_date <= end_date:
        d_str = cur_date.isoformat()
        y = cur_date.year
        m_key = f"{y}-{cur_date.month:02d}"

        if y not in yearly_accumulators:
            yearly_accumulators[y] = {
                "year": y, "grossSales": 0.0, "cogs": 0.0, "netProfit": 0.0,
                "unitsSold": 0, "orderCount": 0, "upiSales": 0.0, "cashSales": 0.0,
                "cardSales": 0.0, "taxCollected": 0.0, "discountsGiven": 0.0, "spoilageLoss": 0.0
            }

        if m_key not in monthly_accumulators:
            monthly_accumulators[m_key] = {
                "month": m_key, "year": y, "grossSales": 0.0, "netProfit": 0.0,
                "unitsSold": 0, "orderCount": 0, "upiSales": 0.0, "cashSales": 0.0,
                "spoilageLoss": 0.0, "activeFestival": "None"
            }

        dow = cur_date.weekday()
        dom = cur_date.day
        is_wknd = 1 if dow in [5, 6] else 0
        is_sal = 1 if dom <= 7 else 0

        # Annual growth factor: 1.0 (2021) -> 1.55 (2026)
        growth = 1.0 + ((cur_date - start_date).days / 1827.0) * 0.55

        # Festival lift
        fest_lift = 1.0
        active_fest = "None"
        month_num = cur_date.month

        # Diwali (Oct/Nov)
        if (month_num in [10, 11] and 20 <= dom <= 31) or (month_num == 11 and dom <= 12):
            fest_lift = 2.4
            active_fest = "Diwali"
        # Holi (March)
        elif month_num == 3 and 10 <= dom <= 24:
            fest_lift = 1.9
            active_fest = "Holi"
        # Eid (April or March)
        elif month_num in [3, 4, 5] and 15 <= dom <= 28:
            fest_lift = 1.7
            active_fest = "Eid"

        dow_mult = 1.45 if dow == 6 else 1.35 if dow == 5 else 0.85 if dow == 0 else 1.0
        sal_mult = 1.25 if is_sal else 1.0
        noise = random.uniform(0.9, 1.15)

        day_units = int(round(180 * growth * fest_lift * dow_mult * sal_mult * noise))
        day_sales = round(day_units * 202.5, 2)
        day_cogs = round(day_sales * 0.77, 2)
        day_profit = round(day_sales - day_cogs, 2)
        day_orders = max(15, int(round(day_units / 4.2)))

        # UPI vs Cash share evolution
        upi_ratio = min(0.78, 0.25 + ((cur_date - start_date).days / 1827.0) * 0.52)
        cash_ratio = max(0.14, 1.0 - upi_ratio - 0.08)

        day_upi = round(day_sales * upi_ratio, 2)
        day_cash = round(day_sales * cash_ratio, 2)
        day_card = round(day_sales - day_upi - day_cash, 2)
        day_spoilage = round(day_cogs * 0.018, 2)

        daily_timeline.append({
            "date": d_str,
            "year": y,
            "month": month_num,
            "dayOfWeek": dow,
            "isWeekend": bool(is_wknd),
            "isSalaryWeek": bool(is_sal),
            "activeFestival": active_fest,
            "unitsSold": day_units,
            "grossSales": day_sales,
            "cogs": day_cogs,
            "realProfit": round(day_profit - day_spoilage, 2),
            "orderCount": day_orders,
            "upiSales": day_upi,
            "cashSales": day_cash,
            "cardSales": day_card,
            "spoilageLoss": day_spoilage
        })

        # Accumulate to month & year
        y_acc = yearly_accumulators[y]
        y_acc["grossSales"] += day_sales
        y_acc["cogs"] += day_cogs
        y_acc["netProfit"] += round(day_profit - day_spoilage, 2)
        y_acc["unitsSold"] += day_units
        y_acc["orderCount"] += day_orders
        y_acc["upiSales"] += day_upi
        y_acc["cashSales"] += day_cash
        y_acc["cardSales"] += day_card
        y_acc["spoilageLoss"] += day_spoilage

        m_acc = monthly_accumulators[m_key]
        m_acc["grossSales"] += day_sales
        m_acc["netProfit"] += round(day_profit - day_spoilage, 2)
        m_acc["unitsSold"] += day_units
        m_acc["orderCount"] += day_orders
        m_acc["upiSales"] += day_upi
        m_acc["cashSales"] += day_cash
        m_acc["spoilageLoss"] += day_spoilage
        if active_fest != "None":
            m_acc["activeFestival"] = active_fest

        cur_date += timedelta(days=1)

    # Format numbers in accumulators
    yearly_list = []
    for y, acc in sorted(yearly_accumulators.items()):
        acc["grossSales"] = round(acc["grossSales"], 2)
        acc["cogs"] = round(acc["cogs"], 2)
        acc["netProfit"] = round(acc["netProfit"], 2)
        acc["upiPercentage"] = round((acc["upiSales"] / acc["grossSales"]) * 100, 1)
        acc["cashPercentage"] = round((acc["cashSales"] / acc["grossSales"]) * 100, 1)
        acc["realMarginPct"] = round((acc["netProfit"] / acc["grossSales"]) * 100, 1)
        yearly_list.append(acc)

    monthly_list = []
    for m, acc in sorted(monthly_accumulators.items()):
        acc["grossSales"] = round(acc["grossSales"], 2)
        acc["netProfit"] = round(acc["netProfit"], 2)
        acc["upiSales"] = round(acc["upiSales"], 2)
        acc["cashSales"] = round(acc["cashSales"], 2)
        acc["spoilageLoss"] = round(acc["spoilageLoss"], 2)
        monthly_list.append(acc)

    return daily_timeline, monthly_list, yearly_list

# 5. Generate 5-Year Purchase Orders (POs) History
def generate_purchase_orders():
    pos = []
    po_counter = 1001
    start_date = date(2021, 11, 4)
    end_date = date(2026, 11, 1)
    cur = start_date

    while cur <= end_date:
        # Every 4-7 days create a replenishment PO
        cur += timedelta(days=random.randint(4, 7))
        if cur > end_date:
            break

        sup = random.choice(SUPPLIERS)
        sup_products = [p for p in PRODUCTS if p["supplierId"] == sup["id"]]
        if not sup_products:
            sup_products = random.sample(PRODUCTS, 2)

        po_items = []
        po_total = 0.0
        for p in sup_products:
            qty = random.randint(15, 60)
            cost = p["purchasePrice"] * qty
            po_total += cost
            po_items.append({
                "productId": p["id"],
                "productName": p["name"],
                "sku": p["sku"],
                "quantity": qty,
                "unitCost": p["purchasePrice"],
                "totalCost": round(cost, 2)
            })

        order_dt = cur.isoformat()
        delivery_dt = (cur + timedelta(days=sup["averageLeadTimeDays"])).isoformat()
        is_recent = (end_date - cur).days <= 3

        pos.append({
            "id": f"po-{po_counter}",
            "poNumber": f"PO-{cur.year}-{po_counter:04d}",
            "supplierId": sup["id"],
            "supplierName": sup["name"],
            "orderDate": order_dt,
            "expectedDeliveryDate": delivery_dt,
            "status": "ordered" if is_recent else "completed",
            "items": po_items,
            "totalAmount": round(po_total, 2),
            "approvedBy": "Vikram Malhotra",
            "notes": "Routine weekly automated replenishment based on safety stock threshold."
        })
        po_counter += 1

    return pos

# 6. Generate Realistic FEFO Batches
def generate_batches():
    batches = []
    b_id = 101
    today = date(2026, 11, 2)

    for p in PRODUCTS:
        # Active batch received recently
        batches.append({
            "id": f"b-{b_id}",
            "productId": p["id"],
            "batchNumber": f"{p['sku'][:4]}-26-A{b_id}",
            "mfgDate": (today - timedelta(days=random.randint(5, 20))).isoformat(),
            "expiryDate": (today + timedelta(days=p["shelfLifeDays"])).isoformat(),
            "quantity": p["currentStock"],
            "initialQuantity": p["currentStock"] + random.randint(10, 30),
            "purchaseCost": p["purchasePrice"],
            "receivedDate": (today - timedelta(days=random.randint(3, 15))).isoformat(),
            "status": "active"
        })
        b_id += 1

        # Near-expiry batch for fast perishables
        if p["shelfLifeDays"] <= 20:
            batches.append({
                "id": f"b-{b_id}",
                "productId": p["id"],
                "batchNumber": f"{p['sku'][:4]}-26-EXP{b_id}",
                "mfgDate": (today - timedelta(days=p["shelfLifeDays"] - 3)).isoformat(),
                "expiryDate": (today + timedelta(days=random.randint(2, 6))).isoformat(),
                "quantity": random.randint(6, 15),
                "initialQuantity": 25,
                "purchaseCost": p["purchasePrice"],
                "receivedDate": (today - timedelta(days=p["shelfLifeDays"] - 3)).isoformat(),
                "status": "near_expiry"
            })
            b_id += 1

    return batches

# 7. Generate Representative Recent & Historical Transactions
def generate_transactions(count=650):
    txns = []
    start_date = date(2021, 11, 2)
    end_date = date(2026, 11, 2)
    total_days = (end_date - start_date).days

    for i in range(count):
        day_offset = random.randint(0, total_days)
        tx_date = start_date + timedelta(days=day_offset)
        hour = random.randint(9, 21)
        minute = random.randint(0, 59)
        iso_str = f"{tx_date.isoformat()}T{hour:02d}:{minute:02d}:00Z"

        basket_size = random.randint(1, 5)
        picked_prods = random.sample(PRODUCTS, basket_size)
        items = []
        subtotal = 0.0

        for p in picked_prods:
            qty = random.randint(1, 3)
            tot = p["sellingPrice"] * qty
            subtotal += tot
            items.append({
                "productId": p["id"],
                "productName": p["name"],
                "sku": p["sku"],
                "quantity": qty,
                "unitPrice": p["sellingPrice"],
                "discountPercent": 0,
                "taxRate": p["taxRate"],
                "taxableAmount": round(tot / (1 + p["taxRate"] / 100), 2),
                "cgstAmount": round((tot / (1 + p["taxRate"] / 100)) * (p["taxRate"] / 200), 2),
                "sgstAmount": round((tot / (1 + p["taxRate"] / 100)) * (p["taxRate"] / 200), 2),
                "igstAmount": 0,
                "totalAmount": tot
            })

        # Payment tender based on year
        year_frac = day_offset / (total_days or 1)
        upi_p = 0.25 + year_frac * 0.50
        r_pay = random.random()
        pay_method = "upi" if r_pay < upi_p else "card" if r_pay < (upi_p + 0.08) else "cash"

        cashier = random.choice(EMPLOYEES)
        txns.append({
            "id": f"tx-seed-{100000 + i}",
            "invoiceNumber": f"INV-BR1-{tx_date.year}-{100000 + i}",
            "date": iso_str,
            "cashierId": cashier["id"],
            "cashierName": cashier["name"],
            "customerName": f"Customer #{random.randint(101, 899)}",
            "customerPhone": f"+91 98{random.randint(10000000, 99999999)}",
            "items": items,
            "subtotal": round(subtotal, 2),
            "discountTotal": 0,
            "grandTotal": round(subtotal, 2),
            "payment": {"method": pay_method},
            "status": "completed"
        })

    txns.sort(key=lambda x: x["date"], reverse=True)
    return txns

# 8. Customers & Khata (Store Credit) Records
CUSTOMERS = [
    {"id": "cust-1", "name": "Yash Vardhan", "phone": "+91 98765 00112", "creditBalance": 1450.0, "creditLimit": 5000.0, "status": "active", "totalPurchases": 42100.0},
    {"id": "cust-2", "name": "Priya Iyer", "phone": "+91 98220 99887", "creditBalance": 0.0, "creditLimit": 8000.0, "status": "active", "totalPurchases": 68400.0},
    {"id": "cust-3", "name": "Ramesh Gupta", "phone": "+91 97110 55443", "creditBalance": 3200.0, "creditLimit": 5000.0, "status": "active", "totalPurchases": 28900.0},
    {"id": "cust-4", "name": "Ananya Sen", "phone": "+91 99330 11223", "creditBalance": 850.0, "creditLimit": 4000.0, "status": "active", "totalPurchases": 35200.0},
    {"id": "cust-5", "name": "Mohammad Farooq", "phone": "+91 98450 66778", "creditBalance": 0.0, "creditLimit": 6000.0, "status": "active", "totalPurchases": 51200.0}
]

def main():
    print("=" * 65)
    print("📦 BUILDING MASTER 5-YEAR `data.json` FOR LEDGER POS")
    print("=" * 65)

    daily_timeline, monthly_list, yearly_list = generate_5yr_timeline()
    purchase_orders = generate_purchase_orders()
    batches = generate_batches()
    transactions = generate_transactions(count=800)

    # Master Store Data JSON Payload
    master_data = {
        "metadata": {
            "storeName": "Apna Corner Grocery Supermarket (LEDGER Branch #1)",
            "storeId": "BR-1",
            "currency": "INR",
            "timeZone": "Asia/Kolkata",
            "period": "5-Year Complete Operational Horizon (2021-11-02 to 2026-11-02)",
            "totalDays": len(daily_timeline),
            "generatedAt": datetime.utcnow().isoformat() + "Z"
        },
        "summary": {
            "totalTurnover": yearly_list[-1]["grossSales"] if yearly_list else 0,
            "fiveYearGrossRevenue": round(sum(y["grossSales"] for y in yearly_list), 2),
            "fiveYearUnitsSold": sum(y["unitsSold"] for y in yearly_list),
            "fiveYearOrdersCount": sum(y["orderCount"] for y in yearly_list),
            "fiveYearSpoilageLoss": round(sum(y["spoilageLoss"] for y in yearly_list), 2),
            "activeSkusCount": len(PRODUCTS),
            "activeSuppliersCount": len(SUPPLIERS),
            "totalPurchaseOrders": len(purchase_orders)
        },
        "products": PRODUCTS,
        "suppliers": SUPPLIERS,
        "employees": EMPLOYEES,
        "customers": CUSTOMERS,
        "batches": batches,
        "purchaseOrders": purchase_orders,
        "transactions": transactions,
        "yearlyData": yearly_list,
        "monthlyData": monthly_list,
        "dailySales": daily_timeline
    }

    print(f"Writing {len(master_data)} domain keys to destinations:")

    # 1. Root workspace data.json
    with open(ROOT_DATA_JSON, "w", encoding="utf-8") as f:
        json.dump(master_data, f, indent=2)
    print(f"  ✓ Saved root data file -> {ROOT_DATA_JSON}")

    # 2. Frontend src/data/data.json
    with open(SRC_DATA_JSON, "w", encoding="utf-8") as f:
        json.dump(master_data, f, indent=2)
    print(f"  ✓ Saved frontend data file -> {SRC_DATA_JSON}")

    # 3. Backend server/data/data.json
    with open(SERVER_DATA_JSON, "w", encoding="utf-8") as f:
        json.dump(master_data, f, indent=2)
    print(f"  ✓ Saved backend server data file -> {SERVER_DATA_JSON}")

    print("\n" + "=" * 65)
    print(f"✅ `data.json` successfully generated!")
    print(f"   • 5-Year Gross Turnover:  ₹{master_data['summary']['fiveYearGrossRevenue']:,.2f}")
    print(f"   • Total Units Sold:       {master_data['summary']['fiveYearUnitsSold']:,}")
    print(f"   • Purchase Orders (POs):  {len(purchase_orders)} POs across 5 years")
    print(f"   • Transactions Recorded:  {len(transactions)} representative sales")
    print(f"   • Monthly Snapshots:      {len(monthly_list)} months (2021–2026)")
    print(f"   • Daily Sales Records:    {len(daily_timeline)} days")
    print("=" * 65)

if __name__ == "__main__":
    main()

