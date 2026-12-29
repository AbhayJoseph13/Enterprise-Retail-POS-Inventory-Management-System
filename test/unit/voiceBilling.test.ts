import { describe, it, expect } from 'vitest';
import { VoiceBillingService } from '../../src/services/voiceBillingService';
import { INITIAL_PRODUCTS } from '../../src/data/products';

describe('VoiceBillingService (Trilingual SaathPOS Engine)', () => {
  const catalog = INITIAL_PRODUCTS;

  it('parses Hindi colloquial voice order "do chai ek milk teen biscuit"', () => {
    const raw = 'do chai ek milk teen biscuit';
    const result = VoiceBillingService.parseVoiceOrder(raw, catalog);

    expect(result.success).toBe(true);
    expect(result.items.length).toBeGreaterThanOrEqual(2);

    const teaItem = result.items.find((i) => i.matchedName.toLowerCase().includes('tea') || i.matchedName.toLowerCase().includes('bakri'));
    expect(teaItem).toBeDefined();
    expect(teaItem?.quantity).toBe(2);

    const milkItem = result.items.find((i) => i.matchedName.toLowerCase().includes('milk') || i.matchedName.toLowerCase().includes('taaza'));
    expect(milkItem).toBeDefined();
    expect(milkItem?.quantity).toBe(1);

    const biscuitItem = result.items.find((i) => i.matchedName.toLowerCase().includes('biscuit') || i.matchedName.toLowerCase().includes('parle'));
    expect(biscuitItem).toBeDefined();
    expect(biscuitItem?.quantity).toBe(3);
  });

  it('parses Gujarati voice order "ek doodh be bread"', () => {
    const raw = 'ek doodh be bread';
    const result = VoiceBillingService.parseVoiceOrder(raw, catalog);

    expect(result.success).toBe(true);
    const milkItem = result.items.find((i) => i.matchedName.toLowerCase().includes('milk') || i.matchedName.toLowerCase().includes('taaza'));
    expect(milkItem).toBeDefined();
    expect(milkItem?.quantity).toBe(1);

    const breadItem = result.items.find((i) => i.matchedName.toLowerCase().includes('bread') || i.matchedName.toLowerCase().includes('pav'));
    expect(breadItem).toBeDefined();
    expect(breadItem?.quantity).toBe(2);
  });

  it('strips Indian conversational filler words like "dedo bhaiya please bill banao"', () => {
    const raw = 'bhaiya do packet maggi aur ek tel dedo please bill banao';
    const result = VoiceBillingService.parseVoiceOrder(raw, catalog);

    expect(result.success).toBe(true);

    const maggiItem = result.items.find((i) => i.matchedName.toLowerCase().includes('maggi') || i.matchedName.toLowerCase().includes('noodle'));
    expect(maggiItem).toBeDefined();
    expect(maggiItem?.quantity).toBe(2);

    const oilItem = result.items.find((i) => i.matchedName.toLowerCase().includes('oil') || i.matchedName.toLowerCase().includes('sunflower'));
    expect(oilItem).toBeDefined();
    expect(oilItem?.quantity).toBe(1);
  });

  it('handles Devanagari script voice input "२ दूध १ ब्रेड"', () => {
    const raw = '२ दूध १ ब्रेड';
    const result = VoiceBillingService.parseVoiceOrder(raw, catalog);

    expect(result.success).toBe(true);
    const milkItem = result.items.find((i) => i.matchedName.toLowerCase().includes('milk') || i.matchedName.toLowerCase().includes('taaza'));
    expect(milkItem).toBeDefined();
    expect(milkItem?.quantity).toBe(2);

    const breadItem = result.items.find((i) => i.matchedName.toLowerCase().includes('bread') || i.matchedName.toLowerCase().includes('pav'));
    expect(breadItem).toBeDefined();
    expect(breadItem?.quantity).toBe(1);
  });
});

