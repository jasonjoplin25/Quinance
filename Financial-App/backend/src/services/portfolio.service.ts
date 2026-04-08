import knex from '@/config/database';
import logger from '@/utils/logger';
import AccountingService from '@/services/accounting.service';

export interface Portfolio {
  id: string;
  company_id: string;
  name: string;
  description?: string;
  portfolio_type: 'personal' | 'business' | 'investment' | 'retirement';
  is_default: boolean;
  total_value: number;
  total_cost_basis: number;
  settings?: any;
  created_at: string;
  updated_at: string;
}

export interface PortfolioAsset {
  id: string;
  portfolio_id: string;
  category_id: string;
  name: string;
  symbol?: string;
  description?: string;
  quantity: number;
  current_price: number;
  current_value: number;
  cost_basis: number;
  unrealized_gain_loss: number;
  asset_type: string;
  purchase_date?: string;
  purchase_price?: number;
  location?: string;
  condition?: string;
  notes?: string;
  external_id?: string;
  exchange?: string;
  currency: string;
  metadata?: any;
  last_price_update?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AssetCategory {
  id: string;
  name: string;
  code: string;
  asset_class: string;
  description?: string;
  is_system: boolean;
  metadata?: any;
}

export class PortfolioService {

  // Map portfolio asset categories to Chart of Accounts codes
  private getAccountCodeForAssetCategory(categoryCode: string): string {
    const categoryMapping: { [key: string]: string } = {
      'STOCKS': '1250',           // Investments - Securities
      'BONDS': '1250',            // Investments - Securities
      'FUNDS': '1250',            // Investments - Securities
      'CRYPTO': '1260',           // Cryptocurrency
      'CASH': '1001',             // Cash
      'REAL_ESTATE_RES': '1820',  // Real Estate Investments
      'REAL_ESTATE_COM': '1820',  // Real Estate Investments
      'VEHICLES': '1830',         // Vehicles
      'PRECIOUS_METALS': '1270',  // Precious Metals
      'ART_COLLECTIBLES': '1840', // Collectibles & Art
      'JEWELRY': '1840',          // Collectibles & Art
      'EQUIPMENT': '1500',        // Equipment
      'OTHER': '1900'             // Other Assets
    };

    return categoryMapping[categoryCode] || '1900'; // Default to Other Assets
  }
  
  // Portfolio CRUD operations
  async getPortfolios(companyId: string): Promise<{ success: boolean; portfolios?: Portfolio[]; error?: string }> {
    try {
      const portfolios = await knex('portfolios')
        .where('company_id', companyId)
        .orderBy('is_default', 'desc')
        .orderBy('name', 'asc');

      return { success: true, portfolios };
    } catch (error) {
      logger.error('Error fetching portfolios:', error);
      return { success: false, error: 'Failed to fetch portfolios' };
    }
  }

  async getPortfolio(portfolioId: string, companyId: string): Promise<{ success: boolean; portfolio?: Portfolio; error?: string }> {
    try {
      const portfolio = await knex('portfolios')
        .where({ id: portfolioId, company_id: companyId })
        .first();

      if (!portfolio) {
        return { success: false, error: 'Portfolio not found' };
      }

      return { success: true, portfolio };
    } catch (error) {
      logger.error('Error fetching portfolio:', error);
      return { success: false, error: 'Failed to fetch portfolio' };
    }
  }

  async createPortfolio(data: {
    company_id: string;
    name: string;
    description?: string;
    portfolio_type?: string;
    is_default?: boolean;
    settings?: any;
  }): Promise<{ success: boolean; portfolio?: Portfolio; error?: string }> {
    try {
      // If this is set as default, unset other defaults
      if (data.is_default) {
        await knex('portfolios')
          .where('company_id', data.company_id)
          .update({ is_default: false });
      }

      const [portfolio] = await knex('portfolios')
        .insert({
          company_id: data.company_id,
          name: data.name,
          description: data.description,
          portfolio_type: data.portfolio_type || 'personal',
          is_default: data.is_default || false,
          settings: data.settings
        })
        .returning('*');

      return { success: true, portfolio };
    } catch (error) {
      logger.error('Error creating portfolio:', error);
      return { success: false, error: 'Failed to create portfolio' };
    }
  }

  async updatePortfolio(portfolioId: string, companyId: string, data: Partial<Portfolio>): Promise<{ success: boolean; portfolio?: Portfolio; error?: string }> {
    try {
      // If this is set as default, unset other defaults
      if (data.is_default) {
        await knex('portfolios')
          .where('company_id', companyId)
          .whereNot('id', portfolioId)
          .update({ is_default: false });
      }

      const [portfolio] = await knex('portfolios')
        .where({ id: portfolioId, company_id: companyId })
        .update({
          ...data,
          updated_at: new Date()
        })
        .returning('*');

      if (!portfolio) {
        return { success: false, error: 'Portfolio not found' };
      }

      return { success: true, portfolio };
    } catch (error) {
      logger.error('Error updating portfolio:', error);
      return { success: false, error: 'Failed to update portfolio' };
    }
  }

  async deletePortfolio(portfolioId: string, companyId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const deletedRows = await knex('portfolios')
        .where({ id: portfolioId, company_id: companyId })
        .del();

      if (deletedRows === 0) {
        return { success: false, error: 'Portfolio not found' };
      }

      return { success: true };
    } catch (error) {
      logger.error('Error deleting portfolio:', error);
      return { success: false, error: 'Failed to delete portfolio' };
    }
  }

  // Asset CRUD operations
  async getPortfolioAssets(portfolioId: string, companyId: string): Promise<{ success: boolean; assets?: any[]; error?: string }> {
    try {
      const assets = await knex('portfolio_assets')
        .join('portfolios', 'portfolio_assets.portfolio_id', 'portfolios.id')
        .join('asset_categories', 'portfolio_assets.category_id', 'asset_categories.id')
        .where('portfolios.company_id', companyId)
        .where('portfolio_assets.portfolio_id', portfolioId)
        .where('portfolio_assets.is_active', true)
        .select(
          'portfolio_assets.*',
          'asset_categories.name as category_name',
          'asset_categories.code as category_code',
          'asset_categories.asset_class'
        )
        .orderBy('portfolio_assets.name');

      return { success: true, assets };
    } catch (error) {
      logger.error('Error fetching portfolio assets:', error);
      return { success: false, error: 'Failed to fetch portfolio assets' };
    }
  }

  async createAsset(data: {
    portfolio_id: string;
    category_id: string;
    name: string;
    symbol?: string;
    description?: string;
    quantity: number;
    current_price: number;
    cost_basis?: number;
    asset_type: string;
    purchase_date?: string;
    purchase_price?: number;
    location?: string;
    condition?: string;
    notes?: string;
    external_id?: string;
    exchange?: string;
    currency?: string;
    metadata?: any;
  }, userId?: string): Promise<{ success: boolean; asset?: PortfolioAsset; transaction?: any; error?: string }> {
    try {
      const current_value = data.quantity * data.current_price;
      const unrealized_gain_loss = current_value - (data.cost_basis || current_value);

      return await knex.transaction(async (trx) => {
        // Create the portfolio asset
        const [asset] = await trx('portfolio_assets')
          .insert({
            ...data,
            current_value,
            unrealized_gain_loss,
            currency: data.currency || 'USD',
            last_price_update: new Date()
          })
          .returning('*');

        // Get portfolio and company info for accounting transaction
        const portfolio = await trx('portfolios')
          .where('id', data.portfolio_id)
          .first();

        if (!portfolio) {
          throw new Error('Portfolio not found');
        }

        // Get asset category to determine Chart of Accounts mapping
        const category = await trx('asset_categories')
          .where('id', data.category_id)
          .first();

        if (!category) {
          throw new Error('Asset category not found');
        }

        // Create accounting transaction
        let transaction = null;
        if (current_value > 0) {
          // Get the appropriate asset account
          const accountCode = this.getAccountCodeForAssetCategory(category.code);
          const assetAccount = await trx('accounts')
            .where({ company_id: portfolio.company_id, code: accountCode })
            .first();

          // Get Owner's Equity account for the balancing entry
          const equityAccount = await trx('accounts')
            .where({ company_id: portfolio.company_id, code: '3000' })
            .first();

          if (assetAccount && equityAccount) {
            // Generate transaction number
            const lastTransaction = await trx('transactions')
              .where('company_id', portfolio.company_id)
              .orderBy('transaction_number', 'desc')
              .first();

            let nextTransactionNumber = 1;
            if (lastTransaction && lastTransaction.transaction_number) {
              const matches = lastTransaction.transaction_number.match(/(\d+)$/);
              if (matches) {
                nextTransactionNumber = parseInt(matches[1]) + 1;
              }
            }

            const transactionNumber = `TXN-${String(nextTransactionNumber).padStart(6, '0')}`;

            // Create transaction
            const [createdTransaction] = await trx('transactions').insert({
              company_id: portfolio.company_id,
              transaction_number: transactionNumber,
              reference: `ASSET-${asset.id.substring(0, 8)}`,
              transaction_date: new Date(data.purchase_date || new Date()),
              description: `Portfolio Asset: ${data.name}`,
              total_amount: current_value,
              type: 'journal_entry',
              status: 'posted',
              created_by: userId
            }).returning('*');

            // Create journal entries
            await trx('transaction_entries').insert([
              {
                transaction_id: createdTransaction.id,
                account_id: assetAccount.id,
                debit_amount: current_value,
                credit_amount: 0,
                description: `Asset recorded: ${data.name}`,
                line_number: 1
              },
              {
                transaction_id: createdTransaction.id,
                account_id: equityAccount.id,
                debit_amount: 0,
                credit_amount: current_value,
                description: `Owner equity for asset: ${data.name}`,
                line_number: 2
              }
            ]);

            transaction = createdTransaction;
          }
        }

        // Update portfolio totals
        await this.updatePortfolioTotals(data.portfolio_id);

        return { success: true, asset, transaction };
      });
    } catch (error) {
      logger.error('Error creating asset:', error);
      return { success: false, error: 'Failed to create asset' };
    }
  }

  async updateAsset(assetId: string, portfolioId: string, data: Partial<PortfolioAsset>): Promise<{ success: boolean; asset?: PortfolioAsset; error?: string }> {
    try {
      // Recalculate derived values
      const updates: any = { ...data };
      if (data.quantity !== undefined || data.current_price !== undefined) {
        const asset = await knex('portfolio_assets').where('id', assetId).first();
        const quantity = data.quantity !== undefined ? data.quantity : asset.quantity;
        const price = data.current_price !== undefined ? data.current_price : asset.current_price;
        updates.current_value = quantity * price;
        updates.unrealized_gain_loss = updates.current_value - (data.cost_basis || asset.cost_basis);
        updates.last_price_update = new Date();
      }

      const [asset] = await knex('portfolio_assets')
        .where({ id: assetId, portfolio_id: portfolioId })
        .update({
          ...updates,
          updated_at: new Date()
        })
        .returning('*');

      if (!asset) {
        return { success: false, error: 'Asset not found' };
      }

      // Update portfolio totals
      await this.updatePortfolioTotals(portfolioId);

      return { success: true, asset };
    } catch (error) {
      logger.error('Error updating asset:', error);
      return { success: false, error: 'Failed to update asset' };
    }
  }

  async deleteAsset(assetId: string, portfolioId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const deletedRows = await knex('portfolio_assets')
        .where({ id: assetId, portfolio_id: portfolioId })
        .update({ is_active: false }); // Soft delete

      if (deletedRows === 0) {
        return { success: false, error: 'Asset not found' };
      }

      // Update portfolio totals
      await this.updatePortfolioTotals(portfolioId);

      return { success: true };
    } catch (error) {
      logger.error('Error deleting asset:', error);
      return { success: false, error: 'Failed to delete asset' };
    }
  }

  // Utility methods
  async getAssetCategories(): Promise<{ success: boolean; categories?: AssetCategory[]; error?: string }> {
    try {
      const categories = await knex('asset_categories')
        .orderBy('asset_class')
        .orderBy('name');

      return { success: true, categories };
    } catch (error) {
      logger.error('Error fetching asset categories:', error);
      return { success: false, error: 'Failed to fetch asset categories' };
    }
  }

  async updatePortfolioTotals(portfolioId: string): Promise<void> {
    try {
      const totals = await knex('portfolio_assets')
        .where('portfolio_id', portfolioId)
        .where('is_active', true)
        .select(
          knex.raw('COALESCE(SUM(current_value), 0) as total_value'),
          knex.raw('COALESCE(SUM(cost_basis), 0) as total_cost_basis')
        )
        .first();

      await knex('portfolios')
        .where('id', portfolioId)
        .update({
          total_value: totals.total_value,
          total_cost_basis: totals.total_cost_basis,
          updated_at: new Date()
        });
    } catch (error) {
      logger.error('Error updating portfolio totals:', error);
    }
  }

  async getPortfolioPerformance(portfolioId: string, companyId: string): Promise<{ success: boolean; performance?: any; error?: string }> {
    try {
      const portfolio = await knex('portfolios')
        .where({ id: portfolioId, company_id: companyId })
        .first();

      if (!portfolio) {
        return { success: false, error: 'Portfolio not found' };
      }

      const assets = await knex('portfolio_assets')
        .where('portfolio_id', portfolioId)
        .where('is_active', true);

      const assetAllocation = await knex('portfolio_assets')
        .join('asset_categories', 'portfolio_assets.category_id', 'asset_categories.id')
        .where('portfolio_assets.portfolio_id', portfolioId)
        .where('portfolio_assets.is_active', true)
        .groupBy('asset_categories.asset_class', 'asset_categories.name')
        .select(
          'asset_categories.asset_class',
          'asset_categories.name',
          knex.raw('COALESCE(SUM(portfolio_assets.current_value), 0) as total_value'),
          knex.raw('COUNT(*) as asset_count')
        );

      const totalValue = portfolio.total_value || 0;
      const totalCostBasis = portfolio.total_cost_basis || 0;
      const totalGainLoss = totalValue - totalCostBasis;
      const totalGainLossPercent = totalCostBasis > 0 ? (totalGainLoss / totalCostBasis) * 100 : 0;

      const performance = {
        portfolio,
        totalValue,
        totalCostBasis,
        totalGainLoss,
        totalGainLossPercent,
        assetCount: assets.length,
        assetAllocation: assetAllocation.map(allocation => ({
          ...allocation,
          percentage: totalValue > 0 ? (parseFloat(allocation.total_value) / totalValue) * 100 : 0
        }))
      };

      return { success: true, performance };
    } catch (error) {
      logger.error('Error fetching portfolio performance:', error);
      return { success: false, error: 'Failed to fetch portfolio performance' };
    }
  }

  // Document management methods
  async getAssetDocuments(assetId: string): Promise<{ success: boolean; documents?: any[]; error?: string }> {
    try {
      const documents = await knex('asset_documents')
        .where('asset_id', assetId)
        .orderBy('created_at', 'desc');

      return { success: true, documents };
    } catch (error) {
      logger.error('Error fetching asset documents:', error);
      return { success: false, error: 'Failed to fetch asset documents' };
    }
  }

  async createDocument(data: {
    asset_id: string;
    document_type: string;
    title: string;
    description?: string;
    file_name: string;
    file_path: string;
    mime_type: string;
    file_size: number;
    uploaded_by?: string;
  }): Promise<{ success: boolean; document?: any; error?: string }> {
    try {
      const [document] = await knex('asset_documents')
        .insert(data)
        .returning('*');

      return { success: true, document };
    } catch (error) {
      logger.error('Error creating asset document:', error);
      return { success: false, error: 'Failed to create asset document' };
    }
  }

  async updateDocument(documentId: string, data: any): Promise<{ success: boolean; document?: any; error?: string }> {
    try {
      const [document] = await knex('asset_documents')
        .where('id', documentId)
        .update({
          ...data,
          updated_at: new Date()
        })
        .returning('*');

      if (!document) {
        return { success: false, error: 'Document not found' };
      }

      return { success: true, document };
    } catch (error) {
      logger.error('Error updating asset document:', error);
      return { success: false, error: 'Failed to update asset document' };
    }
  }

  async deleteDocument(documentId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const deletedRows = await knex('asset_documents')
        .where('id', documentId)
        .del();

      if (deletedRows === 0) {
        return { success: false, error: 'Document not found' };
      }

      return { success: true };
    } catch (error) {
      logger.error('Error deleting asset document:', error);
      return { success: false, error: 'Failed to delete asset document' };
    }
  }

  async processDocumentOCR(documentId: string, ocrResults: {
    raw_text: string;
    extracted_data: any;
    metadata: any;
  }): Promise<{ success: boolean; document?: any; error?: string }> {
    try {
      const [document] = await knex('asset_documents')
        .where('id', documentId)
        .update({
          processing_status: 'completed',
          ocr_raw_text: ocrResults.raw_text,
          extracted_data: ocrResults.extracted_data,
          ocr_metadata: ocrResults.metadata,
          updated_at: new Date()
        })
        .returning('*');

      if (!document) {
        return { success: false, error: 'Document not found' };
      }

      return { success: true, document };
    } catch (error) {
      logger.error('Error processing document OCR:', error);
      return { success: false, error: 'Failed to process document OCR' };
    }
  }
}

export default new PortfolioService();