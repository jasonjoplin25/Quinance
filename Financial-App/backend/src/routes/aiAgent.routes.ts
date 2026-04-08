import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  analyzeTransaction,
  getSuggestions,
  getSuggestion,
  approveSuggestion,
  rejectSuggestion,
  implementSuggestion,
  getAgents,
  updateAgent,
  getAgentPerformance,
  getProviders,
  updateProviderConfig,
  testProvider,
  updateDefaultProvider,
  getProviderConfigs
} from '@/controllers/aiAgent.controller';
import { authenticate, requireCompany } from '@/middleware/auth';

const router = Router();

// Validation rules
const analyzeTransactionValidation = [
  param('companyId').isUUID(),
  body('description').notEmpty().trim(),
  body('amount').isNumeric(),
  body('date').isISO8601(),
  body('reference').optional().trim(),
  body('attachment_data').optional().trim(),
  body('context').optional().isObject()
];

const getSuggestionsValidation = [
  param('companyId').isUUID(),
  query('status').optional().isIn(['pending', 'approved', 'rejected', 'implemented', 'all']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('agent_type').optional().isIn(['accounting', 'tax', 'analysis'])
];

const suggestionValidation = [
  param('companyId').isUUID(),
  param('suggestionId').isUUID()
];

const reviewSuggestionValidation = [
  ...suggestionValidation,
  body('review_notes').optional().trim(),
  body('auto_implement').optional().isBoolean()
];

const updateAgentValidation = [
  param('companyId').isUUID(),
  param('agentId').isUUID(),
  body('name').optional().notEmpty().trim(),
  body('description').optional().trim(),
  body('confidence_threshold').optional().isFloat({ min: 0, max: 1 }),
  body('auto_approve').optional().isBoolean(),
  body('is_active').optional().isBoolean(),
  body('configuration').optional().isObject(),
  body('rules').optional().isObject()
];

const getAgentPerformanceValidation = [
  param('companyId').isUUID(),
  param('agentId').isUUID(),
  query('days').optional().isInt({ min: 1, max: 365 })
];

const updateProviderConfigValidation = [
  param('provider').isIn(['openai', 'anthropic', 'ollama', 'deepseek', 'openrouter']),
  body('apiKey').optional({ values: 'falsy' }).notEmpty().trim(),
  body('model').optional().notEmpty().trim(),
  body('temperature').optional().isFloat({ min: 0, max: 2 }),
  body('maxTokens').optional().isInt({ min: 1, max: 8000 }),
  body('endpoint').optional().matches(/^https?:\/\/.+/), // More flexible URL validation
  body('baseUrl').optional().isURL()
];

const testProviderValidation = [
  param('provider').isIn(['openai', 'anthropic', 'ollama', 'deepseek', 'openrouter']),
  body('model').optional().notEmpty().trim()
];

// Routes

// Transaction Analysis (with test endpoint)
router.post('/:companyId/analyze', 
  authenticate, 
  requireCompany, 
  analyzeTransactionValidation, 
  analyzeTransaction
);

// Test endpoint for AI analysis without company ID requirement
router.post('/test/analyze', 
  authenticate, 
  [
    body('description').notEmpty().trim(),
    body('amount').isNumeric(),
    body('date').isISO8601().optional(),
    body('reference').optional().trim(),
    body('attachment_data').optional().trim(),
    body('context').optional().isObject()
  ],
  analyzeTransaction
);

// Suggestions Management
router.get('/:companyId/suggestions', 
  authenticate, 
  requireCompany, 
  getSuggestionsValidation, 
  getSuggestions
);

router.get('/:companyId/suggestions/:suggestionId', 
  authenticate, 
  requireCompany, 
  suggestionValidation, 
  getSuggestion
);

router.patch('/:companyId/suggestions/:suggestionId/approve', 
  authenticate, 
  requireCompany, 
  reviewSuggestionValidation, 
  approveSuggestion
);

router.patch('/:companyId/suggestions/:suggestionId/reject', 
  authenticate, 
  requireCompany, 
  reviewSuggestionValidation, 
  rejectSuggestion
);

router.post('/:companyId/suggestions/:suggestionId/implement', 
  authenticate, 
  requireCompany, 
  suggestionValidation, 
  implementSuggestion
);

// Agent Management
router.get('/:companyId/agents', 
  authenticate, 
  requireCompany, 
  getAgents
);

router.patch('/:companyId/agents/:agentId', 
  authenticate, 
  requireCompany, 
  updateAgentValidation, 
  updateAgent
);

router.get('/:companyId/agents/:agentId/performance', 
  authenticate, 
  requireCompany, 
  getAgentPerformanceValidation, 
  getAgentPerformance
);

// Provider Management
router.get('/providers', 
  authenticate, 
  getProviders
);

router.post('/providers/:provider/config', 
  authenticate, 
  updateProviderConfigValidation, 
  updateProviderConfig
);

router.post('/providers/:provider/test', 
  authenticate, 
  testProviderValidation, 
  testProvider
);

router.post('/providers/default', 
  authenticate, 
  [
    body('defaultProvider').isIn(['openai', 'anthropic', 'ollama', 'deepseek', 'openrouter'])
  ],
  updateDefaultProvider
);

router.get('/providers/configs', 
  authenticate, 
  getProviderConfigs
);

export default router;