import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  getInvoices,
  getInvoice,
  createInvoice,
  updateInvoice,
  sendInvoice,
  voidInvoice,
  getInvoiceSummary
} from '@/controllers/invoices.controller';
import { authenticate, requireCompany } from '@/middleware/auth';

const router = Router();

// Validation rules
const createInvoiceValidation = [
  param('companyId').isUUID(),
  body('customer_id').isUUID(),
  body('invoice_date').isISO8601(),
  body('due_date').isISO8601(),
  body('description').optional().trim(),
  body('terms').optional().trim(),
  body('line_items').isArray({ min: 1 }),
  body('line_items.*.description').trim().notEmpty(),
  body('line_items.*.quantity').isNumeric().isFloat({ min: 0.01 }),
  body('line_items.*.unit_price').isNumeric().isFloat({ min: 0 }),
  body('tax_rate').optional().isNumeric().isFloat({ min: 0, max: 100 }),
  body('create_transaction').optional().isBoolean()
];

const updateInvoiceValidation = [
  param('companyId').isUUID(),
  param('invoiceId').isUUID(),
  body('invoice_date').optional().isISO8601(),
  body('due_date').optional().isISO8601(),
  body('description').optional().trim(),
  body('terms').optional().trim(),
  body('line_items').optional().isArray({ min: 1 }),
  body('line_items.*.description').optional().trim().notEmpty(),
  body('line_items.*.quantity').optional().isNumeric().isFloat({ min: 0.01 }),
  body('line_items.*.unit_price').optional().isNumeric().isFloat({ min: 0 }),
  body('tax_rate').optional().isNumeric().isFloat({ min: 0, max: 100 })
];

const getInvoicesValidation = [
  param('companyId').isUUID(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('status').optional().isIn(['draft', 'sent', 'paid', 'overdue', 'void']),
  query('customer_id').optional().isUUID(),
  query('from_date').optional().isISO8601(),
  query('to_date').optional().isISO8601(),
  query('overdue_only').optional().isBoolean()
];

const invoiceIdValidation = [
  param('companyId').isUUID(),
  param('invoiceId').isUUID()
];

// Routes
router.get('/:companyId/invoices',
  authenticate,
  requireCompany,
  getInvoicesValidation,
  getInvoices
);

router.get('/:companyId/invoices/summary',
  authenticate,
  requireCompany,
  param('companyId').isUUID(),
  getInvoiceSummary
);

router.get('/:companyId/invoices/:invoiceId',
  authenticate,
  requireCompany,
  invoiceIdValidation,
  getInvoice
);

router.post('/:companyId/invoices',
  authenticate,
  requireCompany,
  createInvoiceValidation,
  createInvoice
);

router.put('/:companyId/invoices/:invoiceId',
  authenticate,
  requireCompany,
  updateInvoiceValidation,
  updateInvoice
);

router.post('/:companyId/invoices/:invoiceId/send',
  authenticate,
  requireCompany,
  invoiceIdValidation,
  sendInvoice
);

router.patch('/:companyId/invoices/:invoiceId/void',
  authenticate,
  requireCompany,
  invoiceIdValidation,
  voidInvoice
);

export default router;