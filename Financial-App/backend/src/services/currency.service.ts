import axios from 'axios';
import logger from '../utils/logger';
import db from '../config/database';
import Decimal from 'decimal.js';

interface CurrencyRate {
  code: string;
  name: string;
  symbol: string;
  rate: number;
  last_updated: Date;
}

interface CurrencyConversion {
  from_currency: string;
  to_currency: string;
  amount: number;
  converted_amount: number;
  exchange_rate: number;
  conversion_date: Date;
}

interface SupportedCurrency {
  code: string;
  name: string;
  symbol: string;
  decimal_places: number;
  is_base_currency: boolean;
  is_active: boolean;
}

class CurrencyService {
  private apiKey: string;
  private apiUrl: string;
  private baseCurrency: string;

  constructor() {
    this.apiKey = process.env.EXCHANGE_RATE_API_KEY || '';
    this.apiUrl = process.env.EXCHANGE_RATE_API_URL || 'https://api.exchangerate-api.com/v4/latest';
    this.baseCurrency = 'USD';
  }

  // Get supported currencies
  async getSupportedCurrencies(): Promise<SupportedCurrency[]> {
    try {
      const currencies = await db('currencies')
        .where({ is_active: true })
        .orderBy('code');

      if (currencies.length === 0) {
        // Initialize with default currencies if none exist
        await this.initializeDefaultCurrencies();
        return await this.getSupportedCurrencies();
      }

      return currencies;
    } catch (error) {
      logger.error('Error fetching supported currencies:', error);
      return this.getDefaultCurrencies();
    }
  }

  // Get current exchange rates
  async getExchangeRates(baseCurrency?: string): Promise<CurrencyRate[]> {
    try {
      const base = baseCurrency || this.baseCurrency;
      
      if (!this.apiKey) {
        // Return mock rates for development
        return this.getMockExchangeRates(base);
      }

      const response = await axios.get(`${this.apiUrl}/${base}`, {
        params: {
          access_key: this.apiKey
        },
        timeout: 10000
      });

      if (!response.data || !response.data.rates) {
        throw new Error('Invalid response from exchange rate API');
      }

      const rates: CurrencyRate[] = [];
      const supportedCurrencies = await this.getSupportedCurrencies();
      
      for (const currency of supportedCurrencies) {
        if (currency.code === base) {
          rates.push({
            code: currency.code,
            name: currency.name,
            symbol: currency.symbol,
            rate: 1.0,
            last_updated: new Date()
          });
        } else if (response.data.rates[currency.code]) {
          rates.push({
            code: currency.code,
            name: currency.name,
            symbol: currency.symbol,
            rate: response.data.rates[currency.code],
            last_updated: new Date()
          });
        }
      }

      // Cache the rates
      await this.cacheExchangeRates(rates, base);
      
      return rates;
    } catch (error) {
      logger.error('Error fetching exchange rates:', error);
      
      // Fallback to cached rates
      const cachedRates = await this.getCachedExchangeRates(baseCurrency);
      if (cachedRates.length > 0) {
        logger.info('Using cached exchange rates due to API error');
        return cachedRates;
      }
      
      // Final fallback to mock rates
      return this.getMockExchangeRates(baseCurrency || this.baseCurrency);
    }
  }

  // Convert amount between currencies
  async convertCurrency(fromCurrency: string, toCurrency: string, amount: number): Promise<CurrencyConversion> {
    try {
      if (fromCurrency === toCurrency) {
        return {
          from_currency: fromCurrency,
          to_currency: toCurrency,
          amount,
          converted_amount: amount,
          exchange_rate: 1.0,
          conversion_date: new Date()
        };
      }

      const rates = await this.getExchangeRates(fromCurrency);
      const targetRate = rates.find(rate => rate.code === toCurrency);
      
      if (!targetRate) {
        throw new Error(`Exchange rate not found for ${toCurrency}`);
      }

      const convertedAmount = new Decimal(amount)
        .mul(targetRate.rate)
        .toNumber();

      const conversion: CurrencyConversion = {
        from_currency: fromCurrency,
        to_currency: toCurrency,
        amount,
        converted_amount: convertedAmount,
        exchange_rate: targetRate.rate,
        conversion_date: new Date()
      };

      // Log the conversion for audit purposes
      await this.logCurrencyConversion(conversion);

      return conversion;
    } catch (error) {
      logger.error('Currency conversion error:', error);
      throw new Error(`Failed to convert ${fromCurrency} to ${toCurrency}`);
    }
  }

  // Convert transaction amounts to company base currency
  async convertTransactionToBaseCurrency(companyId: string, amount: number, fromCurrency: string): Promise<number> {
    try {
      const company = await db('companies').where({ id: companyId }).first();
      if (!company) {
        throw new Error('Company not found');
      }

      const baseCurrency = company.base_currency || 'USD';
      
      if (fromCurrency === baseCurrency) {
        return amount;
      }

      const conversion = await this.convertCurrency(fromCurrency, baseCurrency, amount);
      return conversion.converted_amount;
    } catch (error) {
      logger.error('Transaction currency conversion error:', error);
      throw error;
    }
  }

  // Get historical exchange rates
  async getHistoricalRates(date: string, baseCurrency?: string): Promise<CurrencyRate[]> {
    try {
      const base = baseCurrency || this.baseCurrency;
      
      // Check if we have cached historical data
      const cachedRates = await this.getCachedHistoricalRates(date, base);
      if (cachedRates.length > 0) {
        return cachedRates;
      }

      if (!this.apiKey) {
        // Return current rates as approximation for development
        return this.getMockExchangeRates(base);
      }

      // Some APIs support historical data with different endpoints
      const response = await axios.get(`${this.apiUrl}/${date}`, {
        params: {
          base: base,
          access_key: this.apiKey
        },
        timeout: 10000
      });

      if (!response.data || !response.data.rates) {
        throw new Error('Invalid historical rates response');
      }

      const rates: CurrencyRate[] = [];
      const supportedCurrencies = await this.getSupportedCurrencies();
      
      for (const currency of supportedCurrencies) {
        if (currency.code === base) {
          rates.push({
            code: currency.code,
            name: currency.name,
            symbol: currency.symbol,
            rate: 1.0,
            last_updated: new Date(date)
          });
        } else if (response.data.rates[currency.code]) {
          rates.push({
            code: currency.code,
            name: currency.name,
            symbol: currency.symbol,
            rate: response.data.rates[currency.code],
            last_updated: new Date(date)
          });
        }
      }

      // Cache historical rates
      await this.cacheHistoricalRates(rates, date, base);
      
      return rates;
    } catch (error) {
      logger.error('Error fetching historical rates:', error);
      return this.getMockExchangeRates(baseCurrency || this.baseCurrency);
    }
  }

  // Format currency amount for display
  formatCurrency(amount: number, currencyCode: string, locale?: string): string {
    try {
      const currency = this.getCurrencyInfo(currencyCode);
      const formatter = new Intl.NumberFormat(locale || 'en-US', {
        style: 'currency',
        currency: currencyCode,
        minimumFractionDigits: currency.decimal_places,
        maximumFractionDigits: currency.decimal_places
      });

      return formatter.format(amount);
    } catch (error) {
      logger.error('Currency formatting error:', error);
      return `${currencyCode} ${amount.toFixed(2)}`;
    }
  }

  // Get currency info
  getCurrencyInfo(currencyCode: string): SupportedCurrency {
    const defaultCurrencies = this.getDefaultCurrencies();
    return defaultCurrencies.find(c => c.code === currencyCode) || {
      code: currencyCode,
      name: currencyCode,
      symbol: currencyCode,
      decimal_places: 2,
      is_base_currency: false,
      is_active: true
    };
  }

  // Private helper methods

  private async initializeDefaultCurrencies(): Promise<void> {
    try {
      const defaultCurrencies = this.getDefaultCurrencies();
      
      for (const currency of defaultCurrencies) {
        await db('currencies').insert({
          code: currency.code,
          name: currency.name,
          symbol: currency.symbol,
          decimal_places: currency.decimal_places,
          is_base_currency: currency.is_base_currency,
          is_active: currency.is_active,
          created_at: new Date(),
          updated_at: new Date()
        }).onConflict('code').ignore();
      }

      logger.info('Default currencies initialized');
    } catch (error) {
      logger.error('Error initializing default currencies:', error);
    }
  }

  private getDefaultCurrencies(): SupportedCurrency[] {
    return [
      { code: 'USD', name: 'US Dollar', symbol: '$', decimal_places: 2, is_base_currency: true, is_active: true },
      { code: 'EUR', name: 'Euro', symbol: '€', decimal_places: 2, is_base_currency: false, is_active: true },
      { code: 'GBP', name: 'British Pound', symbol: '£', decimal_places: 2, is_base_currency: false, is_active: true },
      { code: 'JPY', name: 'Japanese Yen', symbol: '¥', decimal_places: 0, is_base_currency: false, is_active: true },
      { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', decimal_places: 2, is_base_currency: false, is_active: true },
      { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', decimal_places: 2, is_base_currency: false, is_active: true },
      { code: 'CHF', name: 'Swiss Franc', symbol: 'Fr', decimal_places: 2, is_base_currency: false, is_active: true },
      { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', decimal_places: 2, is_base_currency: false, is_active: true },
      { code: 'INR', name: 'Indian Rupee', symbol: '₹', decimal_places: 2, is_base_currency: false, is_active: true },
      { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', decimal_places: 2, is_base_currency: false, is_active: true }
    ];
  }

  private getMockExchangeRates(baseCurrency: string): CurrencyRate[] {
    const defaultRates: { [key: string]: number } = {
      'USD': 1.0,
      'EUR': 0.85,
      'GBP': 0.73,
      'JPY': 110.0,
      'CAD': 1.25,
      'AUD': 1.35,
      'CHF': 0.92,
      'CNY': 6.45,
      'INR': 74.5,
      'BRL': 5.2
    };

    const currencies = this.getDefaultCurrencies();
    const baseRate = defaultRates[baseCurrency] || 1.0;

    return currencies.map(currency => ({
      code: currency.code,
      name: currency.name,
      symbol: currency.symbol,
      rate: currency.code === baseCurrency ? 1.0 : (defaultRates[currency.code] || 1.0) / baseRate,
      last_updated: new Date()
    }));
  }

  private async cacheExchangeRates(rates: CurrencyRate[], baseCurrency: string): Promise<void> {
    try {
      for (const rate of rates) {
        await db('exchange_rates').insert({
          base_currency: baseCurrency,
          target_currency: rate.code,
          rate: rate.rate,
          rate_date: new Date().toISOString().split('T')[0],
          created_at: new Date()
        }).onConflict(['base_currency', 'target_currency', 'rate_date']).merge();
      }
    } catch (error) {
      logger.error('Error caching exchange rates:', error);
    }
  }

  private async getCachedExchangeRates(baseCurrency?: string): Promise<CurrencyRate[]> {
    try {
      const base = baseCurrency || this.baseCurrency;
      const today = new Date().toISOString().split('T')[0];
      
      const cachedRates = await db('exchange_rates')
        .join('currencies', 'exchange_rates.target_currency', 'currencies.code')
        .where('exchange_rates.base_currency', base)
        .where('exchange_rates.rate_date', today)
        .select(
          'currencies.code',
          'currencies.name',
          'currencies.symbol',
          'exchange_rates.rate',
          'exchange_rates.created_at as last_updated'
        );

      return cachedRates.map(rate => ({
        code: rate.code,
        name: rate.name,
        symbol: rate.symbol,
        rate: parseFloat(rate.rate),
        last_updated: new Date(rate.last_updated)
      }));
    } catch (error) {
      logger.error('Error fetching cached exchange rates:', error);
      return [];
    }
  }

  private async getCachedHistoricalRates(date: string, baseCurrency: string): Promise<CurrencyRate[]> {
    try {
      const cachedRates = await db('exchange_rates')
        .join('currencies', 'exchange_rates.target_currency', 'currencies.code')
        .where('exchange_rates.base_currency', baseCurrency)
        .where('exchange_rates.rate_date', date)
        .select(
          'currencies.code',
          'currencies.name', 
          'currencies.symbol',
          'exchange_rates.rate',
          'exchange_rates.created_at as last_updated'
        );

      return cachedRates.map(rate => ({
        code: rate.code,
        name: rate.name,
        symbol: rate.symbol,
        rate: parseFloat(rate.rate),
        last_updated: new Date(rate.last_updated)
      }));
    } catch (error) {
      logger.error('Error fetching cached historical rates:', error);
      return [];
    }
  }

  private async cacheHistoricalRates(rates: CurrencyRate[], date: string, baseCurrency: string): Promise<void> {
    try {
      for (const rate of rates) {
        await db('exchange_rates').insert({
          base_currency: baseCurrency,
          target_currency: rate.code,
          rate: rate.rate,
          rate_date: date,
          created_at: new Date()
        }).onConflict(['base_currency', 'target_currency', 'rate_date']).ignore();
      }
    } catch (error) {
      logger.error('Error caching historical rates:', error);
    }
  }

  private async logCurrencyConversion(conversion: CurrencyConversion): Promise<void> {
    try {
      await db('currency_conversions').insert({
        from_currency: conversion.from_currency,
        to_currency: conversion.to_currency,
        amount: conversion.amount,
        converted_amount: conversion.converted_amount,
        exchange_rate: conversion.exchange_rate,
        conversion_date: conversion.conversion_date,
        created_at: new Date()
      });
    } catch (error) {
      logger.error('Error logging currency conversion:', error);
    }
  }
}

export const currencyService = new CurrencyService();