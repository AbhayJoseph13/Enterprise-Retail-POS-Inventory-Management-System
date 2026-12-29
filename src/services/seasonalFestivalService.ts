import {
  Batch,
  FestivalEvent,
  FestivalId,
  FestivalPhase,
  Product,
  PurchaseOrderItem,
  SeasonInfo,
  SeasonalProductPrediction,
  SeasonType,
  StockoutRiskLevel,
} from '../types';

/**
 * Season-Based and Festival-Based AI Demand Prediction Engine for LEDGER
 * Analyzes historical sales velocity, seasonal trends, festival purchasing patterns,
 * pre-festival surges, and post-festival slumps for Indian retail.
 */
export class SeasonalFestivalService {
  // 1. Indian Seasons Registry
  public static SEASONS: SeasonInfo[] = [
    {
      id: 'summer',
      name: 'Summer (Grishma)',
      months: 'March – June',
      icon: 'summer',
      description: 'Intense heat waves trigger massive surge in cold beverages, juices, squashes, curd, ice creams, and hydration drinks.',
      peakCategories: ['Beverages', 'Dairy & Eggs', 'Packaged Foods'],
      decliningCategories: ['Soups', 'Heavy Ghee', 'Dry Fruit Powders'],
      keyProducts: ['Mango Juice', 'Cold Drinks / Cola', 'Curd & Buttermilk', 'Instant Drink Mixes / Glucose', 'Ice Creams'],
    },
    {
      id: 'monsoon',
      name: 'Monsoon (Varsha)',
      months: 'July – September',
      icon: 'monsoon',
      description: 'Heavy rainfall and humidity spur comfort snacking, hot teas, fried savouries, plus rain protection and pest control items.',
      peakCategories: ['Beverages', 'Staples & Grains', 'Bakery & Snacks', 'Household & Cleaning'],
      decliningCategories: ['Ice Creams', 'Cold Soft Drinks'],
      keyProducts: ['Assam / CTC Leaf Tea', 'Chana Dal Besan (Pakodas)', 'Folding Umbrellas', 'Mosquito Repellents', 'Instant Noodles & Soups'],
    },
    {
      id: 'autumn',
      name: 'Festive Autumn (Sharad)',
      months: 'October – November',
      icon: 'autumn',
      description: 'Peak festive and wedding shopping season with nationwide gifting, religious celebrations, community feasts, and sweet preparation.',
      peakCategories: ['Dairy & Eggs', 'Staples & Grains', 'Packaged Foods', 'Edible Oils', 'Bakery & Snacks'],
      decliningCategories: [],
      keyProducts: ['Pure Cow Ghee', 'California Almonds & Cashews', 'Gulab Jamun & Kaju Katli', 'Refined Sunflower & Mustard Oil', 'Festive Gift Hampers'],
    },
    {
      id: 'winter',
      name: 'Winter (Shishir / Hemant)',
      months: 'December – February',
      icon: 'winter',
      description: 'Cool weather drives wholesome nourishment, warm calorie-dense staples, traditional winter sweets, and personal moisturizers.',
      peakCategories: ['Dairy & Eggs', 'Staples & Grains', 'Personal Care', 'Beverages'],
      decliningCategories: ['Cold Drinks', 'Fruit Squashes'],
      keyProducts: ['Pure Cow Ghee', 'Jaggery / Gur', 'Sesame Seeds / Til', 'Premium Dry Fruits', 'Hot Soups & Tea', 'Winter Skin Creams'],
    },
  ];

  // 2. Comprehensive Indian Festivals & Special Occasions Registry
  public static FESTIVALS: FestivalEvent[] = [
    {
      id: 'diwali',
      name: 'Diwali & Dhanteras',
      regionalName: 'Deepavali',
      month: 'October / November',
      typicalWindow: 'Late October / Early November',
      approxDaysRemaining: 12,
      phase: 'upcoming',
      keyImpactedCategories: ['Dairy & Eggs', 'Staples & Grains', 'Packaged Foods', 'Edible Oils', 'Bakery & Snacks'],
      highDemandKeywords: [
        'ghee', 'almond', 'cashew', 'dry fruit', 'mithai', 'gulab jamun', 'kaju katli',
        'besan', 'oil', 'sugar', 'maida', 'hamper', 'chocolate', 'soan papdi', 'atta',
      ],
      postFestivalSlumpKeywords: ['hamper', 'gulab jamun', 'kaju katli', 'mithai box', 'soan papdi'],
      expectedSurgeMultiplier: 3.2,
      description: 'India’s biggest retail shopping season. Massive demand for homemade sweets, pure ghee, dry fruit gift boxes, cooking oils, and luxury hampers.',
      festiveGifting: true,
    },
    {
      id: 'holi',
      name: 'Holi (Festival of Colors)',
      regionalName: 'Dol Jatra',
      month: 'March',
      typicalWindow: 'Early to Mid March',
      approxDaysRemaining: 130,
      phase: 'upcoming',
      keyImpactedCategories: ['Beverages', 'Dairy & Eggs', 'Bakery & Snacks', 'Staples & Grains'],
      highDemandKeywords: ['thandai', 'kesar', 'badam', 'gujiya', 'khoya', 'namkeen', 'bhujia', 'chips', 'refined oil', 'maida'],
      postFestivalSlumpKeywords: ['thandai', 'gujiya', 'khoya'],
      expectedSurgeMultiplier: 2.6,
      description: 'Festive celebrations trigger sharp peaks for cooling thandai mixes, gujiya sweets ingredients, savoury snacks (namkeen/chips), and party beverages.',
      festiveGifting: false,
    },
    {
      id: 'eid',
      name: 'Eid al-Fitr & Eid al-Adha',
      regionalName: 'Eid',
      month: 'March / April',
      typicalWindow: 'Based on Lunar Crescent Sightings',
      approxDaysRemaining: 155,
      phase: 'upcoming',
      keyImpactedCategories: ['Dairy & Eggs', 'Staples & Grains', 'Packaged Foods', 'Spices & Seasoning'],
      highDemandKeywords: ['vermicelli', 'sevaiyan', 'dates', 'milk', 'full cream', 'ghee', 'almond', 'biryani', 'spices', 'basmati rice'],
      postFestivalSlumpKeywords: ['sevaiyan', 'vermicelli', 'dates gift pack'],
      expectedSurgeMultiplier: 2.8,
      description: 'Major shopping peak for sheer khurma essentials (fine sevaiyan, full-cream milk, pure ghee, premium dry fruits) and royal biryani ingredients.',
      festiveGifting: true,
    },
    {
      id: 'navratri',
      name: 'Navratri & Durga Puja (Fasting Season)',
      regionalName: 'Navratra / Vrat',
      month: 'October',
      typicalWindow: '9 Holy Fasting Days (Spring & Autumn)',
      approxDaysRemaining: 24,
      phase: 'upcoming',
      keyImpactedCategories: ['Staples & Grains', 'Dairy & Eggs', 'Packaged Foods'],
      highDemandKeywords: ['sabudana', 'sendha namak', 'kuttu', 'singhara', 'makhana', 'peanut', 'curd', 'milk', 'paneer', 'fruits', 'rock salt'],
      postFestivalSlumpKeywords: ['kuttu', 'singhara', 'sabudana'],
      expectedSurgeMultiplier: 3.0,
      description: 'Millions observe strict dietary fasting. Astronomical surge for vrat ingredients: sendha namak, sabudana, kuttu/singhara flour, makhana, and fresh dairy.',
      festiveGifting: false,
    },
    {
      id: 'raksha_bandhan',
      name: 'Raksha Bandhan',
      regionalName: 'Rakhi',
      month: 'August',
      typicalWindow: 'Full Moon of Shravana (August)',
      approxDaysRemaining: 280,
      phase: 'upcoming',
      keyImpactedCategories: ['Bakery & Snacks', 'Packaged Foods', 'Dairy & Eggs'],
      highDemandKeywords: ['chocolate', 'silk', 'cadbury', 'mithai', 'sweets', 'kaju', 'gift pack', 'celebration'],
      postFestivalSlumpKeywords: ['gift pack', 'celebration box', 'rakhi hamper'],
      expectedSurgeMultiplier: 2.5,
      description: 'Celebration of sibling bonds drives immense volume in chocolate gift packs, sweet boxes, and premium confectionery.',
      festiveGifting: true,
    },
    {
      id: 'ganesh_chaturthi',
      name: 'Ganesh Chaturthi',
      regionalName: 'Vinayaka Chavithi',
      month: 'August / September',
      typicalWindow: 'Late August / Early September',
      approxDaysRemaining: 295,
      phase: 'upcoming',
      keyImpactedCategories: ['Staples & Grains', 'Dairy & Eggs', 'Edible Oils', 'Packaged Foods'],
      highDemandKeywords: ['besan', 'ghee', 'modak', 'coconut', 'jaggery', 'gur', 'sugar', 'rava', 'cardamom', 'pooja'],
      postFestivalSlumpKeywords: ['modak mix', 'pooja pack'],
      expectedSurgeMultiplier: 2.3,
      description: 'Ten-day community festival with high consumption of modak flour, pure ghee, chana dal besan, grated coconut, and jaggery.',
      festiveGifting: false,
    },
    {
      id: 'pongal_sankranti',
      name: 'Makar Sankranti & Pongal',
      regionalName: 'Lohri / Uttarayan / Magh Bihu',
      month: 'January',
      typicalWindow: 'Mid January (Harvest Season)',
      approxDaysRemaining: 74,
      phase: 'upcoming',
      keyImpactedCategories: ['Staples & Grains', 'Dairy & Eggs', 'Bakery & Snacks'],
      highDemandKeywords: ['jaggery', 'gur', 'til', 'sesame', 'rice', 'ghee', 'peanut', 'gajak', 'revdi', 'moong dal'],
      postFestivalSlumpKeywords: ['gajak', 'revdi', 'til laddoo'],
      expectedSurgeMultiplier: 2.4,
      description: 'Nationwide harvest festivities bring strong demand for organic jaggery, sesame seeds, seasonal gajak/revdi, freshly harvested rice, and pure ghee.',
      festiveGifting: false,
    },
    {
      id: 'christmas_newyear',
      name: 'Christmas & New Year Festivities',
      regionalName: 'Winter Holidays',
      month: 'December / January',
      typicalWindow: 'Late December to January 1',
      approxDaysRemaining: 55,
      phase: 'upcoming',
      keyImpactedCategories: ['Bakery & Snacks', 'Beverages', 'Packaged Foods'],
      highDemandKeywords: ['cake', 'plum cake', 'chocolate', 'cookie', 'biscuit', 'soda', 'cola', 'juice', 'chips', 'wafers'],
      postFestivalSlumpKeywords: ['plum cake', 'holiday pack'],
      expectedSurgeMultiplier: 2.1,
      description: 'Year-end celebrations and holiday gatherings boost bakery goods, specialty cakes, party chips, soft drinks, and chocolates.',
      festiveGifting: true,
    },
  ];

  /**
   * Determine the current active season based on date
   */
  public static getCurrentSeason(currentDate: Date = new Date()): SeasonInfo {
    const month = currentDate.getMonth() + 1; // 1 to 12
    if (month >= 3 && month <= 6) {
      return this.SEASONS.find((s) => s.id === 'summer') || this.SEASONS[0];
    } else if (month >= 7 && month <= 9) {
      return this.SEASONS.find((s) => s.id === 'monsoon') || this.SEASONS[1];
    } else if (month >= 10 && month <= 11) {
      return this.SEASONS.find((s) => s.id === 'autumn') || this.SEASONS[2];
    } else {
      return this.SEASONS.find((s) => s.id === 'winter') || this.SEASONS[3];
    }
  }

  /**
   * Automatically detect the current active season, upcoming Indian festivals,
   * and the primary imminent festival event so the shopkeeper does not need to choose manually.
   */
  public static getAutoDetectedContext(currentDate: Date = new Date()): {
    detectedSeason: SeasonInfo;
    primaryFestival: FestivalEvent;
    upcomingFestivals: FestivalEvent[];
    daysRemaining: number;
    formattedDate: string;
    detectionReason: string;
  } {
    const detectedSeason = this.getCurrentSeason(currentDate);
    const festivals = this.getFestivals(currentDate);

    // Sort upcoming festivals by days remaining (closest first)
    const sortedUpcoming = [...festivals].sort((a, b) => {
      const scoreA = a.approxDaysRemaining >= -10 ? a.approxDaysRemaining : a.approxDaysRemaining + 365;
      const scoreB = b.approxDaysRemaining >= -10 ? b.approxDaysRemaining : b.approxDaysRemaining + 365;
      return scoreA - scoreB;
    });

    const primaryFestival = sortedUpcoming[0] || festivals[0];
    const daysRemaining = primaryFestival.approxDaysRemaining;
    const formattedDate = currentDate.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    return {
      detectedSeason,
      primaryFestival,
      upcomingFestivals: sortedUpcoming,
      daysRemaining,
      formattedDate,
      detectionReason: `Synchronized with store calendar (${formattedDate}). Automatically identified ${detectedSeason.name} and imminent ${primaryFestival.name} (${Math.max(1, daysRemaining)} days remaining). AI demand predictions generated proactively without manual selection.`,
    };
  }

  /**
   * Return festival definitions with updated days remaining
   */
  public static getFestivals(currentDate: Date = new Date()): FestivalEvent[] {
    const activeSeason = this.getCurrentSeason(currentDate);

    return this.FESTIVALS.map((fest) => {
      // Determine dynamic phase based on approx days remaining
      let phase: FestivalPhase = fest.phase;
      if (fest.approxDaysRemaining <= 0 && fest.approxDaysRemaining >= -10) {
        phase = 'peak';
      } else if (fest.approxDaysRemaining < -10 && fest.approxDaysRemaining >= -25) {
        phase = 'post_festival_slump';
      } else {
        phase = 'upcoming';
      }

      return {
        ...fest,
        phase,
      };
    });
  }

  /**
   * Calculate seasonal & festival multiplier for a given product
   */
  public static calculateProductFestivalMultiplier(
    product: Product,
    festival?: FestivalEvent | null,
    season?: SeasonInfo | null,
    phaseOverride?: FestivalPhase
  ): {
    multiplier: number;
    rationale: string;
    isHighSurge: boolean;
    isSlump: boolean;
    relevanceLevel: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'IRRELEVANT';
    isRelevant: boolean;
    recommendedMarkdown?: number;
  } {
    const activeFest = festival || this.FESTIVALS[0];
    const activeSeason = season || this.getCurrentSeason();
    const phase = phaseOverride || activeFest.phase;
    const nameLower = (product?.name || '').toLowerCase();
    const catLower = (product?.category || '').toLowerCase();
    const descLower = (product?.description || '').toLowerCase();

    // 1. Keyword analysis
    const matchesSurgeKeyword = (activeFest.highDemandKeywords || []).some(
      (kw) => nameLower.includes(kw) || descLower.includes(kw)
    );
    const matchesSlumpKeyword = (activeFest.postFestivalSlumpKeywords || []).some(
      (kw) => nameLower.includes(kw) || descLower.includes(kw)
    );
    const matchesSeasonalProduct = (activeSeason.keyProducts || []).some((kp) => {
      const parts = kp.toLowerCase().split(/[\s/]+/);
      return parts.some((p) => p.length >= 3 && (nameLower.includes(p) || descLower.includes(p)));
    });

    // 2. Classify Relevance Level to exclude irrelevant commodities
    let relevanceLevel: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'IRRELEVANT' = 'IRRELEVANT';
    let isRelevant = false;

    if (matchesSurgeKeyword) {
      relevanceLevel = 'CRITICAL';
      isRelevant = true;
    } else if (matchesSlumpKeyword && phase === 'post_festival_slump') {
      relevanceLevel = 'CRITICAL';
      isRelevant = true;
    } else if (matchesSeasonalProduct) {
      relevanceLevel = 'HIGH';
      isRelevant = true;
    } else if (
      // Contextual supporting goods
      (activeFest.id === 'diwali' && (
        nameLower.includes('oil') || nameLower.includes('ghee') || nameLower.includes('atta') ||
        nameLower.includes('besan') || nameLower.includes('sugar') || nameLower.includes('rice') ||
        nameLower.includes('dry fruit') || nameLower.includes('cashew') || nameLower.includes('badam') ||
        nameLower.includes('chocolate') || nameLower.includes('mithai') || nameLower.includes('paneer') ||
        nameLower.includes('cleaner') || nameLower.includes('detergent') || nameLower.includes('tea')
      )) ||
      (activeFest.id === 'holi' && (
        nameLower.includes('thandai') || nameLower.includes('chips') || nameLower.includes('namkeen') ||
        nameLower.includes('bhujia') || nameLower.includes('oil') || nameLower.includes('maida') ||
        nameLower.includes('cold') || nameLower.includes('cola') || nameLower.includes('juice')
      )) ||
      (activeFest.id === 'eid' && (
        nameLower.includes('vermicelli') || nameLower.includes('sevaiyan') || nameLower.includes('dates') ||
        nameLower.includes('milk') || nameLower.includes('rice') || nameLower.includes('ghee') ||
        nameLower.includes('biryani') || nameLower.includes('spice')
      ))
    ) {
      relevanceLevel = 'MODERATE';
      isRelevant = true;
    } else {
      relevanceLevel = 'IRRELEVANT';
      isRelevant = false;
    }

    // Scenario A: Post-Festival Slump Phase
    if (phase === 'post_festival_slump' && (matchesSlumpKeyword || (isRelevant && matchesSurgeKeyword))) {
      const slumpMultiplier = matchesSlumpKeyword ? 0.35 : 0.55;
      const suggestedDiscount = matchesSlumpKeyword ? 35 : 20;

      return {
        multiplier: slumpMultiplier,
        rationale: `Post-${activeFest.name} demand slump: Sales velocity expected to decline by ${Math.round((1 - slumpMultiplier) * 100)}%. Immediate clearance markdown of ${suggestedDiscount}% advised to liquidate stock and avoid shelf-life expiration.`,
        isHighSurge: false,
        isSlump: true,
        relevanceLevel: 'CRITICAL',
        isRelevant: true,
        recommendedMarkdown: suggestedDiscount,
      };
    }

    // Scenario B: Irrelevant items for this festival/season
    if (!isRelevant) {
      return {
        multiplier: 1.0,
        rationale: `Everyday baseline commodity; non-festive item with steady regular velocity.`,
        isHighSurge: false,
        isSlump: false,
        relevanceLevel: 'IRRELEVANT',
        isRelevant: false,
      };
    }

    // Scenario C: Active Peak or Upcoming Festive Ramp-Up for Relevant Goods
    let multiplier = 1.0;
    let rationale = `Seasonal baseline maintained for ${product?.category || 'grocery'}.`;
    let isHighSurge = false;

    if (relevanceLevel === 'CRITICAL') {
      multiplier = activeFest.expectedSurgeMultiplier;
      isHighSurge = true;
      rationale = `${activeFest.name} surge: Essential festive purchasing for ${product.name}. Predicted demand lift of +${Math.round((multiplier - 1) * 100)}%.`;
    } else if (relevanceLevel === 'HIGH') {
      multiplier = Math.round((activeFest.expectedSurgeMultiplier * 0.75 + 0.3) * 100) / 100;
      isHighSurge = true;
      rationale = `High festive affinity for ${product.name} during ${activeFest.name} (+${Math.round((multiplier - 1) * 100)}% lift).`;
    } else if (relevanceLevel === 'MODERATE') {
      multiplier = 1.35;
      isHighSurge = false;
      rationale = `Supporting festive preparation & feast hospitality (+${Math.round((multiplier - 1) * 100)}% lift).`;
    }

    // Layer season effect
    const matchesSeasonPeak = (activeSeason.peakCategories || []).some((cat) => cat.toLowerCase() === catLower);
    const matchesSeasonDeclining = (activeSeason.decliningCategories || []).some((cat) => cat.toLowerCase() === catLower);

    if (matchesSeasonPeak) {
      multiplier *= 1.15;
    } else if (matchesSeasonDeclining) {
      multiplier *= 0.85;
      rationale += ` Note: Counter-balanced by ${activeSeason.name} off-season trend.`;
    }

    multiplier = Math.round(multiplier * 100) / 100;

    return {
      multiplier,
      rationale,
      isHighSurge,
      isSlump: false,
      relevanceLevel,
      isRelevant,
    };
  }

  /**
   * Generate comprehensive seasonal predictions for all products
   */
  public static predictSeasonalDemand(
    products: Product[],
    festivalId: FestivalId = 'diwali',
    seasonId?: SeasonType,
    phaseOverride?: FestivalPhase,
    batches: Batch[] = [],
    filterIrrelevant: boolean = false
  ): SeasonalProductPrediction[] {
    const festival = this.FESTIVALS.find((f) => f.id === festivalId) || this.FESTIVALS[0];
    const season = seasonId
      ? this.SEASONS.find((s) => s.id === seasonId) || this.getCurrentSeason()
      : this.getCurrentSeason();

    const results: SeasonalProductPrediction[] = [];

    products.forEach((product) => {
      // Compute baseline daily sales
      const baselineDaily = Math.max(1.2, Math.round((product.targetStockLevel / 14) * 10) / 10);

      const impact = this.calculateProductFestivalMultiplier(product, festival, season, phaseOverride);
      if (filterIrrelevant && !impact.isRelevant) {
        return;
      }
      const predictedDaily = Math.round(baselineDaily * impact.multiplier * 10) / 10;

      // Festive Planning Window: 10 days for festival buffer + lead time
      const festiveWindowDays = 10 + (product.leadTimeDays || 2);
      const recommendedStock = Math.max(
        product.minStockLevel,
        Math.round(predictedDaily * festiveWindowDays)
      );

      const currentStock = Math.max(0, product.currentStock);
      const deficit = Math.max(0, recommendedStock - currentStock);

      const packSize = Math.max(1, product.packSize || 10);
      const suggestedPacks = Math.ceil(deficit / packSize);
      const reorderQty = suggestedPacks * packSize;

      // Assess Stockout Risk
      const daysOfStock = predictedDaily > 0 ? Math.round((currentStock / predictedDaily) * 10) / 10 : 99;
      let stockoutRisk: StockoutRiskLevel = 'HEALTHY';
      if (daysOfStock <= 2 && deficit > 0) {
        stockoutRisk = 'CRITICAL';
      } else if (daysOfStock <= 6 && deficit > 0) {
        stockoutRisk = 'WARNING';
      } else if (daysOfStock > 20 && !impact.isHighSurge) {
        stockoutRisk = 'OVERSTOCKED';
      }

      // Check batch expiry for post-festival clearance items
      const productBatches = batches.filter((b) => b.productId === product.id);
      let nearestExpiryDays = 999;
      const now = Date.now();
      productBatches.forEach((b) => {
        const expTime = new Date(b.expiryDate).getTime();
        const diffDays = Math.max(0, Math.round((expTime - now) / (1000 * 60 * 60 * 24)));
        if (diffDays < nearestExpiryDays) {
          nearestExpiryDays = diffDays;
        }
      });

      let actionRequired: 'order_now' | 'stock_ready' | 'apply_markdown' | 'monitor' = 'stock_ready';
      if (impact.isSlump || (stockoutRisk === 'OVERSTOCKED' && nearestExpiryDays <= 30)) {
        actionRequired = 'apply_markdown';
      } else if (stockoutRisk === 'CRITICAL' || (stockoutRisk === 'WARNING' && deficit > 0)) {
        actionRequired = 'order_now';
      } else if (deficit > 0) {
        actionRequired = 'monitor';
      }

      results.push({
        product,
        currentStock,
        baselineDailySales: baselineDaily,
        predictedDemandMultiplier: impact.multiplier,
        predictedFestivalDailyDemand: predictedDaily,
        recommendedStockLevel: recommendedStock,
        stockDeficit: deficit,
        reorderQuantity: reorderQty,
        suggestedPacksToOrder: suggestedPacks,
        stockoutRisk,
        daysUntilStockout: daysOfStock,
        isHighSurge: impact.isHighSurge,
        isSlumpRisk: impact.isSlump,
        recommendedMarkdownPercent: impact.recommendedMarkdown || (actionRequired === 'apply_markdown' ? 25 : undefined),
        estimatedExpiryDays: nearestExpiryDays < 900 ? nearestExpiryDays : undefined,
        actionRequired,
        rationale: impact.rationale,
      });
    });

    // Sort by priority: Critical order_now first, then markdown clearance, then high surge
    return results.sort((a, b) => {
      const getWeight = (item: SeasonalProductPrediction) => {
        if (item.actionRequired === 'order_now') return 100 + item.stockDeficit;
        if (item.actionRequired === 'apply_markdown') return 80;
        if (item.isHighSurge) return 50 + item.predictedDemandMultiplier * 10;
        return 10;
      };
      return getWeight(b) - getWeight(a);
    });
  }

  /**
   * Convert deficit seasonal predictions into Purchase Order items
   */
  public static generateFestivalPOItems(predictions: SeasonalProductPrediction[]): PurchaseOrderItem[] {
    return predictions
      .filter((p) => p.actionRequired === 'order_now' && p.reorderQuantity > 0)
      .map((p) => ({
        productId: p.product.id,
        productName: p.product.name,
        sku: p.product.sku,
        quantity: p.reorderQuantity,
        unitCost: p.product.purchasePrice,
        totalCost: p.reorderQuantity * p.product.purchasePrice,
      }));
  }

  /**
   * Generate Multi-Day Simulation Curve for visualization
   * Displays baseline vs festival ramp-up, peak day, and post-event slump
   */
  public static generateFestivalSalesCurve(
    baselineDaily: number = 20,
    festival: FestivalEvent,
    daysCount: number = 21
  ): {
    dayIndex: number;
    dateLabel: string;
    baselineDemand: number;
    predictedDemand: number;
    phase: string;
  }[] {
    const result = [];
    const peakDay = 12; // Festival Day on day 12 of a 21-day timeline

    for (let i = 1; i <= daysCount; i++) {
      const diffFromPeak = i - peakDay;
      let multiplier = 1.0;
      let phaseLabel = 'Normal Baseline';

      if (diffFromPeak < -7) {
        // Early prep (-14 to -7 days)
        multiplier = 1.25;
        phaseLabel = 'Early Festive Stocking';
      } else if (diffFromPeak >= -7 && diffFromPeak < 0) {
        // Pre-festival surge (-7 to -1 days)
        const surgeProgress = (7 + diffFromPeak) / 7;
        multiplier = 1.4 + surgeProgress * (festival.expectedSurgeMultiplier - 1.4);
        phaseLabel = 'Pre-Festival Surge';
      } else if (diffFromPeak === 0) {
        // Festival Peak Day
        multiplier = festival.expectedSurgeMultiplier;
        phaseLabel = 'Peak Celebration';
      } else if (diffFromPeak > 0 && diffFromPeak <= 5) {
        // Post-Festival Slump (+1 to +5 days)
        multiplier = 0.45;
        phaseLabel = 'Post-Event Slump (Markdown Period)';
      } else {
        // Recovery (+6 to +9 days)
        multiplier = 0.85;
        phaseLabel = 'Post-Festive Normalization';
      }

      // Add gentle weekend variation
      const isWeekend = i % 7 === 0 || i % 7 === 6;
      if (isWeekend) multiplier *= 1.15;

      const baseline = Math.round(baselineDaily * (isWeekend ? 1.2 : 1.0));
      const predicted = Math.round(baselineDaily * multiplier);

      result.push({
        dayIndex: i,
        dateLabel: diffFromPeak === 0 ? 'Day 0 (Festival)' : diffFromPeak < 0 ? `Day ${diffFromPeak}` : `Day +${diffFromPeak}`,
        baselineDemand: baseline,
        predictedDemand: predicted,
        phase: phaseLabel,
      });
    }

    return result;
  }
}

export const seasonalFestivalService = new SeasonalFestivalService();

