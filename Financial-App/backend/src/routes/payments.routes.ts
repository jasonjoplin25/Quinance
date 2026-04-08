import { Router } from 'express';
import { body } from 'express-validator';
import {
  getPayments,
  getPayment,
  createPayment,
  updatePayment,
  reconcilePayment,
  getPaymentSummary
} from '@/controllers/payments.controller';
import { authenticate } from '@/middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Payment validation rules
const paymentValidation = [
  body('type').isIn(['receipt', 'payment']).withMessage('Type must be either receipt or payment'),
  body('payment_date').isISO8601().withMessage('Payment date must be a valid date'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
  body('payment_method').isIn(['cash', 'check', 'bank_transfer', 'credit_card', 'other']).withMessage('Invalid payment method'),
  body('account_id').isString().withMessage('Account ID/code is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('customer_id').optional().isString(),
  body('vendor_id').optional().isString(),
  body('invoice_id').optional().isString(),
  body('bill_id').optional().isString(),
  body('reference').optional().isString(),
  body('bank_reference').optional().isString(),
  body('create_transaction').optional().isBoolean()
];

const paymentUpdateValidation = [
  body('payment_date').optional().isISO8601().withMessage('Payment date must be a valid date'),
  body('amount').optional().isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
  body('payment_method').optional().isIn(['cash', 'check', 'bank_transfer', 'credit_card', 'other']).withMessage('Invalid payment method'),
  body('description').optional().notEmpty().withMessage('Description cannot be empty'),
  body('reference').optional().isString(),
  body('bank_reference').optional().isString()
];

const reconcileValidation = [
  body('bank_transaction_id').optional().isString(),
  body('reconciled_date').optional().isISO8601().withMessage('Reconciled date must be a valid date')
];

// Routes
router.get('/:companyId/payments', getPayments);
router.get('/:companyId/payments/summary', getPaymentSummary);
router.get('/:companyId/payments/:paymentId', getPayment);
router.post('/:companyId/payments', paymentValidation, createPayment);
router.put('/:companyId/payments/:paymentId', paymentUpdateValidation, updatePayment);
router.patch('/:companyId/payments/:paymentId/reconcile', reconcileValidation, reconcilePayment);

export default router;