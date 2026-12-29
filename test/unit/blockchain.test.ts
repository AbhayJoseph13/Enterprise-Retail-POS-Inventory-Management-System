import { describe, it, expect } from 'vitest';
import { blockchainService } from '../../server/src/blockchain/blockchainService';

describe('Blockchain Supply Chain & Chain of Custody Service', () => {
  const testBatch = `BAT-TEST-UNIT-${Date.now()}`;

  it('records cryptographic handoff with keccak256 hash and block sequence', async () => {
    const record = await blockchainService.recordHandoff(
      testBatch,
      'Central Packaging Facility',
      'Inspector Anand',
      'QA_INSPECTION_PASSED',
      '4.0°C'
    );

    expect(record.id).toBeGreaterThan(0);
    expect(record.batchNumber).toBe(testBatch);
    expect(record.recordHash).toMatch(/^0x[a-fA-F0-9]{64}$/);
    expect(record.txHash).toMatch(/^0x[a-fA-F0-9]{64}$/);
    expect(record.location).toBe('Central Packaging Facility');
  });

  it('tracks custody timeline history sequentially', async () => {
    await blockchainService.recordHandoff(
      testBatch,
      'Refrigerated Van Transit',
      'Driver Kuldeep',
      'TRANSIT_DISPATCH',
      '3.5°C'
    );

    await blockchainService.recordHandoff(
      testBatch,
      'Store Inward Dock (BR-1)',
      'Store Mgr Vikram',
      'STORE_RECEIVING_VERIFIED',
      '4.1°C'
    );

    const history = blockchainService.getBatchHistory(testBatch);
    expect(history.length).toBeGreaterThanOrEqual(3);
    expect(history[0].action).toBe('QA_INSPECTION_PASSED');
    expect(history[history.length - 1].action).toBe('STORE_RECEIVING_VERIFIED');
  });

  it('verifies valid batch as VERIFIED_SAFE', () => {
    const verification = blockchainService.verifyBatch(testBatch);
    expect(verification.verified).toBe(true);
    expect(verification.status).toBe('VERIFIED_SAFE');
    expect(verification.isRecalled).toBe(false);
    expect(verification.origin).toBe('Central Packaging Facility');
  });

  it('triggers emergency recall and locks batch against further handoffs', async () => {
    const recallRes = blockchainService.triggerRecall(
      testBatch,
      'Cold-chain temperature excursion detected in transit',
      'Lead Quality Inspector'
    );

    expect(recallRes.success).toBe(true);
    expect(recallRes.recallRecord?.batchNumber).toBe(testBatch);

    const verification = blockchainService.verifyBatch(testBatch);
    expect(verification.status).toBe('RECALLED');
    expect(verification.isRecalled).toBe(true);
    expect(verification.recallInfo?.reason).toContain('Cold-chain');

    // Subsequent handoffs must be rejected
    await expect(
      blockchainService.recordHandoff(
        testBatch,
        'Attempted Shelf Stocking',
        'Staff Rahul',
        'SHELF_PLACEMENT'
      )
    ).rejects.toThrow(/RECALLED/);
  });

  it('reports unverified status for non-existent batches', () => {
    const fake = blockchainService.verifyBatch('BAT-NONEXISTENT-999');
    expect(fake.verified).toBe(false);
    expect(fake.status).toBe('UNREGISTERED');
  });
});

