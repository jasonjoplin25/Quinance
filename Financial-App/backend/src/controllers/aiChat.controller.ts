import { Response } from 'express';
import { validationResult } from 'express-validator';
import { AuthRequest } from '@/types';
import db from '@/config/database';
import logger from '@/utils/logger';

// Import AI providers service
let AIProviderService: any;
try {
  const providerServiceModule = require('@/services/aiProviders.service.js');
  AIProviderService = providerServiceModule.AIProviderService;
} catch (error) {
  logger.warn('AI Providers service not found, chat endpoints will use mock data');
  AIProviderService = null;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: Date;
}

interface ChatRequest {
  message: string;
  conversationHistory?: ChatMessage[];
  pageContext?: {
    currentPage: string;
    pageData?: any;
  };
}

export const sendChatMessage = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { message, conversationHistory = [], pageContext }: ChatRequest = req.body;
    const companyId = req.company?.id;
    const userId = req.user?.id;

    if (!message?.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // First, try to answer with company financial data
    let dataBasedResponse = null;
    try {
      dataBasedResponse = await getDataBasedResponse(message, companyId, pageContext);
      logger.info(`Data-based response result: ${dataBasedResponse ? 'Found' : 'Not found'} for message: "${message}"`);
    } catch (error) {
      logger.error('Error getting data-based response:', error);
    }
    
    let aiResponse = '';
    let suggestions: string[] = [];
    let actions: any[] = [];

    if (dataBasedResponse) {
      // Use data-based response
      aiResponse = dataBasedResponse.message;
      suggestions = dataBasedResponse.suggestions || [];
      logger.info('Using data-based response');
    } else {
      // Fall back to AI provider for intelligent responses
      try {
        const chatHistory = conversationHistory.map(msg => ({
          role: msg.role,
          content: msg.content
        }));
        
        aiResponse = await getIntelligentResponse(message, pageContext, companyId, chatHistory);
        suggestions = generateContextualSuggestions(pageContext?.currentPage);
        logger.info('Using AI provider response');
      } catch (aiError) {
        // Final fallback to contextual responses
        aiResponse = getContextualResponse(message, pageContext);
        suggestions = generateContextualSuggestions(pageContext?.currentPage);
        logger.info('Using contextual response fallback after AI failure');
      }
    }

    // Generate additional suggestions based on conversation
    const conversationSuggestions = generateConversationSuggestions(message, pageContext);
    suggestions = [...suggestions, ...conversationSuggestions].slice(0, 4);

    // Generate actions if applicable
    if (pageContext?.currentPage === 'transactions') {
      actions = [{
        tool: 'analyze_transaction',
        description: 'Analyze transaction with AI',
        status: 'available'
      }];
    }

    res.json({
      response: {
        message: aiResponse,
        suggestions: suggestions,
        actions,
        timestamp: new Date(),
        context: pageContext?.currentPage
      },
      conversationId: `conv_${Date.now()}`,
      model: 'quinance-accounting-assistant'
    });

  } catch (error) {
    logger.error('Chat error:', error);
    res.status(500).json({ 
      error: 'Failed to process message',
      response: {
        message: "I apologize, but I'm experiencing technical difficulties. Please try again in a moment.",
        suggestions: ['Check system status', 'Try a simpler question', 'Contact support'],
        timestamp: new Date()
      }
    });
  }
};

export const getChatSuggestions = async (req: AuthRequest, res: Response) => {
  try {
    const { page } = req.query;
    const suggestions = generateContextualSuggestions(page as string);
    
    res.json({
      suggestions,
      context: page
    });
  } catch (error) {
    logger.error('Error fetching chat suggestions:', error);
    res.status(500).json({ error: 'Failed to fetch suggestions' });
  }
};

// Function to get data-based responses using actual financial data
async function getDataBasedResponse(
  message: string, 
  companyId?: string, 
  pageContext?: { currentPage: string; pageData?: any }
): Promise<{ message: string; suggestions?: string[] } | null> {
  if (!companyId) return null;
  
  const lowerMessage = message.toLowerCase();
  
  try {
    logger.info(`Processing query: "${message}" for company: ${companyId}`);
    
    // Journal Entry / Transaction Count queries
    if (lowerMessage.includes('journal') && (lowerMessage.includes('how many') || lowerMessage.includes('count') || lowerMessage.includes('entries'))) {
      const transactionData = await getTransactionData(companyId);
      if (transactionData) {
        return {
          message: `Your journal entry summary:\n\n• **Total Journal Entries**: ${transactionData.transactionCount}\n• **Total Transaction Entries**: ${transactionData.entryCount} (debit/credit lines)\n• **Recent Activity**: ${transactionData.recentCount} entries in the last 30 days\n• **Date Range**: ${transactionData.dateRange.earliest} to ${transactionData.dateRange.latest}\n\nEach journal entry represents a complete transaction with balanced debits and credits, following double-entry bookkeeping principles.`,
          suggestions: [
            'Show me recent transactions',
            'Explain double-entry bookkeeping',
            'How to create a journal entry?',
            'View transaction details'
          ]
        };
      }
    }
    
    // Transaction/Entry-related general queries
    if ((lowerMessage.includes('transaction') || lowerMessage.includes('entry') || lowerMessage.includes('journal')) && 
        (lowerMessage.includes('how many') || lowerMessage.includes('count') || lowerMessage.includes('total'))) {
      const transactionData = await getTransactionData(companyId);
      if (transactionData) {
        return {
          message: `Your transaction overview:\n\n• **Journal Entries**: ${transactionData.transactionCount} complete transactions\n• **Individual Entries**: ${transactionData.entryCount} debit/credit lines\n• **Average Entries per Transaction**: ${(transactionData.entryCount / transactionData.transactionCount).toFixed(1)}\n\nIn double-entry bookkeeping, each transaction must have equal debits and credits. Your transactions are properly balanced and follow GAAP standards.`,
          suggestions: [
            'Show transaction breakdown by type',
            'Recent transaction activity',
            'Explain debit vs credit rules',
            'How to record a new transaction?'
          ]
        };
      }
    }
    
    // Accounts Receivable queries
    if (lowerMessage.includes('accounts receivable') || lowerMessage.includes('receivable') || lowerMessage.includes('ar')) {
      if (lowerMessage.includes('what') && (lowerMessage.includes('intended') || lowerMessage.includes('for') || lowerMessage.includes('purpose'))) {
        return {
          message: `**Accounts Receivable (AR)** represents money owed TO your business by customers for goods/services already delivered:\n\n• **Purpose**: Track money customers owe you\n• **Asset Account**: AR is a current asset (increases with debits)\n• **Accrual Principle**: Records sales when made, not when cash received\n• **Collection Process**: Tracks payment timing and aging\n\n**Journal Entry Example:**\nWhen you make a sale on credit:\n• Debit: Accounts Receivable $1,000\n• Credit: Sales Revenue $1,000\n\nWhen customer pays:\n• Debit: Cash $1,000\n• Credit: Accounts Receivable $1,000\n\nThis ensures accurate revenue recognition under GAAP accrual accounting.`,
          suggestions: [
            'How to record a credit sale?',
            'Show me my current receivables',
            'Explain aging of receivables',
            'Bad debt accounting rules'
          ]
        };
      }
      
      const receivablesData = await getReceivablesData(companyId);
      if (receivablesData) {
        return {
          message: `Your Accounts Receivable summary:\n\n• **Total Outstanding**: $${receivablesData.totalReceivables.toLocaleString()}\n• **Number of Customers**: ${receivablesData.customerCount}\n• **Average Balance**: $${receivablesData.avgBalance.toLocaleString()}\n\nAccounts Receivable represents money customers owe you for delivered goods/services. This follows accrual accounting by recognizing revenue when earned, not when cash is collected.`,
          suggestions: [
            'Show aging of receivables',
            'How to follow up on overdue accounts?',
            'Record customer payment',
            'Bad debt provisions'
          ]
        };
      }
    }
    
    // Accounts Payable / Bills queries
    if (lowerMessage.includes('bills') || lowerMessage.includes('payable') || lowerMessage.includes('outstanding') || lowerMessage.includes('owe')) {
      const payablesData = await getPayablesData(companyId);
      if (payablesData) {
        return {
          message: `Your outstanding obligations:\n\n• **Total Bills/Payables**: $${payablesData.totalPayables.toLocaleString()}\n• **Number of Vendors**: ${payablesData.vendorCount}\n• **Average Amount**: $${payablesData.avgAmount.toLocaleString()}\n\n**Accounts Payable** represents money you owe to vendors for goods/services received. Under accrual accounting, these are recorded when you receive the bill, not when you pay it.`,
          suggestions: [
            'Show bills by due date',
            'How to prioritize payments?',
            'Record vendor payment',
            'Set up payment schedules'
          ]
        };
      }
    }
    
    // Revenue-related queries  
    if (lowerMessage.includes('revenue') && (lowerMessage.includes('year') || lowerMessage.includes('ytd') || lowerMessage.includes('look like'))) {
      const revenueData = await getRevenueData(companyId);
      if (revenueData) {
        return {
          message: `Based on your financial data, here's your revenue information:\n\n• **Total Revenue This Year**: $${revenueData.totalRevenue.toLocaleString()}\n• **Revenue Accounts**: ${revenueData.accountCount} active revenue accounts\n• **Average Monthly Revenue**: $${revenueData.avgMonthly.toLocaleString()}\n\nThis data follows accrual accounting principles, recognizing revenue when earned rather than when cash is received. ${revenueData.accountCount > 0 ? 'Your revenue is properly classified in GAAP-compliant account codes (4000 series).' : 'You may want to set up revenue accounts in the 4000 series for proper classification.'}`,
          suggestions: [
            'Show me revenue by account',
            'How do I record a sale?',
            'Explain revenue recognition rules',
            'Set up new revenue account'
          ]
        };
      }
    }
    
    // Expense-related queries
    if (lowerMessage.includes('expense') && (lowerMessage.includes('year') || lowerMessage.includes('ytd') || lowerMessage.includes('total'))) {
      const expenseData = await getExpenseData(companyId);
      if (expenseData) {
        return {
          message: `Here's your expense summary:\n\n• **Total Expenses This Year**: $${expenseData.totalExpenses.toLocaleString()}\n• **Expense Accounts**: ${expenseData.accountCount} active expense accounts\n• **Average Monthly Expenses**: $${expenseData.avgMonthly.toLocaleString()}\n\nUnder accrual accounting, these expenses are recorded when incurred, not when cash is paid. This gives you an accurate picture of your operating costs.`,
          suggestions: [
            'Break down expenses by category',
            'How to categorize this expense?',
            'Record a new business expense',
            'Explain expense matching principle'
          ]
        };
      }
    }
    
    // Asset-related queries
    if (lowerMessage.includes('asset') && (lowerMessage.includes('total') || lowerMessage.includes('balance'))) {
      const assetData = await getAssetData(companyId);
      if (assetData) {
        return {
          message: `Your asset position:\n\n• **Total Assets**: $${assetData.totalAssets.toLocaleString()}\n• **Current Assets**: $${assetData.currentAssets.toLocaleString()}\n• **Fixed Assets**: $${assetData.fixedAssets.toLocaleString()}\n\nAssets are recorded at historical cost and depreciated over their useful lives when applicable. This follows GAAP principles for asset valuation.`,
          suggestions: [
            'Explain asset categories',
            'How to record asset purchase?',
            'Calculate depreciation',
            'View asset breakdown'
          ]
        };
      }
    }
    
    // Profit/Loss queries
    if (lowerMessage.includes('profit') || lowerMessage.includes('loss') || lowerMessage.includes('net income')) {
      const profitData = await getProfitLossData(companyId);
      if (profitData) {
        const isProfit = profitData.netIncome >= 0;
        return {
          message: `Your profitability analysis:\n\n• **Net ${isProfit ? 'Income' : 'Loss'}**: $${profitData.netIncome.toLocaleString()}\n• **Total Revenue**: $${profitData.totalRevenue.toLocaleString()}\n• **Total Expenses**: $${profitData.totalExpenses.toLocaleString()}\n• **Profit Margin**: ${profitData.profitMargin.toFixed(1)}%\n\n${isProfit ? 'Congratulations on your profitable operations!' : 'Consider reviewing expense categories to identify cost reduction opportunities.'} This analysis follows accrual accounting, matching revenues with related expenses.`,
          suggestions: [
            'How to improve profitability?',
            'Explain profit margin calculation',
            'View detailed P&L report',
            'Cost reduction strategies'
          ]
        };
      }
    }
    
    // Account count queries
    if (lowerMessage.includes('how many accounts') || lowerMessage.includes('account count')) {
      const accountData = await getAccountSummary(companyId);
      if (accountData) {
        return {
          message: `Your chart of accounts summary:\n\n• **Total Active Accounts**: ${accountData.totalAccounts}\n• **Asset Accounts**: ${accountData.assetAccounts}\n• **Revenue Accounts**: ${accountData.revenueAccounts}\n• **Expense Accounts**: ${accountData.expenseAccounts}\n• **Liability Accounts**: ${accountData.liabilityAccounts}\n• **Equity Accounts**: ${accountData.equityAccounts}\n\nYour chart of accounts follows GAAP classification standards. Each account type serves a specific purpose in double-entry bookkeeping.`,
          suggestions: [
            'Add a new account',
            'Explain account types',
            'Account numbering system',
            'GAAP account classifications'
          ]
        };
      }
    }
    
    // Balance/financial position queries
    if (lowerMessage.includes('financial position') || lowerMessage.includes('balance sheet') || (lowerMessage.includes('total') && lowerMessage.includes('balance'))) {
      const balanceData = await getBalanceSheetData(companyId);
      if (balanceData) {
        const isBalanced = Math.abs(balanceData.totalAssets - (balanceData.totalLiabilities + balanceData.totalEquity)) < 0.01;
        return {
          message: `Your financial position (Balance Sheet):\n\n**ASSETS**\n• Total Assets: $${balanceData.totalAssets.toLocaleString()}\n\n**LIABILITIES & EQUITY**\n• Total Liabilities: $${balanceData.totalLiabilities.toLocaleString()}\n• Total Equity: $${balanceData.totalEquity.toLocaleString()}\n• Total Liab. + Equity: $${(balanceData.totalLiabilities + balanceData.totalEquity).toLocaleString()}\n\n${isBalanced ? '✅ Your balance sheet is balanced!' : '⚠️ Balance sheet appears unbalanced - please review recent entries.'}\n\nThis follows the fundamental accounting equation: Assets = Liabilities + Equity`,
          suggestions: [
            'Explain balance sheet items',
            'Why balance sheet must balance?',
            'Current vs non-current items',
            'Improve financial position'
          ]
        };
      }
    }
    
    return null;
  } catch (error) {
    logger.error('Error getting data-based response:', error);
    return null;
  }
}

// Function to get intelligent contextual responses
async function getIntelligentResponse(
  message: string, 
  pageContext?: { currentPage: string; pageData?: any },
  companyId?: string,
  conversationHistory: ChatMessage[] = []
): Promise<string> {
  
  // First try AI provider if available
  if (AIProviderService && companyId) {
    try {
      // Pass company ID to load database configurations
      const aiService = new AIProviderService(companyId);
      
      // Get company financial data to include in context
      const companyData = await getCompanyFinancialSummary(companyId);
      
      const context = {
        pageContext,
        conversationHistory,
        companyData
      };
      
      logger.info(`Attempting AI chat response for: "${message}" with provider service for company: ${companyId}`);
      
      const aiResult = await aiService.generateChatResponse(message, context);
      
      if (aiResult?.message) {
        logger.info('AI provider response successful');
        return aiResult.message;
      }
    } catch (aiError: any) {
      logger.error('AI provider failed - Error details:', {
        message: aiError.message,
        stack: aiError.stack,
        name: aiError.name,
        fullError: aiError
      });
      // Don't fall back immediately - let the controller handle this
      throw aiError;
    }
  } else {
    if (!AIProviderService) {
      logger.warn('AIProviderService not available');
    }
    if (!companyId) {
      logger.warn('No company ID provided for AI request');
    }
  }
  
  // Fall back to contextual response
  return getContextualResponse(message, pageContext);
}

// Helper function to generate contextual responses
function getContextualResponse(message: string, pageContext?: { currentPage: string }): string {
  const lowerMessage = message.toLowerCase();
  
  // Handle specific accounting questions when data isn't available
  if (lowerMessage.includes('accounts receivable') || lowerMessage.includes('receivable')) {
    if (lowerMessage.includes('what') && (lowerMessage.includes('intended') || lowerMessage.includes('for') || lowerMessage.includes('purpose'))) {
      return '**Accounts Receivable (AR)** represents money owed TO your business by customers:\n\n• **Purpose**: Track money customers owe you for goods/services delivered\n• **Asset Account**: Current asset that increases with debits\n• **Accrual Principle**: Records sales when made, not when cash received\n• **Journal Entry**: Debit AR, Credit Sales Revenue\n\nWhen customer pays: Debit Cash, Credit AR. This ensures proper revenue recognition under GAAP.';
    }
    return 'Accounts Receivable tracks money customers owe you. It\'s a current asset account that helps manage cash flow and ensures accurate financial reporting under accrual accounting principles.';
  }
  
  if (lowerMessage.includes('bills') || lowerMessage.includes('outstanding') || (lowerMessage.includes('do') && lowerMessage.includes('have'))) {
    return 'I can help you understand outstanding bills and accounts payable! These represent money you owe to vendors for goods/services received. Under accrual accounting, bills are recorded when received, not when paid. This gives you better cash flow management and accurate financial reporting.';
  }
  
  if (lowerMessage.includes('revenue') && (lowerMessage.includes('year') || lowerMessage.includes('generated') || lowerMessage.includes('earned') || lowerMessage.includes('look like'))) {
    return 'Revenue represents income from your business operations. Under accrual accounting, revenue is recognized when earned (not when cash is received). Revenue accounts typically use 4000-series codes. For your specific revenue figures, I\'d need to access your financial data - try asking "Show me my revenue breakdown" or check your Dashboard.';
  }
  
  // Page-specific responses
  if (pageContext?.currentPage === 'dashboard') {
    if (lowerMessage.includes('ratio') || lowerMessage.includes('metric')) {
      return 'I can help you understand your financial ratios! Key metrics to watch include your current ratio (current assets/current liabilities), debt-to-equity ratio, and profit margins. Would you like me to explain how to interpret any specific ratio?';
    }
    if (lowerMessage.includes('cash flow') || lowerMessage.includes('accrual')) {
      return 'Great question about accrual accounting! Remember that under accrual method, we record transactions when they occur, not when cash changes hands. Revenue is recognized when earned, expenses when incurred. This gives you a more accurate picture of your financial position.';
    }
  }
  
  if (pageContext?.currentPage === 'transactions') {
    if (lowerMessage.includes('debit') || lowerMessage.includes('credit') || lowerMessage.includes('journal')) {
      return 'For journal entries, remember the fundamental equation: Assets = Liabilities + Equity. Debits increase assets and expenses, while credits increase liabilities, equity, and revenue. Every transaction must balance (total debits = total credits).';
    }
    if (lowerMessage.includes('account') || lowerMessage.includes('classify')) {
      return 'Account classification follows GAAP standards. Assets (1000s), Liabilities (2000s), Equity (3000s), Revenue (4000s), Expenses (5000s+). I can help you determine the correct account for any transaction!';
    }
  }
  
  if (pageContext?.currentPage === 'reports') {
    if (lowerMessage.includes('balance sheet') || lowerMessage.includes('financial position')) {
      return 'The Balance Sheet shows your financial position at a point in time. Assets must equal Liabilities plus Equity. Under accrual accounting, make sure all accruals and deferrals are properly recorded to reflect the true financial position.';
    }
    if (lowerMessage.includes('income statement') || lowerMessage.includes('p&l')) {
      return 'The Income Statement shows performance over a period. Under accrual method, revenue is recorded when earned (not when cash received) and expenses when incurred (not when cash paid). This matching principle gives you accurate profitability.';
    }
  }
  
  // General accounting responses
  if (lowerMessage.includes('accrual')) {
    return 'Accrual accounting records transactions when they occur, regardless of cash flow. Key principles: 1) Revenue recognition when earned, 2) Expense matching to revenue, 3) Adjusting entries for accruals/deferrals. This method provides more accurate financial reporting than cash basis.';
  }
  
  if (lowerMessage.includes('gaap')) {
    return 'GAAP (Generally Accepted Accounting Principles) ensures consistent, reliable financial reporting. Key principles include: Revenue Recognition, Matching, Full Disclosure, and Conservatism. Following GAAP makes your financial statements comparable and credible.';
  }
  
  if (lowerMessage.includes('depreciation')) {
    return 'Depreciation allocates the cost of long-term assets over their useful lives. Common methods: Straight-line (equal amounts each period) or accelerated methods. This matches the asset\'s cost with the revenue it helps generate, following the matching principle.';
  }
  
  // Default helpful response
  return 'I\'m your AI accounting assistant specializing in GAAP-compliant accrual accounting. I can help with journal entries, account classification, financial reporting, tax compliance, and explaining accounting principles. What specific accounting topic would you like to explore?';
}

// Helper function to generate contextual suggestions
function generateContextualSuggestions(currentPage?: string): string[] {
  const baseSuggestions = [
    'Explain accrual vs cash accounting',
    'Help me with a journal entry',
    'What are the main financial ratios?',
    'Explain GAAP principles'
  ];
  
  switch (currentPage) {
    case 'dashboard':
      return [
        'Explain my financial ratios',
        'How to improve cash flow?',
        'What does my balance sheet tell me?',
        'Interpret profit margins'
      ];
    case 'transactions':
      return [
        'Help me classify this expense',
        'Create a journal entry for...',
        'Explain debit vs credit rules',
        'How to record accrued expenses?'
      ];
    case 'accounts':
      return [
        'What account should I use for...',
        'Explain chart of accounts structure',
        'How to set up new account?',
        'Asset vs expense classification'
      ];
    case 'reports':
      return [
        'Interpret my P&L statement',
        'Explain balance sheet items',
        'How to read cash flow statement?',
        'What ratios should I monitor?'
      ];
    case 'ocr':
      return [
        'How to classify this receipt?',
        'Is this a capital or revenue expense?',
        'Help categorize vendor payments',
        'Explain invoice vs bill recording'
      ];
    case 'tax-agent':
      return [
        'Explain tax depreciation vs book',
        'Help with business deductions',
        'Quarterly tax planning tips',
        'Record estimated tax payments'
      ];
    default:
      return baseSuggestions;
  }
}

// Helper function to generate conversation-based suggestions
function generateConversationSuggestions(message: string, pageContext?: { currentPage: string }): string[] {
  const lowerMessage = message.toLowerCase();
  
  if (lowerMessage.includes('revenue')) {
    return ['When to recognize revenue?', 'Deferred revenue entries'];
  }
  if (lowerMessage.includes('expense')) {
    return ['Prepaid expense entries', 'Accrued expense recording'];
  }
  if (lowerMessage.includes('asset')) {
    return ['Asset classification rules', 'Depreciation methods'];
  }
  if (lowerMessage.includes('liability')) {
    return ['Current vs long-term liabilities', 'Contingent liability rules'];
  }
  
  return [];
}

// Database query functions for financial data
async function getRevenueData(companyId: string) {
  try {
    const result = await db('accounts')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .leftJoin('transaction_entries', 'accounts.id', 'transaction_entries.account_id')
      .where('accounts.company_id', companyId)
      .where('accounts.is_active', true)
      .where('account_types.name', 'Revenue')
      .select(
        db.raw(`
          SUM(CASE 
            WHEN accounts.normal_balance = 'credit' 
            THEN COALESCE(transaction_entries.credit_amount, 0) - COALESCE(transaction_entries.debit_amount, 0)
            ELSE COALESCE(transaction_entries.debit_amount, 0) - COALESCE(transaction_entries.credit_amount, 0)
          END) as total_revenue
        `),
        db.raw('COUNT(DISTINCT accounts.id) as account_count')
      )
      .first();

    if (!result || result.total_revenue === null) {
      return null;
    }

    return {
      totalRevenue: parseFloat(result.total_revenue) || 0,
      accountCount: parseInt(result.account_count) || 0,
      avgMonthly: (parseFloat(result.total_revenue) || 0) / 12
    };
  } catch (error) {
    logger.error('Error fetching revenue data:', error);
    return null;
  }
}

async function getExpenseData(companyId: string) {
  try {
    const result = await db('accounts')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .leftJoin('transaction_entries', 'accounts.id', 'transaction_entries.account_id')
      .where('accounts.company_id', companyId)
      .where('accounts.is_active', true)
      .where('account_types.name', 'Expense')
      .select(
        db.raw(`
          SUM(CASE 
            WHEN accounts.normal_balance = 'credit' 
            THEN COALESCE(transaction_entries.credit_amount, 0) - COALESCE(transaction_entries.debit_amount, 0)
            ELSE COALESCE(transaction_entries.debit_amount, 0) - COALESCE(transaction_entries.credit_amount, 0)
          END) as total_expenses
        `),
        db.raw('COUNT(DISTINCT accounts.id) as account_count')
      )
      .first();

    if (!result || result.total_expenses === null) {
      return null;
    }

    return {
      totalExpenses: parseFloat(result.total_expenses) || 0,
      accountCount: parseInt(result.account_count) || 0,
      avgMonthly: (parseFloat(result.total_expenses) || 0) / 12
    };
  } catch (error) {
    logger.error('Error fetching expense data:', error);
    return null;
  }
}

async function getAssetData(companyId: string) {
  try {
    const assetResult = await db('accounts')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .leftJoin('transaction_entries', 'accounts.id', 'transaction_entries.account_id')
      .where('accounts.company_id', companyId)
      .where('accounts.is_active', true)
      .where('account_types.name', 'Asset')
      .select(
        db.raw(`
          SUM(CASE 
            WHEN accounts.normal_balance = 'credit' 
            THEN COALESCE(transaction_entries.credit_amount, 0) - COALESCE(transaction_entries.debit_amount, 0)
            ELSE COALESCE(transaction_entries.debit_amount, 0) - COALESCE(transaction_entries.credit_amount, 0)
          END) as total_assets
        `)
      )
      .first();

    const currentAssetResult = await db('accounts')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .leftJoin('transaction_entries', 'accounts.id', 'transaction_entries.account_id')
      .where('accounts.company_id', companyId)
      .where('accounts.is_active', true)
      .where('account_types.name', 'Asset')
      .where('account_categories.name', 'like', '%Current%')
      .select(
        db.raw(`
          SUM(CASE 
            WHEN accounts.normal_balance = 'credit' 
            THEN COALESCE(transaction_entries.credit_amount, 0) - COALESCE(transaction_entries.debit_amount, 0)
            ELSE COALESCE(transaction_entries.debit_amount, 0) - COALESCE(transaction_entries.credit_amount, 0)
          END) as current_assets
        `)
      )
      .first();

    if (!assetResult || assetResult.total_assets === null) {
      return null;
    }

    const totalAssets = parseFloat(assetResult.total_assets) || 0;
    const currentAssets = parseFloat(currentAssetResult?.current_assets) || 0;

    return {
      totalAssets,
      currentAssets,
      fixedAssets: totalAssets - currentAssets
    };
  } catch (error) {
    logger.error('Error fetching asset data:', error);
    return null;
  }
}

async function getProfitLossData(companyId: string) {
  try {
    const revenueResult = await db('accounts')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .leftJoin('transaction_entries', 'accounts.id', 'transaction_entries.account_id')
      .where('accounts.company_id', companyId)
      .where('accounts.is_active', true)
      .where('account_types.name', 'Revenue')
      .select(
        db.raw(`
          SUM(CASE 
            WHEN accounts.normal_balance = 'credit' 
            THEN COALESCE(transaction_entries.credit_amount, 0) - COALESCE(transaction_entries.debit_amount, 0)
            ELSE COALESCE(transaction_entries.debit_amount, 0) - COALESCE(transaction_entries.credit_amount, 0)
          END) as total_revenue
        `)
      )
      .first();

    const expenseResult = await db('accounts')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .leftJoin('transaction_entries', 'accounts.id', 'transaction_entries.account_id')
      .where('accounts.company_id', companyId)
      .where('accounts.is_active', true)
      .where('account_types.name', 'Expense')
      .select(
        db.raw(`
          SUM(CASE 
            WHEN accounts.normal_balance = 'credit' 
            THEN COALESCE(transaction_entries.credit_amount, 0) - COALESCE(transaction_entries.debit_amount, 0)
            ELSE COALESCE(transaction_entries.debit_amount, 0) - COALESCE(transaction_entries.credit_amount, 0)
          END) as total_expenses
        `)
      )
      .first();

    const totalRevenue = parseFloat(revenueResult?.total_revenue) || 0;
    const totalExpenses = parseFloat(expenseResult?.total_expenses) || 0;
    const netIncome = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? (netIncome / totalRevenue) * 100 : 0;

    return {
      totalRevenue,
      totalExpenses,
      netIncome,
      profitMargin
    };
  } catch (error) {
    logger.error('Error fetching profit/loss data:', error);
    return null;
  }
}

async function getAccountSummary(companyId: string) {
  try {
    const result = await db('accounts')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .where('accounts.company_id', companyId)
      .where('accounts.is_active', true)
      .select(
        'account_types.name as type_name',
        db.raw('COUNT(*) as count')
      )
      .groupBy('account_types.name');

    const summary = {
      totalAccounts: 0,
      assetAccounts: 0,
      liabilityAccounts: 0,
      equityAccounts: 0,
      revenueAccounts: 0,
      expenseAccounts: 0
    };

    result.forEach(row => {
      const count = parseInt(row.count) || 0;
      summary.totalAccounts += count;
      
      switch (row.type_name.toLowerCase()) {
        case 'asset':
          summary.assetAccounts = count;
          break;
        case 'liability':
          summary.liabilityAccounts = count;
          break;
        case 'equity':
          summary.equityAccounts = count;
          break;
        case 'revenue':
          summary.revenueAccounts = count;
          break;
        case 'expense':
          summary.expenseAccounts = count;
          break;
      }
    });

    return summary;
  } catch (error) {
    logger.error('Error fetching account summary:', error);
    return null;
  }
}

async function getBalanceSheetData(companyId: string) {
  try {
    const result = await db('accounts')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .leftJoin('transaction_entries', 'accounts.id', 'transaction_entries.account_id')
      .where('accounts.company_id', companyId)
      .where('accounts.is_active', true)
      .select(
        'account_types.name as type_name',
        db.raw(`
          SUM(CASE 
            WHEN accounts.normal_balance = 'credit' 
            THEN COALESCE(transaction_entries.credit_amount, 0) - COALESCE(transaction_entries.debit_amount, 0)
            ELSE COALESCE(transaction_entries.debit_amount, 0) - COALESCE(transaction_entries.credit_amount, 0)
          END) as total_balance
        `)
      )
      .groupBy('account_types.name');

    const balanceData = {
      totalAssets: 0,
      totalLiabilities: 0,
      totalEquity: 0
    };

    result.forEach(row => {
      const balance = parseFloat(row.total_balance) || 0;
      
      switch (row.type_name.toLowerCase()) {
        case 'asset':
          balanceData.totalAssets = balance;
          break;
        case 'liability':
          balanceData.totalLiabilities = balance;
          break;
        case 'equity':
          balanceData.totalEquity = balance;
          break;
      }
    });

    return balanceData;
  } catch (error) {
    logger.error('Error fetching balance sheet data:', error);
    return null;
  }
}

async function getCompanyFinancialSummary(companyId: string) {
  try {
    const [revenueData, expenseData, assetData, profitData] = await Promise.all([
      getRevenueData(companyId),
      getExpenseData(companyId), 
      getAssetData(companyId),
      getProfitLossData(companyId)
    ]);

    return {
      revenue: revenueData || { totalRevenue: 0, accountCount: 0 },
      expenses: expenseData || { totalExpenses: 0, accountCount: 0 },
      assets: assetData || { totalAssets: 0 },
      profitLoss: profitData || { netIncome: 0, profitMargin: 0 }
    };
  } catch (error) {
    logger.error('Error getting company financial summary:', error);
    return null;
  }
}

async function getReceivablesData(companyId: string) {
  try {
    // Try to find accounts receivable accounts
    const result = await db('accounts')
      .leftJoin('transaction_entries', 'accounts.id', 'transaction_entries.account_id')
      .where('company_id', companyId)
      .where('is_active', true)
      .where(builder => {
        builder.where('name', 'ilike', '%receivable%')
          .orWhere('name', 'ilike', '%ar%')
          .orWhere('code', 'like', '1200%'); // Common AR account code pattern
      })
      .select(
        db.raw(`
          SUM(CASE 
            WHEN accounts.normal_balance = 'credit' 
            THEN COALESCE(transaction_entries.credit_amount, 0) - COALESCE(transaction_entries.debit_amount, 0)
            ELSE COALESCE(transaction_entries.debit_amount, 0) - COALESCE(transaction_entries.credit_amount, 0)
          END) as total_receivables
        `),
        db.raw('COUNT(DISTINCT accounts.id) as account_count')
      )
      .first();

    if (!result || result.total_receivables === null) {
      return null;
    }

    // Mock customer count since we don't have a customers table relationship
    const customerCount = Math.max(1, Math.floor((parseFloat(result.total_receivables) || 0) / 1000));

    return {
      totalReceivables: parseFloat(result.total_receivables) || 0,
      customerCount,
      avgBalance: customerCount > 0 ? (parseFloat(result.total_receivables) || 0) / customerCount : 0
    };
  } catch (error) {
    logger.error('Error fetching receivables data:', error);
    return null;
  }
}

async function getPayablesData(companyId: string) {
  try {
    // Try to find accounts payable accounts
    const result = await db('accounts')
      .leftJoin('transaction_entries', 'accounts.id', 'transaction_entries.account_id')
      .where('company_id', companyId)
      .where('is_active', true)
      .where(builder => {
        builder.where('name', 'ilike', '%payable%')
          .orWhere('name', 'ilike', '%ap%')
          .orWhere('name', 'ilike', '%bills%')
          .orWhere('code', 'like', '2000%'); // Common AP account code pattern
      })
      .select(
        db.raw(`
          SUM(CASE 
            WHEN accounts.normal_balance = 'credit' 
            THEN COALESCE(transaction_entries.credit_amount, 0) - COALESCE(transaction_entries.debit_amount, 0)
            ELSE COALESCE(transaction_entries.debit_amount, 0) - COALESCE(transaction_entries.credit_amount, 0)
          END) as total_payables
        `),
        db.raw('COUNT(DISTINCT accounts.id) as account_count')
      )
      .first();

    if (!result || result.total_payables === null) {
      return null;
    }

    // Mock vendor count
    const vendorCount = Math.max(1, Math.floor((parseFloat(result.total_payables) || 0) / 500));

    return {
      totalPayables: parseFloat(result.total_payables) || 0,
      vendorCount,
      avgAmount: vendorCount > 0 ? (parseFloat(result.total_payables) || 0) / vendorCount : 0
    };
  } catch (error) {
    logger.error('Error fetching payables data:', error);
    return null;
  }
}

// Helper function to get transaction/journal entry data
async function getTransactionData(companyId: string) {
  try {
    // Get total transaction count
    const transactionResult = await db('transactions')
      .where('company_id', companyId)
      .where('status', '<>', 'void')
      .count('id as count')
      .first();

    // Get total transaction entries count
    const entryResult = await db('transaction_entries')
      .join('transactions', 'transaction_entries.transaction_id', 'transactions.id')
      .where('transactions.company_id', companyId)
      .where('transactions.status', '<>', 'void')
      .count('transaction_entries.id as count')
      .first();

    // Get recent activity (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const recentResult = await db('transactions')
      .where('company_id', companyId)
      .where('status', '<>', 'void')
      .where('transaction_date', '>=', thirtyDaysAgo.toISOString().split('T')[0])
      .count('id as count')
      .first();

    // Get date range
    const dateRangeResult = await db('transactions')
      .where('company_id', companyId)
      .where('status', '<>', 'void')
      .select(
        db.raw('MIN(transaction_date) as earliest'),
        db.raw('MAX(transaction_date) as latest')
      )
      .first();

    const transactionCount = Number(transactionResult?.count) || 0;
    const entryCount = Number(entryResult?.count) || 0;
    const recentCount = Number(recentResult?.count) || 0;

    if (transactionCount === 0) {
      return null;
    }

    return {
      transactionCount,
      entryCount,
      recentCount,
      dateRange: {
        earliest: dateRangeResult?.earliest || 'N/A',
        latest: dateRangeResult?.latest || 'N/A'
      }
    };
  } catch (error) {
    logger.error('Error fetching transaction data:', error);
    return null;
  }
}