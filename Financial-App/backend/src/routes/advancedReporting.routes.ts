import { Router, Response } from 'express';
import { AuthRequest } from '@/types';
import { advancedReportingService } from '@/services/advancedReporting.service';
import { requireAuth } from '@/middleware/auth';
import logger from '@/utils/logger';

const router = Router();

// Get comprehensive financial metrics
router.get('/:companyId/metrics', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    const { start_date, end_date } = req.query;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const dateRange = start_date && end_date ? {
      start: start_date as string,
      end: end_date as string
    } : undefined;

    const metrics = await advancedReportingService.generateFinancialMetrics(companyId, dateRange);
    
    res.json({
      message: 'Financial metrics generated successfully',
      metrics,
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Financial metrics error:', error);
    res.status(500).json({ error: 'Failed to generate financial metrics' });
  }
});

// Get trend analysis
router.get('/:companyId/trends', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    const { periods = 12 } = req.query;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const trends = await advancedReportingService.generateTrendAnalysis(
      companyId, 
      parseInt(periods as string)
    );
    
    res.json({
      message: 'Trend analysis generated successfully',
      trends,
      periods: parseInt(periods as string)
    });
  } catch (error) {
    logger.error('Trend analysis error:', error);
    res.status(500).json({ error: 'Failed to generate trend analysis' });
  }
});

// Get budget vs actual analysis
router.get('/:companyId/budget-analysis', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    const { year = new Date().getFullYear() } = req.query;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const budgetAnalysis = await advancedReportingService.generateBudgetAnalysis(
      companyId, 
      parseInt(year as string)
    );
    
    res.json({
      message: 'Budget analysis generated successfully',
      budget_analysis: budgetAnalysis,
      year: parseInt(year as string)
    });
  } catch (error) {
    logger.error('Budget analysis error:', error);
    res.status(500).json({ error: 'Failed to generate budget analysis' });
  }
});

// Get key performance indicators
router.get('/:companyId/kpis', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const kpis = await advancedReportingService.generateKPIs(companyId);
    
    res.json({
      message: 'KPIs generated successfully',
      kpis,
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    logger.error('KPIs error:', error);
    res.status(500).json({ error: 'Failed to generate KPIs' });
  }
});

// Get expense analysis
router.get('/:companyId/expense-analysis', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    const { start_date, end_date } = req.query;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const dateRange = start_date && end_date ? {
      start: start_date as string,
      end: end_date as string
    } : undefined;

    const expenseAnalysis = await advancedReportingService.generateExpenseAnalysis(companyId, dateRange);
    
    res.json({
      message: 'Expense analysis generated successfully',
      expense_analysis: expenseAnalysis
    });
  } catch (error) {
    logger.error('Expense analysis error:', error);
    res.status(500).json({ error: 'Failed to generate expense analysis' });
  }
});

// Get predictive analytics
router.get('/:companyId/predictive-analytics', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const predictions = await advancedReportingService.generatePredictiveAnalytics(companyId);
    
    res.json({
      message: 'Predictive analytics generated successfully',
      predictions,
      generated_at: new Date().toISOString(),
      disclaimer: 'Predictions are based on historical data and should be used as guidance only'
    });
  } catch (error) {
    logger.error('Predictive analytics error:', error);
    res.status(500).json({ error: 'Failed to generate predictive analytics' });
  }
});

// Get comprehensive dashboard data
router.get('/:companyId/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Generate all dashboard components in parallel
    const [metrics, trends, kpis, expenseAnalysis] = await Promise.all([
      advancedReportingService.generateFinancialMetrics(companyId),
      advancedReportingService.generateTrendAnalysis(companyId, 6), // Last 6 months
      advancedReportingService.generateKPIs(companyId),
      advancedReportingService.generateExpenseAnalysis(companyId)
    ]);
    
    res.json({
      message: 'Advanced dashboard data generated successfully',
      dashboard: {
        financial_metrics: metrics,
        trends,
        kpis,
        expense_analysis: expenseAnalysis,
        last_updated: new Date().toISOString()
      }
    });
  } catch (error) {
    logger.error('Dashboard data error:', error);
    res.status(500).json({ error: 'Failed to generate dashboard data' });
  }
});

// Generate custom report
router.post('/:companyId/custom-report', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { companyId } = req.params;
    const { 
      report_type, 
      date_range, 
      include_metrics, 
      include_trends, 
      include_predictions,
      filters 
    } = req.body;
    
    // Verify user has access to this company
    if (req.user?.company_id !== companyId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!report_type) {
      return res.status(400).json({ error: 'Report type is required' });
    }

    const customReport: any = {
      report_type,
      company_id: companyId,
      generated_at: new Date().toISOString(),
      date_range
    };

    // Add requested components
    if (include_metrics) {
      customReport.financial_metrics = await advancedReportingService.generateFinancialMetrics(companyId, date_range);
    }

    if (include_trends) {
      customReport.trend_analysis = await advancedReportingService.generateTrendAnalysis(companyId, 12);
    }

    if (include_predictions) {
      customReport.predictive_analytics = await advancedReportingService.generatePredictiveAnalytics(companyId);
    }

    // Always include KPIs for context
    customReport.key_performance_indicators = await advancedReportingService.generateKPIs(companyId);
    
    res.json({
      message: 'Custom report generated successfully',
      report: customReport
    });
  } catch (error) {
    logger.error('Custom report error:', error);
    res.status(500).json({ error: 'Failed to generate custom report' });
  }
});

export default router;