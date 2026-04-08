import { Router, Response } from 'express';
import { AuthRequest } from '@/types';
import { bankSyncService } from '@/services/bankSync.service';
import { requireAuth, requireRole } from '@/middleware/auth';
import logger from '@/utils/logger';

const router = Router();

// Get all bank connections for a company
router.get('/:companyId/connections', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const connections = await bankSyncService.getBankConnections(companyId);
    res.json({ 
      message: 'Bank connections retrieved successfully',
      connections 
    });
  } catch (error) {
    logger.error('Get bank connections error:', error);
    res.status(500).json({ error: 'Failed to retrieve bank connections' });
  }
});

// Connect to a bank
router.post('/:companyId/connect', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    const { bank_name, credentials } = req.body;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!bank_name) {
      return res.status(400).json({ error: 'Bank name is required' });
    }

    const result = await bankSyncService.connectBank(companyId, bank_name, credentials);
    
    if (result.success) {
      res.status(201).json({
        message: 'Bank connected successfully',
        connection_id: result.connection_id
      });
    } else {
      res.status(400).json({ error: result.error });
    }
  } catch (error) {
    logger.error('Bank connect error:', error);
    res.status(500).json({ error: 'Failed to connect bank' });
  }
});

// Disconnect a bank
router.delete('/:companyId/connections/:connectionId', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, connectionId } = req.params;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const result = await bankSyncService.disconnectBank(connectionId, companyId);
    
    if (result.success) {
      res.json({ message: 'Bank disconnected successfully' });
    } else {
      res.status(400).json({ error: result.error });
    }
  } catch (error) {
    logger.error('Bank disconnect error:', error);
    res.status(500).json({ error: 'Failed to disconnect bank' });
  }
});

// Sync transactions from all connected banks
router.post('/:companyId/sync', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const result = await bankSyncService.syncAllTransactions(companyId);
    
    res.json({
      message: 'Bank sync completed',
      result
    });
  } catch (error) {
    logger.error('Bank sync error:', error);
    res.status(500).json({ error: 'Failed to sync bank transactions' });
  }
});

// Get bank transactions
router.get('/:companyId/transactions', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    const { limit = 50, matched } = req.query;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const transactions = await bankSyncService.getBankTransactions(
      companyId, 
      parseInt(limit as string)
    );

    // Filter by matched status if specified
    let filteredTransactions = transactions;
    if (matched !== undefined) {
      const isMatched = matched === 'true';
      filteredTransactions = transactions.filter(tx => tx.matched === isMatched);
    }

    res.json({
      message: 'Bank transactions retrieved successfully',
      transactions: filteredTransactions,
      total: filteredTransactions.length
    });
  } catch (error) {
    logger.error('Get bank transactions error:', error);
    res.status(500).json({ error: 'Failed to retrieve bank transactions' });
  }
});

// Test bank API connection
router.get('/test', requireAuth, requireRole(['admin']), async (req: AuthRequest, res: Response) => {
  try {
    const result = await bankSyncService.testConnection();
    res.json(result);
  } catch (error) {
    logger.error('Bank API test error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to test bank API connection' 
    });
  }
});

// Get available banks (simulation)
router.get('/banks', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    // In production, this would fetch from the bank API provider
    const availableBanks = [
      {
        id: 'chase',
        name: 'Chase Bank',
        logo: '/images/banks/chase.png',
        supports_business: true,
        connection_type: 'oauth'
      },
      {
        id: 'wells_fargo',
        name: 'Wells Fargo',
        logo: '/images/banks/wells-fargo.png',
        supports_business: true,
        connection_type: 'oauth'
      },
      {
        id: 'bank_of_america',
        name: 'Bank of America',
        logo: '/images/banks/boa.png',
        supports_business: true,
        connection_type: 'oauth'
      },
      {
        id: 'citibank',
        name: 'Citibank',
        logo: '/images/banks/citi.png',
        supports_business: true,
        connection_type: 'oauth'
      },
      {
        id: 'silicon_valley_bank',
        name: 'Silicon Valley Bank',
        logo: '/images/banks/svb.png',
        supports_business: true,
        connection_type: 'oauth'
      }
    ];

    res.json({
      message: 'Available banks retrieved successfully',
      banks: availableBanks
    });
  } catch (error) {
    logger.error('Get banks error:', error);
    res.status(500).json({ error: 'Failed to retrieve available banks' });
  }
});

export default router;