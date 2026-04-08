import { Router, Response } from 'express';
import { AuthRequest } from '@/types';
import { currencyService } from '@/services/currency.service';
import { requireAuth, requireRole } from '@/middleware/auth';
import logger from '@/utils/logger';

const router = Router();

// Get supported currencies
router.get('/supported', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const currencies = await currencyService.getSupportedCurrencies();
    
    res.json({
      message: 'Supported currencies retrieved successfully',
      currencies
    });
  } catch (error) {
    logger.error('Get supported currencies error:', error);
    res.status(500).json({ error: 'Failed to retrieve supported currencies' });
  }
});

// Get current exchange rates
router.get('/rates', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { base_currency } = req.query;
    
    const rates = await currencyService.getExchangeRates(base_currency as string);
    
    res.json({
      message: 'Exchange rates retrieved successfully',
      base_currency: base_currency || 'USD',
      rates,
      last_updated: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Get exchange rates error:', error);
    res.status(500).json({ error: 'Failed to retrieve exchange rates' });
  }
});

// Get historical exchange rates
router.get('/rates/historical', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { date, base_currency } = req.query;
    
    if (!date) {
      return res.status(400).json({ error: 'Date parameter is required' });
    }

    const rates = await currencyService.getHistoricalRates(
      date as string, 
      base_currency as string
    );
    
    res.json({
      message: 'Historical exchange rates retrieved successfully',
      date,
      base_currency: base_currency || 'USD',
      rates
    });
  } catch (error) {
    logger.error('Get historical rates error:', error);
    res.status(500).json({ error: 'Failed to retrieve historical exchange rates' });
  }
});

// Convert currency
router.post('/convert', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { from_currency, to_currency, amount } = req.body;
    
    if (!from_currency || !to_currency || amount === undefined) {
      return res.status(400).json({ 
        error: 'from_currency, to_currency, and amount are required' 
      });
    }

    if (amount < 0) {
      return res.status(400).json({ error: 'Amount must be positive' });
    }

    const conversion = await currencyService.convertCurrency(
      from_currency,
      to_currency,
      parseFloat(amount)
    );
    
    res.json({
      message: 'Currency conversion completed successfully',
      conversion
    });
  } catch (error) {
    logger.error('Currency conversion error:', error);
    res.status(500).json({ error: 'Failed to convert currency' });
  }
});

// Convert to company base currency
router.post('/:companyId/convert-to-base', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    const { amount, from_currency } = req.body;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!from_currency || amount === undefined) {
      return res.status(400).json({ 
        error: 'from_currency and amount are required' 
      });
    }

    const convertedAmount = await currencyService.convertTransactionToBaseCurrency(
      companyId,
      parseFloat(amount),
      from_currency
    );
    
    res.json({
      message: 'Conversion to base currency completed successfully',
      original_amount: parseFloat(amount),
      from_currency,
      converted_amount: convertedAmount,
      conversion_date: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Convert to base currency error:', error);
    res.status(500).json({ error: 'Failed to convert to base currency' });
  }
});

// Format currency amount
router.post('/format', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { amount, currency_code, locale } = req.body;
    
    if (amount === undefined || !currency_code) {
      return res.status(400).json({ 
        error: 'amount and currency_code are required' 
      });
    }

    const formattedAmount = currencyService.formatCurrency(
      parseFloat(amount),
      currency_code,
      locale
    );
    
    res.json({
      message: 'Currency formatted successfully',
      original_amount: parseFloat(amount),
      currency_code,
      formatted_amount: formattedAmount,
      locale: locale || 'en-US'
    });
  } catch (error) {
    logger.error('Currency formatting error:', error);
    res.status(500).json({ error: 'Failed to format currency' });
  }
});

// Get currency info
router.get('/info/:currencyCode', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { currencyCode } = req.params;
    
    const currencyInfo = currencyService.getCurrencyInfo(currencyCode.toUpperCase());
    
    res.json({
      message: 'Currency information retrieved successfully',
      currency: currencyInfo
    });
  } catch (error) {
    logger.error('Get currency info error:', error);
    res.status(500).json({ error: 'Failed to retrieve currency information' });
  }
});

// Update company currency settings (admin only)
router.put('/:companyId/settings', requireAuth, requireRole(['admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    const { base_currency, supported_currencies } = req.body;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!base_currency) {
      return res.status(400).json({ error: 'base_currency is required' });
    }

    // Validate base currency exists
    const supportedCurrencies = await currencyService.getSupportedCurrencies();
    const isValidCurrency = supportedCurrencies.some(c => c.code === base_currency);
    
    if (!isValidCurrency) {
      return res.status(400).json({ error: 'Invalid base currency code' });
    }

    // Update company currency settings
    const db = require('@/config/database').default;
    await db('companies')
      .where({ id: companyId })
      .update({
        base_currency,
        supported_currencies: supported_currencies ? JSON.stringify(supported_currencies) : null,
        updated_at: new Date()
      });
    
    res.json({
      message: 'Company currency settings updated successfully',
      base_currency,
      supported_currencies
    });
  } catch (error) {
    logger.error('Update currency settings error:', error);
    res.status(500).json({ error: 'Failed to update currency settings' });
  }
});

// Get company currency settings
router.get('/:companyId/settings', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const db = require('@/config/database').default;
    const company = await db('companies')
      .where({ id: companyId })
      .select('base_currency', 'supported_currencies')
      .first();

    if (!company) {
      return res.status(404).json({ error: 'Company not found' });
    }

    res.json({
      message: 'Company currency settings retrieved successfully',
      base_currency: company.base_currency || 'USD',
      supported_currencies: company.supported_currencies ? 
        JSON.parse(company.supported_currencies) : ['USD']
    });
  } catch (error) {
    logger.error('Get currency settings error:', error);
    res.status(500).json({ error: 'Failed to retrieve currency settings' });
  }
});

// Refresh exchange rates (admin only)
router.post('/refresh-rates', requireAuth, requireRole(['admin']), async (req: AuthRequest, res: Response) => {
  try {
    const { base_currency } = req.body;
    
    const rates = await currencyService.getExchangeRates(base_currency);
    
    res.json({
      message: 'Exchange rates refreshed successfully',
      base_currency: base_currency || 'USD',
      rates_count: rates.length,
      last_updated: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Refresh rates error:', error);
    res.status(500).json({ error: 'Failed to refresh exchange rates' });
  }
});

export default router;