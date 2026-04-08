import { Request, Response, NextFunction } from 'express';
import { register, collectDefaultMetrics, Counter, Histogram, Gauge } from 'prom-client';

// Collect default metrics (CPU, memory, etc.)
collectDefaultMetrics();

// Custom metrics for Financial AI App
export const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_ms',
  help: 'Duration of HTTP requests in ms',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 5, 15, 50, 100, 200, 300, 400, 500, 1000, 2000, 5000]
});

export const activeConnections = new Gauge({
  name: 'active_connections',
  help: 'Number of active connections'
});

export const databaseQueries = new Counter({
  name: 'database_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table']
});

export const databaseQueryDuration = new Histogram({
  name: 'database_query_duration_ms',
  help: 'Duration of database queries in ms',
  labelNames: ['operation', 'table'],
  buckets: [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000]
});

export const aiApiCalls = new Counter({
  name: 'ai_api_calls_total',
  help: 'Total number of AI API calls',
  labelNames: ['provider', 'model', 'success']
});

export const aiApiDuration = new Histogram({
  name: 'ai_api_duration_ms',
  help: 'Duration of AI API calls in ms',
  labelNames: ['provider', 'model'],
  buckets: [100, 500, 1000, 2000, 5000, 10000, 20000, 30000]
});

export const financialTransactions = new Counter({
  name: 'financial_transactions_total',
  help: 'Total number of financial transactions processed',
  labelNames: ['type', 'status']
});

export const ocrProcessing = new Counter({
  name: 'ocr_processing_total',
  help: 'Total number of OCR processing requests',
  labelNames: ['document_type', 'success']
});

export const emailsSent = new Counter({
  name: 'emails_sent_total',
  help: 'Total number of emails sent',
  labelNames: ['type', 'success']
});

export const bankSyncOperations = new Counter({
  name: 'bank_sync_operations_total',
  help: 'Total number of bank sync operations',
  labelNames: ['bank', 'operation', 'success']
});

export const currencyConversions = new Counter({
  name: 'currency_conversions_total',
  help: 'Total number of currency conversions',
  labelNames: ['from_currency', 'to_currency']
});

// Middleware to track HTTP metrics
export const metricsMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  
  // Increment active connections
  activeConnections.inc();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const route = req.route?.path || req.path;
    const method = req.method;
    const statusCode = res.statusCode.toString();
    
    // Record metrics
    httpRequestsTotal.inc({ method, route, status_code: statusCode });
    httpRequestDuration.observe({ method, route, status_code: statusCode }, duration);
    
    // Decrement active connections
    activeConnections.dec();
  });
  
  next();
};

// Helper function to track database operations
export const trackDatabaseQuery = async <T>(
  operation: string,
  table: string,
  queryFunction: () => Promise<T>
): Promise<T> => {
  const start = Date.now();
  
  try {
    databaseQueries.inc({ operation, table });
    const result = await queryFunction();
    const duration = Date.now() - start;
    databaseQueryDuration.observe({ operation, table }, duration);
    return result;
  } catch (error) {
    const duration = Date.now() - start;
    databaseQueryDuration.observe({ operation, table }, duration);
    throw error;
  }
};

// Helper function to track AI API calls
export const trackAIApiCall = async <T>(
  provider: string,
  model: string,
  apiFunction: () => Promise<T>
): Promise<T> => {
  const start = Date.now();
  
  try {
    const result = await apiFunction();
    const duration = Date.now() - start;
    aiApiCalls.inc({ provider, model, success: 'true' });
    aiApiDuration.observe({ provider, model }, duration);
    return result;
  } catch (error) {
    const duration = Date.now() - start;
    aiApiCalls.inc({ provider, model, success: 'false' });
    aiApiDuration.observe({ provider, model }, duration);
    throw error;
  }
};

// Helper function to track financial transactions
export const trackFinancialTransaction = (type: string, status: string) => {
  financialTransactions.inc({ type, status });
};

// Helper function to track OCR processing
export const trackOCRProcessing = (documentType: string, success: boolean) => {
  ocrProcessing.inc({ document_type: documentType, success: success.toString() });
};

// Helper function to track emails
export const trackEmailSent = (type: string, success: boolean) => {
  emailsSent.inc({ type, success: success.toString() });
};

// Helper function to track bank sync operations
export const trackBankSyncOperation = (bank: string, operation: string, success: boolean) => {
  bankSyncOperations.inc({ bank, operation, success: success.toString() });
};

// Helper function to track currency conversions
export const trackCurrencyConversion = (fromCurrency: string, toCurrency: string) => {
  currencyConversions.inc({ from_currency: fromCurrency, to_currency: toCurrency });
};

// Metrics endpoint
export const getMetrics = async (req: Request, res: Response) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (error) {
    res.status(500).end(error);
  }
};

export { register };