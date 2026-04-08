import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  getBills,
  getBill,
  createBill,
  updateBill,
  approveBill,
  voidBill,
  getBillSummary
} from '@/controllers/bills.controller';
import { authenticate, requireCompany } from '@/middleware/auth';

const router = Router();

// Validation rules
const createBillValidation = [
  param('companyId').isUUID(),
  body('vendor_id').isUUID(),
  body('bill_number').optional().trim(),
  body('bill_date').isISO8601(),
  body('due_date').isISO8601(),
  body('description').optional().trim(),
  body('line_items').isArray({ min: 1 }),
  body('line_items.*.description').trim().notEmpty(),
  body('line_items.*.quantity').isNumeric().isFloat({ min: 0.01 }),
  body('line_items.*.unit_price').isNumeric().isFloat({ min: 0 }),
  body('expense_account_id').optional().isUUID(),
  body('tax_rate').optional().isNumeric().isFloat({ min: 0, max: 100 }),
  body('create_transaction').optional().isBoolean()
];

const updateBillValidation = [
  param('companyId').isUUID(),
  param('billId').isUUID(),
  body('bill_date').optional().isISO8601(),
  body('due_date').optional().isISO8601(),
  body('description').optional().trim(),
  body('line_items').optional().isArray({ min: 1 }),
  body('line_items.*.description').optional().trim().notEmpty(),
  body('line_items.*.quantity').optional().isNumeric().isFloat({ min: 0.01 }),
  body('line_items.*.unit_price').optional().isNumeric().isFloat({ min: 0 }),
  body('tax_rate').optional().isNumeric().isFloat({ min: 0, max: 100 })
];

const getBillsValidation = [
  param('companyId').isUUID(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('status').optional().isIn(['draft', 'pending', 'approved', 'paid', 'overdue', 'void']),
  query('vendor_id').optional().isUUID(),
  query('from_date').optional().isISO8601(),
  query('to_date').optional().isISO8601(),
  query('overdue_only').optional().isBoolean()
];

const billIdValidation = [
  param('companyId').isUUID(),
  param('billId').isUUID()
];

// Routes
router.get('/:companyId/bills',
  authenticate,
  requireCompany,
  getBillsValidation,
  getBills
);

router.get('/:companyId/bills/summary',
  authenticate,
  requireCompany,
  param('companyId').isUUID(),
  getBillSummary
);

router.get('/:companyId/bills/:billId',
  authenticate,
  requireCompany,
  billIdValidation,
  getBill
);

router.post('/:companyId/bills',
  authenticate,
  requireCompany,
  createBillValidation,
  createBill
);

router.put('/:companyId/bills/:billId',
  authenticate,
  requireCompany,
  updateBillValidation,
  updateBill
);

router.post('/:companyId/bills/:billId/approve',
  authenticate,
  requireCompany,
  billIdValidation,
  approveBill
);

router.patch('/:companyId/bills/:billId/void',
  authenticate,
  requireCompany,
  billIdValidation,
  voidBill
);

export default router;