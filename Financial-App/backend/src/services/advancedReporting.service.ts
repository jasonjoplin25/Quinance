import db from '../config/database';
import logger from '../utils/logger';
import Decimal from 'decimal.js';

interface FinancialMetrics {
  revenue: {
    total: number;
    monthly: number;
    growth_rate: number;
    trend: 'increasing' | 'decreasing' | 'stable';
  };
  expenses: {
    total: number;
    monthly: number;
    growth_rate: number;
    by_category: { [category: string]: number };
  };
  profitability: {
    gross_profit: number;
    net_profit: number;
    profit_margin: number;
    break_even_point: number;
  };
  cash_flow: {
    operating_cash_flow: number;
    free_cash_flow: number;
    cash_burn_rate: number;
    runway_months: number;
  };
  accounts_receivable: {
    total: number;
    current: number;
    overdue: number;
    aging: { [period: string]: number };
  };
  accounts_payable: {
    total: number;
    current: number;
    overdue: number;
    aging: { [period: string]: number };
  };
}

interface TrendAnalysis {
  period: string;
  revenue: number;
  expenses: number;
  profit: number;
  profit_margin: number;
  cash_position: number;
}

interface BudgetVsActual {
  category: string;
  budgeted: number;
  actual: number;
  variance: number;
  variance_percent: number;
  status: 'over_budget' | 'under_budget' | 'on_track';
}

interface KPIData {
  name: string;
  value: number;
  target?: number;
  unit: string;
  trend: 'up' | 'down' | 'stable';
  change_percent: number;
  status: 'good' | 'warning' | 'critical';
}

class AdvancedReportingService {
  
  // Generate comprehensive financial metrics
  async generateFinancialMetrics(companyId: string, dateRange?: { start: string; end: string }): Promise<FinancialMetrics> {
    try {
      const { start, end } = dateRange || this.getDefaultDateRange();
      
      // Revenue calculations
      const revenue = await this.calculateRevenue(companyId, start, end);
      
      // Expense calculations
      const expenses = await this.calculateExpenses(companyId, start, end);
      
      // Profitability metrics
      const profitability = await this.calculateProfitability(companyId, start, end, revenue, expenses);
      
      // Cash flow analysis
      const cashFlow = await this.calculateCashFlow(companyId, start, end);
      
      // Accounts receivable aging
      const accountsReceivable = await this.calculateARAging(companyId);
      
      // Accounts payable aging
      const accountsPayable = await this.calculateAPAging(companyId);

      return {
        revenue,
        expenses,
        profitability,
        cash_flow: cashFlow,
        accounts_receivable: accountsReceivable,
        accounts_payable: accountsPayable
      };
    } catch (error) {
      logger.error('Error generating financial metrics:', error);
      throw error;
    }
  }

  // Generate trend analysis over time
  async generateTrendAnalysis(companyId: string, periods: number = 12): Promise<TrendAnalysis[]> {
    try {
      const trends: TrendAnalysis[] = [];
      
      for (let i = periods - 1; i >= 0; i--) {
        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() - i);
        const startDate = new Date(endDate);
        startDate.setDate(1); // First day of month
        
        const periodEnd = new Date(endDate);
        periodEnd.setMonth(periodEnd.getMonth() + 1);
        periodEnd.setDate(0); // Last day of month
        
        const revenue = await this.calculatePeriodRevenue(companyId, startDate.toISOString().split('T')[0], periodEnd.toISOString().split('T')[0]);
        const expenses = await this.calculatePeriodExpenses(companyId, startDate.toISOString().split('T')[0], periodEnd.toISOString().split('T')[0]);
        const cashPosition = await this.calculateCashPosition(companyId, periodEnd.toISOString().split('T')[0]);
        
        const profit = revenue - expenses;
        const profitMargin = revenue > 0 ? (profit / revenue) * 100 : 0;
        
        trends.push({
          period: `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}`,
          revenue,
          expenses,
          profit,
          profit_margin: profitMargin,
          cash_position: cashPosition
        });
      }
      
      return trends;
    } catch (error) {
      logger.error('Error generating trend analysis:', error);
      throw error;
    }
  }

  // Generate budget vs actual analysis
  async generateBudgetAnalysis(companyId: string, year: number): Promise<BudgetVsActual[]> {
    try {
      // Get budget data (this would come from a budgets table in a full implementation)
      const budgets = await this.getBudgetData(companyId, year);
      
      // Get actual spending by category
      const actualSpending = await this.getActualSpending(companyId, year);
      
      const analysis: BudgetVsActual[] = [];
      
      for (const budget of budgets) {
        const actual = actualSpending[budget.category] || 0;
        const variance = actual - budget.amount;
        const variancePercent = budget.amount > 0 ? (variance / budget.amount) * 100 : 0;
        
        let status: 'over_budget' | 'under_budget' | 'on_track' = 'on_track';
        if (variancePercent > 10) status = 'over_budget';
        else if (variancePercent < -10) status = 'under_budget';
        
        analysis.push({
          category: budget.category,
          budgeted: budget.amount,
          actual,
          variance,
          variance_percent: variancePercent,
          status
        });
      }
      
      return analysis;
    } catch (error) {
      logger.error('Error generating budget analysis:', error);
      throw error;
    }
  }

  // Generate key performance indicators
  async generateKPIs(companyId: string): Promise<KPIData[]> {
    try {
      const kpis: KPIData[] = [];
      
      // Revenue growth rate
      const revenueGrowth = await this.calculateRevenueGrowthRate(companyId);
      kpis.push({
        name: 'Revenue Growth Rate',
        value: revenueGrowth,
        target: 20, // 20% growth target
        unit: '%',
        trend: revenueGrowth > 0 ? 'up' : 'down',
        change_percent: revenueGrowth,
        status: revenueGrowth >= 20 ? 'good' : revenueGrowth >= 10 ? 'warning' : 'critical'
      });
      
      // Cash conversion cycle
      const cashCycle = await this.calculateCashConversionCycle(companyId);
      kpis.push({
        name: 'Cash Conversion Cycle',
        value: cashCycle,
        target: 30, // 30 days target
        unit: 'days',
        trend: 'stable',
        change_percent: 0,
        status: cashCycle <= 30 ? 'good' : cashCycle <= 45 ? 'warning' : 'critical'
      });
      
      // Current ratio
      const currentRatio = await this.calculateCurrentRatio(companyId);
      kpis.push({
        name: 'Current Ratio',
        value: currentRatio,
        target: 2.0, // 2:1 target
        unit: 'ratio',
        trend: 'stable',
        change_percent: 0,
        status: currentRatio >= 2.0 ? 'good' : currentRatio >= 1.5 ? 'warning' : 'critical'
      });
      
      // Gross profit margin
      const grossMargin = await this.calculateGrossProfitMargin(companyId);
      kpis.push({
        name: 'Gross Profit Margin',
        value: grossMargin,
        target: 40, // 40% target
        unit: '%',
        trend: 'stable',
        change_percent: 0,
        status: grossMargin >= 40 ? 'good' : grossMargin >= 25 ? 'warning' : 'critical'
      });
      
      return kpis;
    } catch (error) {
      logger.error('Error generating KPIs:', error);
      throw error;
    }
  }

  // Generate expense analysis by category
  async generateExpenseAnalysis(companyId: string, dateRange?: { start: string; end: string }): Promise<any> {
    try {
      const { start, end } = dateRange || this.getDefaultDateRange();
      
      const expensesByCategory = await db('transaction_entries')
        .join('transactions', 'transaction_entries.transaction_id', 'transactions.id')
        .join('accounts', 'transaction_entries.account_id', 'accounts.id')
        .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
        .join('account_types', 'account_categories.account_type_id', 'account_types.id')
        .where('transactions.company_id', companyId)
        .where('account_types.name', 'Expenses')
        .whereBetween('transactions.transaction_date', [start, end])
        .groupBy('account_categories.name')
        .select('account_categories.name as category')
        .sum('transaction_entries.debit_amount as total')
        .orderBy('total', 'desc');

      const monthlyTrends = await this.getMonthlyExpenseTrends(companyId, start, end);
      
      return {
        by_category: expensesByCategory,
        monthly_trends: monthlyTrends,
        total_expenses: expensesByCategory.reduce((sum, cat) => sum + parseFloat(cat.total || 0), 0)
      };
    } catch (error) {
      logger.error('Error generating expense analysis:', error);
      throw error;
    }
  }

  // Generate predictive analytics
  async generatePredictiveAnalytics(companyId: string): Promise<any> {
    try {
      // Get historical data for predictions
      const historicalData = await this.generateTrendAnalysis(companyId, 24); // 2 years
      
      // Simple linear regression for revenue prediction
      const revenuePrediction = this.predictRevenue(historicalData);
      
      // Cash flow prediction
      const cashFlowPrediction = this.predictCashFlow(historicalData);
      
      // Seasonal analysis
      const seasonalPatterns = this.analyzeSeasonalPatterns(historicalData);
      
      return {
        revenue_prediction: revenuePrediction,
        cash_flow_prediction: cashFlowPrediction,
        seasonal_patterns: seasonalPatterns,
        confidence_level: 0.75 // Simplified confidence score
      };
    } catch (error) {
      logger.error('Error generating predictive analytics:', error);
      throw error;
    }
  }

  // Helper methods

  private async calculateRevenue(companyId: string, start: string, end: string) {
    const revenueData = await db('transaction_entries')
      .join('transactions', 'transaction_entries.transaction_id', 'transactions.id')
      .join('accounts', 'transaction_entries.account_id', 'accounts.id')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .where('transactions.company_id', companyId)
      .where('account_types.name', 'Revenue')
      .whereBetween('transactions.transaction_date', [start, end])
      .sum('transaction_entries.credit_amount as total')
      .first();

    const total = parseFloat(revenueData?.total || 0);
    const monthly = total / this.getMonthsBetween(start, end);
    
    // Calculate growth rate (simplified)
    const previousPeriodRevenue = await this.getPreviousPeriodRevenue(companyId, start, end);
    const growthRate = previousPeriodRevenue > 0 ? ((total - previousPeriodRevenue) / previousPeriodRevenue) * 100 : 0;
    
    return {
      total,
      monthly,
      growth_rate: growthRate,
      trend: growthRate > 5 ? 'increasing' : growthRate < -5 ? 'decreasing' : 'stable' as 'increasing' | 'decreasing' | 'stable'
    };
  }

  private async calculateExpenses(companyId: string, start: string, end: string) {
    const expenseData = await db('transaction_entries')
      .join('transactions', 'transaction_entries.transaction_id', 'transactions.id')
      .join('accounts', 'transaction_entries.account_id', 'accounts.id')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .where('transactions.company_id', companyId)
      .where('account_types.name', 'Expenses')
      .whereBetween('transactions.transaction_date', [start, end])
      .sum('transaction_entries.debit_amount as total')
      .first();

    const total = parseFloat(expenseData?.total || 0);
    const monthly = total / this.getMonthsBetween(start, end);
    
    // Get expenses by category
    const byCategory = await db('transaction_entries')
      .join('transactions', 'transaction_entries.transaction_id', 'transactions.id')
      .join('accounts', 'transaction_entries.account_id', 'accounts.id')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .where('transactions.company_id', companyId)
      .where('account_types.name', 'Expenses')
      .whereBetween('transactions.transaction_date', [start, end])
      .groupBy('account_categories.name')
      .select('account_categories.name as category')
      .sum('transaction_entries.debit_amount as amount');

    const byCategoryObj: { [key: string]: number } = {};
    byCategory.forEach(cat => {
      byCategoryObj[cat.category] = parseFloat(cat.amount || 0);
    });

    const previousPeriodExpenses = await this.getPreviousPeriodExpenses(companyId, start, end);
    const growthRate = previousPeriodExpenses > 0 ? ((total - previousPeriodExpenses) / previousPeriodExpenses) * 100 : 0;

    return {
      total,
      monthly,
      growth_rate: growthRate,
      by_category: byCategoryObj
    };
  }

  private async calculateProfitability(companyId: string, start: string, end: string, revenue: any, expenses: any) {
    const grossProfit = revenue.total - expenses.total;
    const netProfit = grossProfit; // Simplified - should include other income/expenses
    const profitMargin = revenue.total > 0 ? (netProfit / revenue.total) * 100 : 0;
    
    // Simple break-even calculation
    const fixedCosts = expenses.total * 0.6; // Assume 60% fixed costs
    const breakEvenPoint = fixedCosts / (profitMargin / 100);

    return {
      gross_profit: grossProfit,
      net_profit: netProfit,
      profit_margin: profitMargin,
      break_even_point: breakEvenPoint
    };
  }

  private async calculateCashFlow(companyId: string, start: string, end: string) {
    // Simplified cash flow calculation
    const operatingCashFlow = await this.calculateOperatingCashFlow(companyId, start, end);
    const freeCashFlow = operatingCashFlow * 0.8; // Simplified
    const cashBurnRate = operatingCashFlow < 0 ? Math.abs(operatingCashFlow) / this.getMonthsBetween(start, end) : 0;
    const currentCash = await this.getCurrentCashBalance(companyId);
    const runwayMonths = cashBurnRate > 0 ? currentCash / cashBurnRate : 999;

    return {
      operating_cash_flow: operatingCashFlow,
      free_cash_flow: freeCashFlow,
      cash_burn_rate: cashBurnRate,
      runway_months: Math.min(runwayMonths, 999)
    };
  }

  private async calculateARAging(companyId: string) {
    // This would be more complex in a real implementation
    const total = await this.getAccountsReceivableTotal(companyId);
    
    return {
      total,
      current: total * 0.7,
      overdue: total * 0.3,
      aging: {
        '0-30 days': total * 0.7,
        '31-60 days': total * 0.2,
        '61-90 days': total * 0.07,
        '90+ days': total * 0.03
      }
    };
  }

  private async calculateAPAging(companyId: string) {
    // This would be more complex in a real implementation
    const total = await this.getAccountsPayableTotal(companyId);
    
    return {
      total,
      current: total * 0.8,
      overdue: total * 0.2,
      aging: {
        '0-30 days': total * 0.8,
        '31-60 days': total * 0.15,
        '61-90 days': total * 0.04,
        '90+ days': total * 0.01
      }
    };
  }

  // Simplified helper methods (would be more sophisticated in production)
  
  private getDefaultDateRange() {
    const end = new Date();
    const start = new Date();
    start.setFullYear(start.getFullYear() - 1);
    
    return {
      start: start.toISOString().split('T')[0],
      end: end.toISOString().split('T')[0]
    };
  }

  private getMonthsBetween(start: string, end: string): number {
    const startDate = new Date(start);
    const endDate = new Date(end);
    return Math.abs((endDate.getFullYear() - startDate.getFullYear()) * 12 + endDate.getMonth() - startDate.getMonth()) || 1;
  }

  private async getPreviousPeriodRevenue(companyId: string, start: string, end: string): Promise<number> {
    // Simplified - would calculate revenue for equivalent previous period
    return 100000; // Placeholder
  }

  private async getPreviousPeriodExpenses(companyId: string, start: string, end: string): Promise<number> {
    // Simplified - would calculate expenses for equivalent previous period
    return 80000; // Placeholder
  }

  private async calculatePeriodRevenue(companyId: string, start: string, end: string): Promise<number> {
    const result = await db('transaction_entries')
      .join('transactions', 'transaction_entries.transaction_id', 'transactions.id')
      .join('accounts', 'transaction_entries.account_id', 'accounts.id')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .where('transactions.company_id', companyId)
      .where('account_types.name', 'Revenue')
      .whereBetween('transactions.transaction_date', [start, end])
      .sum('transaction_entries.credit_amount as total')
      .first();

    return parseFloat(result?.total || 0);
  }

  private async calculatePeriodExpenses(companyId: string, start: string, end: string): Promise<number> {
    const result = await db('transaction_entries')
      .join('transactions', 'transaction_entries.transaction_id', 'transactions.id')
      .join('accounts', 'transaction_entries.account_id', 'accounts.id')
      .join('account_categories', 'accounts.account_category_id', 'account_categories.id')
      .join('account_types', 'account_categories.account_type_id', 'account_types.id')
      .where('transactions.company_id', companyId)
      .where('account_types.name', 'Expenses')
      .whereBetween('transactions.transaction_date', [start, end])
      .sum('transaction_entries.debit_amount as total')
      .first();

    return parseFloat(result?.total || 0);
  }

  private async calculateCashPosition(companyId: string, asOf: string): Promise<number> {
    // Simplified cash position calculation
    return 50000; // Placeholder
  }

  private async getBudgetData(companyId: string, year: number): Promise<Array<{ category: string; amount: number }>> {
    // In a real implementation, this would fetch from a budgets table
    return [
      { category: 'Office Supplies', amount: 12000 },
      { category: 'Marketing', amount: 50000 },
      { category: 'Travel', amount: 25000 },
      { category: 'Software', amount: 30000 },
      { category: 'Utilities', amount: 18000 }
    ];
  }

  private async getActualSpending(companyId: string, year: number): Promise<{ [category: string]: number }> {
    // Simplified actual spending calculation
    return {
      'Office Supplies': 13500,
      'Marketing': 45000,
      'Travel': 28000,
      'Software': 32000,
      'Utilities': 17500
    };
  }

  // Additional simplified helper methods
  private async calculateRevenueGrowthRate(companyId: string): Promise<number> { return 15; }
  private async calculateCashConversionCycle(companyId: string): Promise<number> { return 35; }
  private async calculateCurrentRatio(companyId: string): Promise<number> { return 2.5; }
  private async calculateGrossProfitMargin(companyId: string): Promise<number> { return 45; }
  private async getMonthlyExpenseTrends(companyId: string, start: string, end: string): Promise<any[]> { return []; }
  private async calculateOperatingCashFlow(companyId: string, start: string, end: string): Promise<number> { return 25000; }
  private async getCurrentCashBalance(companyId: string): Promise<number> { return 100000; }
  private async getAccountsReceivableTotal(companyId: string): Promise<number> { return 75000; }
  private async getAccountsPayableTotal(companyId: string): Promise<number> { return 45000; }

  private predictRevenue(historicalData: TrendAnalysis[]): any {
    // Simplified linear prediction
    const revenues = historicalData.map(d => d.revenue);
    const avgGrowth = revenues.length > 1 ? (revenues[revenues.length - 1] - revenues[0]) / revenues.length : 0;
    const lastRevenue = revenues[revenues.length - 1] || 0;
    
    return {
      next_month: lastRevenue + avgGrowth,
      next_quarter: lastRevenue + (avgGrowth * 3),
      next_year: lastRevenue + (avgGrowth * 12)
    };
  }

  private predictCashFlow(historicalData: TrendAnalysis[]): any {
    // Simplified cash flow prediction
    return {
      next_month: 25000,
      next_quarter: 75000,
      next_year: 300000
    };
  }

  private analyzeSeasonalPatterns(historicalData: TrendAnalysis[]): any {
    // Simplified seasonal analysis
    return {
      peak_month: 'December',
      low_month: 'February',
      seasonal_variance: 0.15
    };
  }
}

export const advancedReportingService = new AdvancedReportingService();