import { Product } from '../types';

export interface ParsedVoiceItem {
  rawWords: string[];
  quantity: number;
  matchedProduct: Product | null;
  confidence: number;
  matchedName: string;
}

export interface VoiceOrderParseResult {
  rawTranscript: string;
  normalizedText: string;
  items: ParsedVoiceItem[];
  success: boolean;
  unmatchedWords: string[];
}

// Multilingual Number Dictionary: English, Hindi, Gujarati (Romanized + Native Scripts)
const NUMBER_WORDS: Record<string, number> = {
  // English
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, twenty: 20,
  // Hindi & Gujarati (Roman transliteration)
  ek: 1, do: 2, be: 2, bey: 2, teen: 3, tin: 3, tran: 3, char: 4, chaar: 4, paanch: 5, panch: 5, pach: 5,
  chhe: 6, chhah: 6, chha: 6, cheh: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, nav: 9, das: 10, dus: 10,
  gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, bees: 20,
  // Devanagari script (Hindi)
  '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9, '१०': 10,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  // Gujarati script
  '૧': 1, '૨': 2, '૩': 3, '૪': 4, '૫': 5, '૬': 6, '૭': 7, '૮': 8, '૯': 9, '૧૦': 10,
  'એક': 1, 'બે': 2, 'ત્રણ': 3, 'ચાર': 4, 'પાંચ': 5, 'છ': 6, 'સાત': 7, 'આઠ': 8, 'નવ': 9, 'દસ': 10,
};

// Common Indian retail conversational fillers to strip
const FILLER_WORDS = new Set([
  'bill', 'banao', 'bana', 'karo', 'kardo', 'dedo', 'dena', 'dijiye', 'chahiye', 'chahie', 'please', 'add',
  'mujhe', 'humko', 'mane', 'joiye', 'aapo', 'apo', 'de', 'kar', 'me', 'ko', 'ka', 'ki', 'ke', 'for', 'of',
  'the', 'a', 'an', 'and', 'aur', 'ane', 'tatha', 'plus', 'then', 'also', 'put', 'item', 'bhai', 'bhaiya',
  // Devanagari fillers
  'बिल', 'बनाओ', 'बना', 'करो', 'करदो', 'देदो', 'देना', 'दीजिये', 'चाहिए', 'प्लीज', 'मुझे', 'और', 'तथा',
  // Gujarati fillers
  'બિલ', 'બનાવો', 'આપો', 'જોઈએ', 'મને', 'અને', 'કરો',
]);

// Units that accompany items but should not be treated as item names
const UNIT_WORDS = new Set([
  'piece', 'pieces', 'pcs', 'pc', 'packet', 'packets', 'pack', 'packs', 'nag', 'nang', 'plate', 'plates',
  'bottle', 'bottles', 'box', 'boxes', 'carton', 'pouch', 'pouches', 'tin', 'tins', 'kg', 'kilo', 'kilos',
  'gram', 'grams', 'gm', 'gms', 'litre', 'liter', 'litres', 'liters', 'l', 'ml',
  // Native script units
  'पैकेट', 'किलो', 'ग्राम', 'लीटर', 'पीस', 'પેકેટ', 'કિલો', 'ગ્રામ', 'લીટર', 'નંગ',
]);

// Common colloquial Indian grocery product aliases
const COMMON_ALIASES: Record<string, string[]> = {
  milk: ['milk', 'doodh', 'taaza', 'amul milk', 'दूध', 'દૂધ'],
  bread: ['bread', 'pav', 'ladi pav', 'loaf', 'ब्रेड', 'पाव', 'બ્રેડ', 'પાવ'],
  tea: ['tea', 'chai', 'chay', 'patti', 'wagh bakri', 'tata tea', 'चाय', 'ચા'],
  coffee: ['coffee', 'nescafe', 'bru', 'कॉफ़ी', 'કોફી'],
  sugar: ['sugar', 'cheeni', 'shakkar', 'chini', 'madhur', 'चीनी', 'ખાંડ'],
  salt: ['salt', 'namak', 'tata salt', 'मीठ', 'नमक', 'મીઠું'],
  oil: ['oil', 'tel', 'sunflower', 'fortune', 'mustard oil', 'sarson', 'तेल', 'તેલ'],
  rice: ['rice', 'chawal', 'basmati', 'daawat', 'fortune everyday', 'चावल', 'ચોખા'],
  atta: ['atta', 'aashirvaad', 'sharbati', 'gehu', 'wheat', 'आटा', 'લોટ'],
  dal: ['dal', 'daal', 'toor dal', 'moong dal', 'lentil', 'दाल', 'દાળ'],
  maggi: ['maggi', 'noodle', 'noodles', 'instant noodles', 'मैगी', 'મેગી'],
  biscuit: ['biscuit', 'biscuits', 'parle', 'parle-g', 'good day', 'बिस्कुट', 'બિસ્કિટ'],
  butter: ['butter', 'makhan', 'amul butter', 'मक्खन', 'માખણ'],
  ghee: ['ghee', 'amul ghee', 'cow ghee', 'घी', 'ઘી'],
  soap: ['soap', 'sabun', 'dove', 'mysore sandal', 'lux', 'साबुन', 'સાબુ'],
  detergent: ['surf', 'surf excel', 'detergent', 'washing powder', 'सर्फ', 'સર્ફ'],
  dishwash: ['vim', 'dishwash', 'bartan bar', 'विम', 'વાસણ'],
  chips: ['chips', 'kurkure', 'lay\'s', 'lays', 'bhujia', 'नमकीन', 'વેફર'],
  shampoo: ['shampoo', 'head shoulders', 'clinic plus', 'शैम्पू', 'શેમ્પૂ'],
  toothpaste: ['toothpaste', 'colgate', 'close up', 'टूथपेस्ट', 'ટૂથપેસ્ટ'],
  ketchup: ['ketchup', 'sauce', 'tomato sauce', 'kissan', 'सॉस'],
  egg: ['egg', 'eggs', 'anda', 'ande', 'अंडा', 'અંડા'],
};

export class VoiceBillingService {
  /**
   * Normalizes raw spoken transcript text across English, Hindi, and Gujarati
   */
  public static normalizeTranscript(raw: string): string {
    let text = (raw || '').toLowerCase().trim();

    // Map colloquial phrases like "de do" -> "give"
    text = text.replace(/(^|\s)(de|dedo|kar|bana|aapo|apo|दे|कर)\s*(do|दो|દો)(?=\s|$|[,.;])/gu, ' ');

    // Normalize separators into pipes
    text = text.replace(/[,;|/\n]+/g, ' | ');
    text = text.replace(/\s+(and|aur|ane|तथा|અને)\s+/gu, ' | ');

    // Remove extraneous punctuation except pipes
    text = text.replace(/[^\p{L}\p{M}\p{N}\s|]/gu, ' ');
    return text.replace(/\s+/g, ' ').trim();
  }

  /**
   * Parse a segment into quantity and candidate item words
   */
  private static parseSegment(segmentTokens: string[]): { quantity: number; itemWords: string[] } {
    let quantity = 1;
    const itemWords: string[] = [];

    for (let i = 0; i < segmentTokens.length; i++) {
      const token = segmentTokens[i];

      // Check numeric digit or number word
      if (/^\d+$/.test(token)) {
        quantity = parseInt(token, 10);
      } else if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, token)) {
        quantity = NUMBER_WORDS[token];
      } else if (UNIT_WORDS.has(token) || FILLER_WORDS.has(token)) {
        // Skip fillers and unit words
        continue;
      } else if (token.length > 1) {
        itemWords.push(token);
      }
    }

    return { quantity: Math.max(1, quantity), itemWords };
  }

  /**
   * Fuzzy match parsed item words against the product catalog
   */
  private static matchProduct(itemWords: string[], catalog: Product[]): { product: Product | null; confidence: number; label: string } {
    if (itemWords.length === 0 || catalog.length === 0) {
      return { product: null, confidence: 0, label: '' };
    }

    const query = itemWords.join(' ').toLowerCase();

    // 1. Direct name substring matching
    for (const prod of catalog) {
      const name = prod.name.toLowerCase();
      if (name.includes(query) || query.includes(name)) {
        return { product: prod, confidence: 0.95, label: prod.name };
      }
    }

    // 2. Token overlap score
    let bestProd: Product | null = null;
    let highestScore = 0;

    for (const prod of catalog) {
      const nameLower = prod.name.toLowerCase();
      const catLower = (prod.category || '').toLowerCase();
      let score = 0;

      for (const word of itemWords) {
        if (nameLower.includes(word)) {
          score += 3;
        } else if (catLower.includes(word)) {
          score += 1;
        }

        // Check common Indian aliases
        for (const [key, aliasList] of Object.entries(COMMON_ALIASES)) {
          if (aliasList.some((alias) => alias.includes(word) || word.includes(alias))) {
            if (nameLower.includes(key) || catLower.includes(key)) {
              score += 4;
            }
          }
        }
      }

      if (score > highestScore) {
        highestScore = score;
        bestProd = prod;
      }
    }

    if (bestProd && highestScore >= 3) {
      const confidence = Math.min(0.95, 0.5 + highestScore * 0.1);
      return { product: bestProd, confidence, label: bestProd.name };
    }

    return { product: null, confidence: 0, label: query };
  }

  /**
   * Main parsing entry point: Converts spoken voice phrase into cart addition items.
   * Example: "do chai ek samosa teen biscuit" -> [{ tea x2 }, { biscuit x3 }]
   */
  public static parseVoiceOrder(rawTranscript: string, catalog: Product[]): VoiceOrderParseResult {
    const normalizedText = this.normalizeTranscript(rawTranscript);
    if (!normalizedText) {
      return { rawTranscript, normalizedText: '', items: [], success: false, unmatchedWords: [] };
    }

    // Split on delimiter pipes or sequence boundaries
    const segments = normalizedText.split('|').map((s) => s.trim()).filter(Boolean);

    // If no explicit pipes, group by occurrences of number words
    const parsedSegments: { quantity: number; itemWords: string[] }[] = [];

    if (segments.length === 1 && segments[0].includes(' ')) {
      const tokens = segments[0].split(/\s+/);
      let currentQty = 1;
      let currentWords: string[] = [];

      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        const isNum = /^\d+$/.test(tok) || Object.prototype.hasOwnProperty.call(NUMBER_WORDS, tok);

        if (isNum) {
          if (currentWords.length > 0) {
            parsedSegments.push({ quantity: currentQty, itemWords: currentWords });
            currentWords = [];
          }
          currentQty = /^\d+$/.test(tok) ? parseInt(tok, 10) : NUMBER_WORDS[tok];
        } else if (!FILLER_WORDS.has(tok) && !UNIT_WORDS.has(tok)) {
          currentWords.push(tok);
        }
      }

      if (currentWords.length > 0) {
        parsedSegments.push({ quantity: currentQty, itemWords: currentWords });
      }
    } else {
      for (const seg of segments) {
        const tokens = seg.split(/\s+/);
        const parsed = this.parseSegment(tokens);
        if (parsed.itemWords.length > 0) {
          parsedSegments.push(parsed);
        }
      }
    }

    const matchedItems: ParsedVoiceItem[] = [];
    const unmatchedWords: string[] = [];

    for (const seg of parsedSegments) {
      const match = this.matchProduct(seg.itemWords, catalog);
      if (match.product) {
        matchedItems.push({
          rawWords: seg.itemWords,
          quantity: seg.quantity,
          matchedProduct: match.product,
          confidence: match.confidence,
          matchedName: match.label,
        });
      } else {
        unmatchedWords.push(`${seg.quantity}x ${seg.itemWords.join(' ')}`);
      }
    }

    return {
      rawTranscript,
      normalizedText,
      items: matchedItems,
      success: matchedItems.length > 0,
      unmatchedWords,
    };
  }
}

