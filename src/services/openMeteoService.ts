/**
 * Open-Meteo Weather Service
 * External API integration for experimental weather-based demand forecasting in retail.
 * Fetches temperature and precipitation to model micro-climate demand surges.
 */

export interface StoreCoordinates {
  storeId: string;
  storeName: string;
  city: string;
  latitude: number;
  longitude: number;
}

export interface DailyWeatherForecast {
  date: string;
  maxTemperature: number;
  precipitationMm: number;
  weatherCode: number;
  weatherDescription: string;
  demandImpactFactor: number;
  impactReason: string;
}

export interface StoreWeatherReport {
  city: string;
  storeName: string;
  currentTemperature: number;
  forecast: DailyWeatherForecast[];
  dominantCondition: string;
  isSimulatedFallback: boolean;
}

const STORE_COORDINATES: Record<string, StoreCoordinates> = {
  'br-1': {
    storeId: 'br-1',
    storeName: 'Mumbai Flagship Store',
    city: 'Mumbai',
    latitude: 19.0760,
    longitude: 72.8777,
  },
  'br-2': {
    storeId: 'br-2',
    storeName: 'Delhi Central Hypermarket',
    city: 'New Delhi',
    latitude: 28.6139,
    longitude: 77.2090,
  },
  'br-3': {
    storeId: 'br-3',
    storeName: 'Bengaluru Express Mart',
    city: 'Bengaluru',
    latitude: 12.9716,
    longitude: 77.5946,
  },
  'all': {
    storeId: 'all',
    storeName: 'All Supermarket Branches (Fleet Average)',
    city: 'Mumbai',
    latitude: 19.0760,
    longitude: 72.8777,
  },
};

const getWeatherDescription = (code: number): string => {
  if (code === 0) return 'Clear Sunny Sky';
  if (code >= 1 && code <= 3) return 'Partly Cloudy';
  if (code >= 51 && code <= 67) return 'Rain Showers';
  if (code >= 71 && code <= 77) return 'Snow / Hail';
  if (code >= 80 && code <= 82) return 'Heavy Downpour';
  if (code >= 95) return 'Thunderstorm';
  return 'Overcast';
};

export class OpenMeteoService {
  /**
   * Fetch 7-day weather forecast from Open-Meteo REST API
   * Free & open API without mandatory auth tokens.
   */
  public static async getStoreWeatherForecast(storeId: string = 'br-1'): Promise<StoreWeatherReport> {
    const coords = STORE_COORDINATES[storeId] || STORE_COORDINATES['br-1'];
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&daily=temperature_2m_max,precipitation_sum,weathercode&current_weather=true&timezone=Asia%2FKolkata`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Open-Meteo HTTP ${response.status}`);
      }

      const data = await response.json();
      const dailyDates: string[] = data.daily?.time || [];
      const dailyMaxTemp: number[] = data.daily?.temperature_2m_max || [];
      const dailyPrecip: number[] = data.daily?.precipitation_sum || [];
      const dailyCodes: number[] = data.daily?.weathercode || [];

      const forecastList: DailyWeatherForecast[] = dailyDates.map((dateStr, idx) => {
        const temp = dailyMaxTemp[idx] ?? 31.0;
        const rain = dailyPrecip[idx] ?? 0.0;
        const code = dailyCodes[idx] ?? 0;
        const desc = getWeatherDescription(code);

        let factor = 1.0;
        let reason = 'Normal Seasonal Weather';

        if (rain > 5.0) {
          factor = 1.18; // +18% surge for packaged food, instant meals, umbrellas
          reason = `Rainy (${rain.toFixed(1)}mm) — Boosts comfort snacks & beverage demand`;
        } else if (temp > 33.0) {
          factor = 1.22; // +22% heatwave surge for cold beverages, ice cream, dairy
          reason = `High Heat (${temp.toFixed(1)}°C) — Cold drink & dairy surge`;
        } else if (temp < 18.0) {
          factor = 1.12; // Winter demand for hot drinks, soup
          reason = `Chilly Weather (${temp.toFixed(1)}°C) — Hot beverages & soup spike`;
        }

        return {
          date: dateStr,
          maxTemperature: Math.round(temp * 10) / 10,
          precipitationMm: Math.round(rain * 10) / 10,
          weatherCode: code,
          weatherDescription: desc,
          demandImpactFactor: factor,
          impactReason: reason,
        };
      });

      return {
        city: coords.city,
        storeName: coords.storeName,
        currentTemperature: data.current_weather?.temperature ?? 31.5,
        forecast: forecastList,
        dominantCondition: forecastList[0]?.weatherDescription || 'Sunny',
        isSimulatedFallback: false,
      };
    } catch (err) {
      // Graceful offline fallback simulation for resilience
      return this.generateSimulatedReport(coords);
    }
  }

  /**
   * Determine category-specific demand multiplier from weather
   */
  public static getCategoryWeatherMultiplier(category: string, weather: DailyWeatherForecast | null): number {
    if (!weather) return 1.0;

    const cat = category.toLowerCase();
    if (weather.maxTemperature > 33.0) {
      if (cat.includes('beverage') || cat.includes('drink') || cat.includes('dairy')) {
        return 1.25;
      }
    }

    if (weather.precipitationMm > 5.0) {
      if (cat.includes('food') || cat.includes('snack') || cat.includes('bakery')) {
        return 1.20;
      }
      if (cat.includes('produce') || cat.includes('fruit')) {
        return 0.95; // Rain slightly slows physical vegetable foot traffic
      }
    }

    return weather.demandImpactFactor;
  }

  private static generateSimulatedReport(coords: StoreCoordinates): StoreWeatherReport {
    const today = new Date();
    const days: DailyWeatherForecast[] = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      const isRainyDay = i === 2 || i === 5;
      const temp = isRainyDay ? 28.5 : (32.0 + (i % 3));
      const rain = isRainyDay ? 12.4 : 0.2;
      const factor = isRainyDay ? 1.18 : (temp > 33.0 ? 1.22 : 1.02);

      days.push({
        date: d.toISOString().split('T')[0],
        maxTemperature: temp,
        precipitationMm: rain,
        weatherCode: isRainyDay ? 61 : 1,
        weatherDescription: isRainyDay ? 'Monsoon Showers' : 'Warm & Sunny',
        demandImpactFactor: factor,
        impactReason: isRainyDay ? 'Showers — Boosts ready-to-eat & warm drinks' : 'Warm sunny footfall',
      });
    }

    return {
      city: coords.city,
      storeName: coords.storeName,
      currentTemperature: 31.0,
      forecast: days,
      dominantCondition: 'Warm & Sunny',
      isSimulatedFallback: true,
    };
  }
}
