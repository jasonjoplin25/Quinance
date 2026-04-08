import axios from 'axios';
import logger from '../utils/logger';
import db from '../config/database';

interface BankAccount {
  id: string;
  name: string;
  type: string;
  balance: number;
  currency: string;
  bank_name: string;
  account_number_masked: string;
}

interface BankTransaction {
  id: string;
  account_id: string;
  amount: number;
  description: string;
  date: string;
  type: 'debit' | 'credit';
  category?: string;
  merchant?: string;
  pending: boolean;
}

interface BankConnection {
  id: string;
  bank_name: string;
  connection_status: 'connected' | 'disconnected' | 'error' | 'requires_reauth';
  last_sync: Date | null;
  accounts: BankAccount[];
}

interface SyncResult {
  success: boolean;
  accounts_synced: number;
  transactions_imported: number;
  errors: string[];
  last_sync: Date;
}

class BankSyncService {
  private apiBaseUrl: string;
  private apiKey: string;
  private isConfigured: boolean;

  constructor() {
    this.apiBaseUrl = process.env.BANK_API_URL || 'https://api.sandbox-bank.com';
    this.apiKey = process.env.BANK_API_KEY || '';
    this.isConfigured = !!this.apiKey;

    if (!this.isConfigured) {
      logger.warn('Bank sync service not configured - bank integration will be simulated');
    }
  }

  // Get all bank connections for a company
  async getBankConnections(companyId: string): Promise<BankConnection[]> {
    try {
      const connections = await db('bank_connections')
        .where({ company_id: companyId })
        .select('*');

      return await Promise.all(connections.map(async (conn) => {
        const accounts = await db('bank_accounts')
          .where({ connection_id: conn.id })
          .select('*');

        return {
          id: conn.id,
          bank_name: conn.bank_name,
          connection_status: conn.status,
          last_sync: conn.last_sync,
          accounts: accounts
        };
      }));
    } catch (error) {
      logger.error('Error fetching bank connections:', error);
      return [];
    }
  }

  // Connect to a bank (OAuth flow simulation)
  async connectBank(companyId: string, bankName: string, credentials: any): Promise<{ success: boolean; connection_id?: string; error?: string }> {
    try {
      if (!this.isConfigured) {
        // Simulate bank connection for development
        return this.simulateBankConnection(companyId, bankName);
      }

      // In production, this would initiate OAuth flow with the bank
      const response = await axios.post(`${this.apiBaseUrl}/connect`, {
        bank_name: bankName,
        credentials,
        company_id: companyId
      }, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data.success) {
        // Store connection in database
        const [connectionId] = await db('bank_connections').insert({
          id: `conn_${Date.now()}`,
          company_id: companyId,
          bank_name: bankName,
          external_connection_id: response.data.connection_id,
          status: 'connected',
          created_at: new Date(),
          updated_at: new Date()
        }).returning('id');

        return { success: true, connection_id: connectionId };
      } else {
        return { success: false, error: response.data.error };
      }
    } catch (error) {
      logger.error('Bank connection error:', error);
      return { success: false, error: 'Failed to connect to bank' };
    }
  }

  // Simulate bank connection for development/demo
  private async simulateBankConnection(companyId: string, bankName: string): Promise<{ success: boolean; connection_id?: string; error?: string }> {
    try {
      const connectionId = `conn_sim_${Date.now()}`;

      // Create simulated bank connection
      await db('bank_connections').insert({
        id: connectionId,
        company_id: companyId,
        bank_name: bankName,
        external_connection_id: `ext_${connectionId}`,
        status: 'connected',
        created_at: new Date(),
        updated_at: new Date()
      });

      // Create simulated bank accounts
      const simulatedAccounts = [
        {
          id: `acc_checking_${Date.now()}`,
          connection_id: connectionId,
          name: 'Business Checking',
          type: 'checking',
          balance: 25000.00,
          currency: 'USD',
          account_number_masked: '****1234',
          created_at: new Date()
        },
        {
          id: `acc_savings_${Date.now()}`,
          connection_id: connectionId,
          name: 'Business Savings',
          type: 'savings',
          balance: 50000.00,
          currency: 'USD',
          account_number_masked: '****5678',
          created_at: new Date()
        }
      ];

      await db('bank_accounts').insert(simulatedAccounts);

      logger.info(`Simulated bank connection created for ${bankName} (Company: ${companyId})`);
      return { success: true, connection_id: connectionId };
    } catch (error) {
      logger.error('Simulated bank connection error:', error);
      return { success: false, error: 'Failed to simulate bank connection' };
    }
  }

  // Sync transactions from all connected banks
  async syncAllTransactions(companyId: string): Promise<SyncResult> {
    const result: SyncResult = {
      success: true,
      accounts_synced: 0,
      transactions_imported: 0,
      errors: [],
      last_sync: new Date()
    };

    try {
      const connections = await this.getBankConnections(companyId);

      for (const connection of connections) {
        if (connection.connection_status === 'connected') {
          const syncResult = await this.syncConnectionTransactions(connection.id, companyId);
          result.accounts_synced += syncResult.accounts_synced;
          result.transactions_imported += syncResult.transactions_imported;
          result.errors.push(...syncResult.errors);
        }
      }

      // Update last sync time for all connections
      await db('bank_connections')
        .where({ company_id: companyId })
        .update({ last_sync: result.last_sync });

      logger.info(`Bank sync completed for company ${companyId}: ${result.transactions_imported} transactions imported`);
    } catch (error) {
      logger.error('Bank sync error:', error);
      result.success = false;
      result.errors.push('Failed to sync bank transactions');
    }

    return result;
  }

  // Sync transactions for a specific bank connection
  private async syncConnectionTransactions(connectionId: string, companyId: string): Promise<SyncResult> {
    const result: SyncResult = {
      success: true,
      accounts_synced: 0,
      transactions_imported: 0,
      errors: [],
      last_sync: new Date()
    };

    try {
      if (!this.isConfigured) {
        // Simulate transaction sync for development
        return this.simulateTransactionSync(connectionId, companyId);
      }

      const connection = await db('bank_connections')
        .where({ id: connectionId })
        .first();

      if (!connection) {
        result.errors.push('Bank connection not found');
        return result;
      }

      // Fetch transactions from bank API
      const response = await axios.get(`${this.apiBaseUrl}/transactions`, {
        params: {
          connection_id: connection.external_connection_id,
          since: connection.last_sync || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
        },
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      });

      const transactions: BankTransaction[] = response.data.transactions;

      // Import transactions
      for (const transaction of transactions) {
        await this.importTransaction(transaction, companyId);
        result.transactions_imported++;
      }

      result.accounts_synced = 1;
    } catch (error) {
      logger.error('Connection sync error:', error);
      result.success = false;
      result.errors.push(`Failed to sync connection ${connectionId}`);
    }

    return result;
  }

  // Simulate transaction sync for development
  private async simulateTransactionSync(connectionId: string, companyId: string): Promise<SyncResult> {
    const result: SyncResult = {
      success: true,
      accounts_synced: 1,
      transactions_imported: 0,
      errors: [],
      last_sync: new Date()
    };

    try {
      // Generate simulated transactions
      const simulatedTransactions = this.generateSimulatedTransactions(connectionId);

      for (const transaction of simulatedTransactions) {
        // Check if transaction already exists
        const existing = await db('bank_transactions')
          .where({ external_transaction_id: transaction.id })
          .first();

        if (!existing) {
          await db('bank_transactions').insert({
            id: `btx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            company_id: companyId,
            connection_id: connectionId,
            external_transaction_id: transaction.id,
            amount: transaction.amount,
            description: transaction.description,
            transaction_date: transaction.date,
            type: transaction.type,
            category: transaction.category,
            merchant: transaction.merchant,
            pending: transaction.pending,
            created_at: new Date()
          });

          result.transactions_imported++;
        }
      }

      logger.info(`Simulated sync: imported ${result.transactions_imported} transactions`);
    } catch (error) {
      logger.error('Simulated sync error:', error);
      result.success = false;
      result.errors.push('Failed to simulate transaction sync');
    }

    return result;
  }

  // Generate realistic simulated transactions
  private generateSimulatedTransactions(connectionId: string): BankTransaction[] {
    const transactions: BankTransaction[] = [];
    const merchants = ['Amazon Business', 'Office Depot', 'Staples', 'FedEx', 'UPS', 'Verizon Business', 'PG&E', 'City Water', 'Comcast Business'];
    const categories = ['Office Supplies', 'Shipping', 'Utilities', 'Internet', 'Software'];

    // Generate 5-10 transactions from the last 7 days
    const transactionCount = Math.floor(Math.random() * 6) + 5;

    for (let i = 0; i < transactionCount; i++) {
      const merchant = merchants[Math.floor(Math.random() * merchants.length)];
      const category = categories[Math.floor(Math.random() * categories.length)];
      const amount = Math.round((Math.random() * 500 + 10) * 100) / 100; // $10-$510
      const daysAgo = Math.floor(Math.random() * 7);
      const date = new Date();
      date.setDate(date.getDate() - daysAgo);

      transactions.push({
        id: `sim_tx_${Date.now()}_${i}`,
        account_id: `acc_checking_${connectionId}`,
        amount: -amount, // Negative for expenses
        description: `${merchant} Purchase`,
        date: date.toISOString().split('T')[0],
        type: 'debit',
        category,
        merchant,
        pending: Math.random() < 0.1 // 10% chance of pending
      });
    }

    // Add some income transactions
    const incomeCount = Math.floor(Math.random() * 3) + 1;
    for (let i = 0; i < incomeCount; i++) {
      const amount = Math.round((Math.random() * 5000 + 1000) * 100) / 100; // $1000-$6000
      const daysAgo = Math.floor(Math.random() * 7);
      const date = new Date();
      date.setDate(date.getDate() - daysAgo);

      transactions.push({
        id: `sim_tx_income_${Date.now()}_${i}`,
        account_id: `acc_checking_${connectionId}`,
        amount: amount, // Positive for income
        description: 'Customer Payment - Invoice #INV-001',
        date: date.toISOString().split('T')[0],
        type: 'credit',
        category: 'Revenue',
        merchant: 'Customer Payment',
        pending: false
      });
    }

    return transactions;
  }

  // Import a single transaction
  private async importTransaction(transaction: BankTransaction, companyId: string): Promise<void> {
    try {
      // Check if transaction already exists
      const existing = await db('bank_transactions')
        .where({ external_transaction_id: transaction.id })
        .first();

      if (existing) {
        return; // Skip duplicate
      }

      // Insert the transaction
      await db('bank_transactions').insert({
        id: `btx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        company_id: companyId,
        external_transaction_id: transaction.id,
        amount: transaction.amount,
        description: transaction.description,
        transaction_date: transaction.date,
        type: transaction.type,
        category: transaction.category,
        merchant: transaction.merchant,
        pending: transaction.pending,
        created_at: new Date()
      });

      logger.debug(`Imported bank transaction: ${transaction.description} (${transaction.amount})`);
    } catch (error) {
      logger.error('Transaction import error:', error);
      throw error;
    }
  }

  // Get recent bank transactions for a company
  async getBankTransactions(companyId: string, limit: number = 50): Promise<any[]> {
    try {
      const transactions = await db('bank_transactions')
        .where({ company_id: companyId })
        .orderBy('transaction_date', 'desc')
        .limit(limit)
        .select('*');

      return transactions;
    } catch (error) {
      logger.error('Error fetching bank transactions:', error);
      return [];
    }
  }

  // Disconnect a bank connection
  async disconnectBank(connectionId: string, companyId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await db('bank_connections')
        .where({ id: connectionId, company_id: companyId })
        .update({ 
          status: 'disconnected',
          updated_at: new Date()
        });

      logger.info(`Bank connection ${connectionId} disconnected for company ${companyId}`);
      return { success: true };
    } catch (error) {
      logger.error('Bank disconnect error:', error);
      return { success: false, error: 'Failed to disconnect bank' };
    }
  }

  // Test bank API connection
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      if (!this.isConfigured) {
        return {
          success: true,
          message: 'Bank sync service running in simulation mode'
        };
      }

      const response = await axios.get(`${this.apiBaseUrl}/health`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        },
        timeout: 5000
      });

      return {
        success: response.status === 200,
        message: response.status === 200 ? 'Bank API connection successful' : 'Bank API connection failed'
      };
    } catch (error) {
      return {
        success: false,
        message: `Bank API connection error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }
}

export const bankSyncService = new BankSyncService();