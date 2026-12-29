import { describe, it, expect } from 'vitest';
import { ForecastingEngine } from '../../src/services/forecastingEngine';
import { HistoricalSalePoint } from '../../src/types';

describe('AI Demand Forecasting Engine', () => {
  it('computes moving average baseline with confidence bounds', () => {
    const history = [10, 12, 14, 11, 13, 15, 16]; // avg = 13
    const horizon = 5;
    const result = ForecastingEngine.forecastMovingAverage(history, horizon, 7);

    expect(result.predictions).toHaveLength(horizon);
    expect(result.lowerBounds).toHaveLength(horizon);
    expect(result.upperBounds).toHaveLength(horizon);

    // Each prediction should be close to 13
    expect(result.predictions[0]).toBeCloseTo(13, 0);
    // Lower bound should be <= prediction <= upper bound
    expect(result.lowerBounds[0]).toBeLessThanOrEqual(result.predictions[0]);
    expect(result.predictions[0]).toBeLessThanOrEqual(result.upperBounds[0]);
  });

  it('handles empty or sparse history gracefully', () => {
    const emptyResult = ForecastingEngine.forecastMovingAverage([], 7, 7);
    expect(emptyResult.predictions).toHaveLength(7);
    expect(emptyResult.predictions.every((p) => p === 0)).toBe(true);
  });

  it('computes exponential smoothing forecast', () => {
    const history = [20, 22, 25, 24, 28, 30, 32, 35];
    const result = ForecastingEngine.forecastExponentialSmoothing(history, 7);

    expect(result.predictions).toHaveLength(7);
    // Demand is trending upwards, so predictions should reflect higher demand than initial 20
    expect(result.predictions[0]).toBeGreaterThan(25);
  });

  it('generates end-to-end forecast with accuracy metrics and recommendations', () => {
    // Generate 30 days of mock sales
    const mockHistory: HistoricalSalePoint[] = [];
    const baseDate = new Date('2026-03-01');

    for (let i = 0; i < 30; i++) {
      const dt = new Date(baseDate.getTime() + i * 86400000);
      mockHistory.push({
        date: dt.toISOString().split('T')[0],
        unitsSold: 15 + (i % 7 === 0 ? 10 : 0) + (i % 3), // Weekend bump
        dayOfWeek: dt.getDay(),
        isWeekend: dt.getDay() === 0 || dt.getDay() === 6,
        isPromo: i === 15,
        wasOutOfStock: false,
      });
    }

    const forecast = ForecastingEngine.generateForecast(
      'prod-amul-butter',
      'Amul Butter 500g',
      mockHistory,
      'feature_ml',
      7,
      new Date('2026-04-01')
    );

    expect(forecast.productId).toBe('prod-amul-butter');
    expect(forecast.forecastDays).toHaveLength(7);
    expect(forecast.avgDailyDemand).toBeGreaterThan(0);
    expect(forecast.peakDay).toBeTruthy();
    expect(forecast.metrics.mae).toBeGreaterThanOrEqual(0);
    expect(forecast.metrics.accuracyScore).toBeGreaterThanOrEqual(30);
  });
});
