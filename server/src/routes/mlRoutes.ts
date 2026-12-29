import { Router, Request, Response } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8001';

router.get('/health', async (_req: Request, res: Response) => {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/health`);
    if (response.ok) {
      const data = (await response.json()) as Record<string, unknown>;
      res.json({ success: true, ...data });
      return;
    }
  } catch (err: any) {
    // Graceful fallback
  }
  res.json({
    success: true,
    status: 'degraded',
    service: 'LEDGER Express Local ML Fallback',
    scikit_learn_available: false,
    timestamp: new Date().toISOString(),
  });
});

router.post('/fraud-analysis', authenticate, requireRole(['manager', 'owner']), async (req: Request, res: Response) => {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/api/ml/fraud-analysis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });

    if (response.ok) {
      const data = (await response.json()) as Record<string, unknown>;
      res.json({ success: true, ...data });
      return;
    }
  } catch (err: any) {
    console.warn('[ML Proxy] Python ML service unreachable, falling back to local rule engine:', err.message);
  }

  // Node.js fallback heuristic
  const rows = req.body.cashier_days || [];
  const incidents: any[] = [];
  const cashierSummary: Record<string, any> = {};

  for (const r of rows) {
    const n = Math.max(r.sales_count || 1, 1);
    const voidRate = (r.void_count || 0) / n;
    const reasons: string[] = [];

    if (voidRate > 0.15) reasons.push(`Void rate (${(voidRate * 100).toFixed(1)}%) exceeds store benchmark`);
    if ((r.max_discount_pct || 0) > 25.0) reasons.push(`Large discretionary discount of ${r.max_discount_pct}%`);
    if ((r.no_sale_drawer_kicks || 0) > 3) reasons.push(`Drawer opened ${r.no_sale_drawer_kicks} times with no sale`);
    if ((r.after_hours_transactions || 0) > 0) reasons.push(`${r.after_hours_transactions} off-hour sales`);

    const score = Math.min(100, Math.round(voidRate * 250 + (r.max_discount_pct || 0) * 0.8 + (r.no_sale_drawer_kicks || 0) * 8));

    if (score >= 45 || reasons.length > 0) {
      incidents.push({
        cashier_id: r.cashier_id,
        date: r.date,
        ml_anomaly_score: score,
        is_outlier: true,
        reasons,
        sales_count: r.sales_count,
        void_count: r.void_count,
        drawer_kicks: r.no_sale_drawer_kicks,
      });
    }

    if (!cashierSummary[r.cashier_id]) {
      cashierSummary[r.cashier_id] = {
        cashier_id: r.cashier_id,
        max_score: score,
        risk_level: score >= 70 ? 'HIGH' : score >= 40 ? 'MODERATE' : 'LOW',
        flags: reasons,
      };
    }
  }

  res.json({
    success: true,
    status: 'fallback-rules',
    method: 'HeuristicRules',
    cashier_summary: Object.values(cashierSummary),
    top_incidents: incidents,
    total_records_analyzed: rows.length,
  });
});

router.post('/real-profit', authenticate, requireRole(['manager', 'owner']), async (req: Request, res: Response) => {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/api/ml/real-profit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });

    if (response.ok) {
      const data = (await response.json()) as Record<string, unknown>;
      res.json({ success: true, ...data });
      return;
    }
  } catch (err: any) {
    console.warn('[ML Proxy] Python ML service unreachable for real profit:', err.message);
  }

  // Local calculation fallback
  const products = req.body.products || [];
  let totalRev = 0, totalOnPaper = 0, totalReal = 0, totalSpoilage = 0;
  const illusionProducts: any[] = [];
  const analyzed: any[] = [];

  for (const p of products) {
    const onPaper = p.gross_revenue - p.cogs;
    const deductions = (p.pg_fees || 0) + (p.total_discounts || 0) + (p.spoilage_cost || 0);
    const realProfit = onPaper - deductions;
    const onPaperPct = p.gross_revenue > 0 ? (onPaper / p.gross_revenue) * 100 : 0;
    const realPct = p.gross_revenue > 0 ? (realProfit / p.gross_revenue) * 100 : 0;
    const isIllusion = onPaperPct >= 18 && realPct <= 4;

    const row = {
      product_id: p.product_id,
      name: p.name,
      category: p.category,
      gross_revenue: p.gross_revenue,
      on_paper_profit: onPaper,
      on_paper_margin_pct: Number(onPaperPct.toFixed(1)),
      spoilage_cost: p.spoilage_cost || 0,
      real_profit: realProfit,
      real_margin_pct: Number(realPct.toFixed(1)),
      is_illusion_product: isIllusion,
      verdict: realProfit < 0 ? 'CRITICAL_LEAKAGE' : isIllusion ? 'ILLUSION_PROFIT' : 'HEALTHY',
    };

    analyzed.push(row);
    if (isIllusion) illusionProducts.push(row);
    totalRev += p.gross_revenue;
    totalOnPaper += onPaper;
    totalReal += realProfit;
    totalSpoilage += p.spoilage_cost || 0;
  }

  res.json({
    success: true,
    summary: {
      total_revenue: totalRev,
      total_on_paper_profit: totalOnPaper,
      total_real_profit: totalReal,
      total_spoilage_loss: totalSpoilage,
      real_margin_pct: totalRev > 0 ? Number(((totalReal / totalRev) * 100).toFixed(1)) : 0,
    },
    illusion_products: illusionProducts,
    products: analyzed,
  });
});

export default router;

