import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  BrainCircuit,
  Building2,
  CloudRain,
  Compass,
  LineChart,
  MapPin,
  Sparkles,
  Sun,
  Thermometer,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { OpenMeteoService, StoreWeatherReport } from '../../services/openMeteoService';
import { SeasonalFestivalService } from '../../services/seasonalFestivalService';
import { FestivalId } from '../../types';

export const AIDemandForecasting: React.FC = () => {
  const {
    products,
    getForecastForProduct,
    selectedForecastModel,
    setSelectedForecastModel,
    ownerProfile,
  } = useApp();

  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || '');
  const [forecastHorizon, setForecastHorizon] = useState<number>(7);
  const [simPromo, setSimPromo] = useState<boolean>(false);
  const [simPriceDiscount, setSimPriceDiscount] = useState<number>(0);
  const [applyWeatherLift, setApplyWeatherLift] = useState<boolean>(true);
  const [activeFestivalId, setActiveFestivalId] = useState<FestivalId>('diwali');
  const [applyFestivalLift, setApplyFestivalLift] = useState<boolean>(true);
  const [weatherReport, setWeatherReport] = useState<StoreWeatherReport | null>(null);
  const [_loadingWeather, setLoadingWeather] = useState<boolean>(false);

  const selectedProduct = products.find((p) => p.id === selectedProductId) || products[0];

  // Fetch weather forecast from Open-Meteo REST API
  useEffect(() => {
    let active = true;
    setLoadingWeather(true);
    OpenMeteoService.getStoreWeatherForecast('br-1')
      .then((report) => {
        if (active) {
          setWeatherReport(report);
          setLoadingWeather(false);
        }
      })
      .catch(() => {
        if (active) setLoadingWeather(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Fetch forecast data
  const forecast = useMemo(() => {
    if (!selectedProduct) return null;
    return getForecastForProduct(selectedProduct.id, forecastHorizon);
  }, [selectedProduct, getForecastForProduct, forecastHorizon, selectedForecastModel]);

  const storeMultiplier = 1.0;

  if (!selectedProduct || !forecast) {
    return <div style={{ padding: '24px' }}>Loading forecasting engine...</div>;
  }

  // Adjust forecast based on "What-If" simulator + Open-Meteo weather micro-climate
  const simulatedForecastDays = forecast.forecastDays.map((day, idx) => {
    let factor = storeMultiplier;
    if (simPromo) factor *= 1.35; // +35% promo boost
    if (simPriceDiscount > 0) factor *= 1 + (simPriceDiscount / 100) * 1.6; // price elasticity: -1.6

    // Weather impact multiplier (Open-Meteo)
    let weatherReason = '';
    if (applyWeatherLift && weatherReport && weatherReport.forecast[idx % weatherReport.forecast.length]) {
      const dayWeather = weatherReport.forecast[idx % weatherReport.forecast.length];
      const weatherFactor = OpenMeteoService.getCategoryWeatherMultiplier(selectedProduct.category, dayWeather);
      factor *= weatherFactor;
      if (weatherFactor !== 1.0) {
        weatherReason = dayWeather.impactReason;
      }
    }

    // Festival & Seasonal impact multiplier
    if (applyFestivalLift) {
      const festival =
        SeasonalFestivalService.FESTIVALS.find((f) => f.id === activeFestivalId) ||
        SeasonalFestivalService.FESTIVALS[0];
      const season = SeasonalFestivalService.getCurrentSeason();
      const festImpact = SeasonalFestivalService.calculateProductFestivalMultiplier(selectedProduct, festival, season);
      factor *= festImpact.multiplier;
      if (festImpact.multiplier !== 1.0 && !weatherReason) {
        weatherReason = festImpact.rationale;
      }
    }

    const adjustedDemand = Math.round(day.forecastDemand * factor * 10) / 10;
    return {
      ...day,
      forecastDemand: adjustedDemand,
      lowerBound: Math.round(day.lowerBound * factor * 10) / 10,
      upperBound: Math.round(day.upperBound * factor * 10) / 10,
      weatherReason,
    };
  });

  // Calculate chart max height scale
  const allHistorical = forecast.historyData.map((d) => d.actual);
  const allForecast = simulatedForecastDays.map((d) => d.upperBound);
  const maxVal = Math.max(10, ...allHistorical, ...allForecast);

  return (
    <div style={{ padding: '0 24px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top Header & Model Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: 'var(--ink)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              <BrainCircuit size={20} />
            </div>
            <div>
              <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.4rem', fontWeight: 900, margin: 0, color: 'var(--ink)', textTransform: 'uppercase' }}>
                AI Demand Forecasting Engine
              </h2>
              <p style={{ fontSize: '0.825rem', color: 'var(--nav-muted)', margin: '2px 0 0' }}>
                Multi-model time-series forecasting with day-of-week seasonality, confidence bounds & WAPE backtesting
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div
            style={{
              padding: '6px 12px',
              fontSize: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              borderRadius: 'var(--radius-full)',
              color: '#047857',
              fontWeight: 700,
            }}
          >
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
            MongoDB Forecast Engine Active
          </div>

          {/* AI Model Architecture Switcher */}
          <div className="glass-panel" style={{ padding: '4px', display: 'flex', gap: '4px', background: 'var(--paper-elevated)', flexWrap: 'wrap' }}>
            <button
              onClick={() => setSelectedForecastModel('feature_ml')}
              className={`btn btn-sm ${selectedForecastModel === 'feature_ml' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.775rem' }}
            >
              <Sparkles size={13} /> Regression & Feature ML
            </button>
            <button
              onClick={() => setSelectedForecastModel('holt_winters')}
              className={`btn btn-sm ${selectedForecastModel === 'holt_winters' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.775rem' }}
            >
              <TrendingUp size={13} /> Holt-Winters
            </button>
            <button
              onClick={() => setSelectedForecastModel('exponential_smoothing')}
              className={`btn btn-sm ${selectedForecastModel === 'exponential_smoothing' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.775rem' }}
            >
              <LineChart size={13} /> Exponential Smoothing
            </button>
            <button
              onClick={() => setSelectedForecastModel('moving_average')}
              className={`btn btn-sm ${selectedForecastModel === 'moving_average' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '0.775rem' }}
            >
              <LineChart size={13} /> 7-Day Moving Avg
            </button>
          </div>
        </div>
      </div>

      {/* Store Branch & Product Selector Bar & Horizon Toggle */}
      <div className="glass-panel" style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', background: 'var(--paper-elevated)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', flex: 1 }}>
          {/* Store Info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Building2 size={16} color="var(--ink-secondary)" />
            <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--ink)' }}>{ownerProfile.shopName}</span>
          </div>

          {/* Product Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '260px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--ink)' }}>Product:</span>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="input-field select-field"
              style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '0.85rem', width: '100%', maxWidth: '380px', background: '#fcfbf8' }}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku}) — {p.category}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--nav-muted)' }}>Horizon:</span>
          <button
            onClick={() => setForecastHorizon(7)}
            className={`btn btn-sm ${forecastHorizon === 7 ? 'btn-primary' : 'btn-secondary'}`}
          >
            7-Day
          </button>
          <button
            onClick={() => setForecastHorizon(14)}
            className={`btn btn-sm ${forecastHorizon === 14 ? 'btn-primary' : 'btn-secondary'}`}
          >
            14-Day
          </button>
          <button
            onClick={() => setForecastHorizon(30)}
            className={`btn btn-sm ${forecastHorizon === 30 ? 'btn-primary' : 'btn-secondary'}`}
          >
            30-Day (Month)
          </button>
        </div>
      </div>

      {/* Open-Meteo Weather Impact Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
          border: '1.5px solid #0284c7',
          borderRadius: 'var(--radius-md)',
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          boxShadow: 'var(--shadow-neo-xs)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: '#0284c7',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {weatherReport?.dominantCondition.toLowerCase().includes('rain') ? (
              <CloudRain size={20} />
            ) : (
              <Sun size={20} />
            )}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontWeight: 900, fontSize: '0.9rem', color: '#0369a1' }}>
                Open-Meteo Weather Demand Forecast
              </span>
              <span
                style={{
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  background: 'var(--paper-elevated)',
                  color: '#0284c7',
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid #0284c7',
                }}
              >
                {weatherReport?.city || 'Local Store'} • {weatherReport?.currentTemperature}°C • {weatherReport?.dominantCondition}
              </span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink)', marginTop: '2px' }}>
              {weatherReport?.forecast[0]?.impactReason || 'Monitoring regional temperature & precipitation spikes to adjust inventory projections.'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, color: '#0369a1' }}>
            <input
              type="checkbox"
              checked={applyWeatherLift}
              onChange={(e) => setApplyWeatherLift(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: '#0284c7', cursor: 'pointer' }}
            />
            Apply Weather Multiplier (+{Math.round((OpenMeteoService.getCategoryWeatherMultiplier(selectedProduct.category, weatherReport?.forecast[0] || null) - 1) * 100)}%)
          </label>
        </div>
      </div>

      {/* KPI Cards Row (Model Accuracy, Demand Metrics) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
        {/* Card 1: Tomorrow's Expected Demand */}
        <div className="glass-panel" style={{ padding: '16px', background: 'var(--paper-elevated)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--nav-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
            Tomorrow's Forecast
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '1.9rem', fontWeight: 900, color: '#0284c7' }}>
              {simulatedForecastDays[0]?.forecastDemand || 0}
            </span>
            <span style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>{selectedProduct.unit}s</span>
          </div>
          <div style={{ fontSize: '0.725rem', color: 'var(--nav-muted)', marginTop: '4px' }}>
            90% Range: {simulatedForecastDays[0]?.lowerBound} – {simulatedForecastDays[0]?.upperBound} units
          </div>
        </div>

        {/* Card 2: Current Stock vs Tomorrow */}
        <div className="glass-panel" style={{ padding: '16px', background: 'var(--paper-elevated)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--nav-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
            Stock Balance Outlook
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '1.9rem', fontWeight: 900, color: selectedProduct.currentStock > (simulatedForecastDays[0]?.forecastDemand || 0) ? '#047857' : '#c52a12' }}>
              {selectedProduct.currentStock}
            </span>
            <span style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>on-hand</span>
          </div>
          <div style={{ fontSize: '0.725rem', color: 'var(--nav-muted)', marginTop: '4px' }}>
            Expected remaining tomorrow:{' '}
            <strong style={{ color: 'var(--ink)' }}>
              {Math.max(0, Math.round(selectedProduct.currentStock - (simulatedForecastDays[0]?.forecastDemand || 0)))} units
            </strong>
          </div>
        </div>

        {/* Card 3: Model Accuracy Score */}
        <div className="glass-panel" style={{ padding: '16px', background: 'var(--paper-elevated)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--nav-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
            Model Precision (WAPE)
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span className="font-mono" style={{ fontFamily: 'var(--display)', fontSize: '1.9rem', fontWeight: 900, color: '#6d28d9' }}>
              {forecast.metrics.accuracyScore}%
            </span>
            <span style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>WAPE {forecast.metrics.wape}%</span>
          </div>
          <div style={{ fontSize: '0.725rem', color: '#047857', fontWeight: 600, marginTop: '4px' }}>
            +{forecast.metrics.improvementOverBaselinePct}% gain vs naive moving average
          </div>
        </div>

        {/* Card 4: Peak Shopping Day */}
        <div className="glass-panel" style={{ padding: '16px', background: 'var(--paper-elevated)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--nav-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
            Peak Demand Day
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px' }}>
            <span style={{ fontFamily: 'var(--display)', fontSize: '1.6rem', fontWeight: 900, color: '#b45309' }}>
              {forecast.peakDay || 'Sunday'}
            </span>
          </div>
          <div style={{ fontSize: '0.725rem', color: 'var(--nav-muted)', marginTop: '4px' }}>
            Weekly Surge Factor: ~1.45x weekend multiplier
          </div>
        </div>
      </div>

      {/* Main Interactive Forecast Chart Area */}
      <div className="glass-panel" style={{ padding: '24px', background: 'var(--paper-elevated)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
          <div>
            <h3 style={{ fontFamily: 'var(--display)', fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--ink)', textTransform: 'uppercase' }}>
              Actual Sales vs. AI Demand Projection
            </h3>
            <p style={{ fontSize: '0.775rem', color: 'var(--nav-muted)', margin: '2px 0 0' }}>
              Left: Past 14-day recorded sales | Right: Future {forecastHorizon}-day predicted demand with 90% confidence envelope
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#0f0f0e' }} />
              <span style={{ color: 'var(--ink)', fontWeight: 600 }}>Past Actuals</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#0284c7' }} />
              <span style={{ color: 'var(--ink)', fontWeight: 600 }}>AI Forecast Demand</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'rgba(2, 132, 199, 0.15)', border: '1px dashed #0284c7' }} />
              <span style={{ color: 'var(--ink)', fontWeight: 600 }}>90% Uncertainty Envelope</span>
            </div>
          </div>
        </div>

        {/* Visual Bar / Chart Visualizer */}
        <div style={{ overflowX: 'auto', paddingBottom: '10px' }}>
          <div
            style={{
              height: '240px',
              minWidth: forecastHorizon === 30 ? '920px' : '100%',
              display: 'flex',
              alignItems: 'flex-end',
              gap: forecastHorizon === 30 ? '4px' : '8px',
              paddingBottom: '32px',
              borderBottom: '1px solid var(--nav-line)',
              position: 'relative',
            }}
          >
          {/* Reference Line for Current Stock Level */}
          {selectedProduct.currentStock <= maxVal && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: `${(selectedProduct.currentStock / maxVal) * 200 + 32}px`,
                borderTop: '2px dashed #ef5d44',
                zIndex: 5,
                pointerEvents: 'none',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '-18px',
                  fontSize: '0.7rem',
                  color: '#c52a12',
                  fontWeight: 800,
                  background: 'rgba(239, 93, 68, 0.15)',
                  padding: '2px 6px',
                  borderRadius: '4px',
                }}
              >
                Current Stock ({selectedProduct.currentStock})
              </span>
            </div>
          )}

          {/* Historical Days Bars */}
          {forecast.historyData.map((d, idx) => {
            const barHeight = Math.max(8, (d.actual / maxVal) * 200);
            return (
              <div
                key={`hist-${idx}`}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  height: '100%',
                  justifyContent: 'flex-end',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    fontSize: '0.675rem',
                    color: 'var(--nav-muted)',
                    marginBottom: '4px',
                  }}
                  className="font-mono"
                >
                  {d.actual}
                </div>
                <div
                  style={{
                    width: '100%',
                    height: `${barHeight}px`,
                    background: 'var(--ink)',
                    borderRadius: '4px 4px 0 0',
                    transition: 'background-color 0.2s ease, opacity 0.2s ease',
                  }}
                  title={`Actual Sales: ${d.actual} units on ${d.date}`}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: '-24px',
                    fontSize: '0.65rem',
                    color: 'var(--nav-muted)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {d.date.slice(5)}
                </div>
              </div>
            );
          })}

          {/* Divider between history & forecast */}
          <div
            style={{
              width: '2px',
              height: '100%',
              background: 'var(--nav-line)',
              margin: '0 4px',
              position: 'relative',
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: '-24px',
                left: '-20px',
                fontSize: '0.65rem',
                color: 'var(--ink)',
                fontWeight: 800,
                whiteSpace: 'nowrap',
                textTransform: 'uppercase',
              }}
            >
              Today
            </span>
          </div>

          {/* Forecast Days Bars with Uncertainty Envelopes */}
          {simulatedForecastDays.map((d, idx) => {
            const barHeight = Math.max(8, (d.forecastDemand / maxVal) * 200);
            const upperHeight = Math.max(8, (d.upperBound / maxVal) * 200);

            return (
              <div
                key={`fore-${idx}`}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  height: '100%',
                  justifyContent: 'flex-end',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    fontSize: '0.675rem',
                    color: '#0284c7',
                    fontWeight: 800,
                    marginBottom: '4px',
                  }}
                  className="font-mono"
                >
                  {d.forecastDemand}
                </div>

                {/* Upper Bound ghost background */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '0',
                    width: '100%',
                    height: `${upperHeight}px`,
                    background: 'rgba(2, 132, 199, 0.12)',
                    border: '1px dashed rgba(2, 132, 199, 0.4)',
                    borderRadius: '4px 4px 0 0',
                    pointerEvents: 'none',
                  }}
                />

                {/* Core Forecast Bar */}
                <div
                  style={{
                    width: '80%',
                    height: `${barHeight}px`,
                    background: '#0284c7',
                    borderRadius: '4px 4px 0 0',
                    zIndex: 2,
                  }}
                  title={`Forecast: ${d.forecastDemand} (90% CI: ${d.lowerBound} - ${d.upperBound})`}
                />

                <div
                  style={{
                    position: 'absolute',
                    bottom: '-24px',
                    fontSize: '0.65rem',
                    color: d.isWeekend ? '#b45309' : 'var(--ink)',
                    fontWeight: d.isWeekend ? 800 : 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {d.dayName.slice(0, 3)}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>

      {/* WHAT-IF SIMULATOR & MODEL COMPARISON AUDIT */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        {/* Simulator */}
        <div className="glass-panel" style={{ padding: '20px', background: 'var(--paper-elevated)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            <Zap size={18} color="#b45309" />
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, fontFamily: 'var(--display)', color: 'var(--ink)', textTransform: 'uppercase' }}>
              What-If Demand & Price Elasticity Simulator
            </h3>
          </div>
          <p style={{ fontSize: '0.775rem', color: 'var(--nav-muted)', marginBottom: '16px' }}>
            Simulate promotional discount campaigns or price shifts to preview expected consumer response
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Festival & Seasonal Surge Layer */}
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 'var(--radius-md)',
                background: '#fffbeb',
                border: '1.5px solid #ca8a04',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Sparkles size={16} color="#854d0e" />
                  <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#854d0e' }}>
                    Festival & Seasonal AI Surge
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={applyFestivalLift}
                  onChange={(e) => setApplyFestivalLift(e.target.checked)}
                  style={{ width: '18px', height: '18px', accentColor: '#ca8a04', cursor: 'pointer' }}
                />
              </div>

              {applyFestivalLift && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                  <select
                    value={activeFestivalId}
                    onChange={(e) => setActiveFestivalId(e.target.value as FestivalId)}
                    className="input-field"
                    style={{ flex: 1, padding: '6px 10px', fontSize: '0.775rem', fontWeight: 800, background: 'var(--paper-elevated)', borderColor: '#ca8a04' }}
                  >
                    {SeasonalFestivalService.FESTIVALS.map((fest) => (
                      <option key={fest.id} value={fest.id}>
                        {fest.name} (+{Math.round((fest.expectedSurgeMultiplier - 1) * 100)}%)
                      </option>
                    ))}
                  </select>
                  <span className="badge badge-amber font-mono" style={{ fontSize: '0.7rem' }}>
                    {SeasonalFestivalService.calculateProductFestivalMultiplier(
                      selectedProduct,
                      SeasonalFestivalService.FESTIVALS.find((f) => f.id === activeFestivalId) ||
                        SeasonalFestivalService.FESTIVALS[0],
                      SeasonalFestivalService.getCurrentSeason()
                    ).multiplier}x Lift
                  </span>
                </div>
              )}
            </div>

            {/* Promo toggle */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                borderRadius: 'var(--radius-md)',
                background: '#fcfbf8',
                border: '1px solid var(--nav-line)',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--ink)' }}>Upcoming Festival / Store Promo</div>
                <div style={{ fontSize: '0.725rem', color: 'var(--nav-muted)' }}>Estimated +35% demand lift</div>
              </div>
              <input
                type="checkbox"
                checked={simPromo}
                onChange={(e) => setSimPromo(e.target.checked)}
                style={{ width: '18px', height: '18px', accentColor: 'var(--ink)', cursor: 'pointer' }}
              />
            </div>

            {/* Discount Slider */}
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 'var(--radius-md)',
                background: '#fcfbf8',
                border: '1px solid var(--nav-line)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--ink)' }}>Simulate Discount %:</span>
                <span className="font-mono" style={{ color: '#0284c7', fontWeight: 800 }}>
                  {simPriceDiscount}% OFF
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="30"
                step="5"
                value={simPriceDiscount}
                onChange={(e) => setSimPriceDiscount(parseInt(e.target.value) || 0)}
                style={{ width: '100%', accentColor: 'var(--ink)', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--nav-muted)', marginTop: '4px' }}>
                <span>0% (Standard)</span>
                <span>15%</span>
                <span>30% Clearance</span>
              </div>
            </div>
          </div>
        </div>

        {/* Algorithm Benchmarking & Backtesting Info */}
        <div className="glass-panel" style={{ padding: '20px', background: 'var(--paper-elevated)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            <BrainCircuit size={18} color="#6d28d9" />
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, fontFamily: 'var(--display)', color: 'var(--ink)', textTransform: 'uppercase' }}>
              Algorithm Backtest & Validation
            </h3>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.825rem' }}>
            <tbody>
              <tr style={{ borderBottom: '1px solid var(--nav-line)' }}>
                <td style={{ padding: '10px 0', color: 'var(--nav-muted)' }}>Historical Data Points:</td>
                <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 700, color: 'var(--ink)' }}>{forecast.dataPointsCount} Daily Observations</td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--nav-line)' }}>
                <td style={{ padding: '10px 0', color: 'var(--nav-muted)' }}>Mean Absolute Error (MAE):</td>
                <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 800, color: '#047857' }} className="font-mono">
                  ±{forecast.metrics.mae} units/day
                </td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--nav-line)' }}>
                <td style={{ padding: '10px 0', color: 'var(--nav-muted)' }}>Weighted Absolute % Error (WAPE):</td>
                <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 800, color: '#0284c7' }} className="font-mono">
                  {forecast.metrics.wape}%
                </td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--nav-line)' }}>
                <td style={{ padding: '10px 0', color: 'var(--nav-muted)' }}>Baseline Naive Error:</td>
                <td style={{ padding: '10px 0', textAlign: 'right', color: 'var(--nav-muted)' }} className="font-mono">
                  ±{forecast.metrics.baselineMae} units/day
                </td>
              </tr>
              <tr>
                <td style={{ padding: '10px 0', color: 'var(--nav-muted)' }}>Data Sufficiency Guardrail:</td>
                <td style={{ padding: '10px 0', textAlign: 'right' }}>
                  {forecast.isDataSufficient ? (
                    <span className="badge badge-emerald">Verified (&gt;14 days history)</span>
                  ) : (
                    <span className="badge badge-amber">Sparse Data - Conservative Heuristic</span>
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
