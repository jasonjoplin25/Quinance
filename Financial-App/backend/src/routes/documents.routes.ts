import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  uploadAndAnalyze,
  extractText,
  analyzeExtractedData,
  getDocuments,
  getDocument,
  updateDocumentData,
  reviewDocument,
  processClientOCR,
  createTransactionFromDocument
} from '@/controllers/documents.controller';
import { authenticate, requireCompany } from '@/middleware/auth';

const router = Router();

// Validation rules
const uploadAndAnalyzeValidation = [
  param('companyId').isUUID(),
  body('image_base64').notEmpty(),
  body('document_type').optional().isIn(['receipt', 'invoice', 'bill']),
  body('auto_analyze').optional().isBoolean()
];

const extractTextValidation = [
  body('text').notEmpty().trim()
];

const analyzeExtractedDataValidation = [
  param('companyId').isUUID(),
  body('extracted_data').isObject(),
  body('extracted_data.amount').notEmpty(),
  body('extracted_data.vendor').notEmpty().trim()
];

// Routes
router.post('/:companyId/upload-analyze', 
  authenticate, 
  requireCompany, 
  uploadAndAnalyzeValidation, 
  uploadAndAnalyze
);

router.post('/extract-text', 
  authenticate, 
  extractTextValidation, 
  extractText
);

router.post('/:companyId/analyze-data', 
  authenticate, 
  requireCompany, 
  analyzeExtractedDataValidation, 
  analyzeExtractedData
);

// Get documents for a company
router.get('/:companyId', 
  authenticate, 
  requireCompany,
  param('companyId').isUUID(),
  getDocuments
);

// Get single document with full data
router.get('/:companyId/:documentId', 
  authenticate, 
  requireCompany,
  param('companyId').isUUID(),
  param('documentId').isUUID(),
  getDocument
);

// Update document extracted data
router.put('/:companyId/:documentId/data', 
  authenticate, 
  requireCompany,
  param('companyId').isUUID(),
  param('documentId').isUUID(),
  body('extracted_data').isObject(),
  updateDocumentData
);

// Review (approve/reject) document
router.post('/:companyId/:documentId/review', 
  authenticate, 
  requireCompany,
  param('companyId').isUUID(),
  param('documentId').isUUID(),
  body('approved').isBoolean(),
  reviewDocument
);

// Process client-side OCR results
router.post('/:companyId/:documentId/client-ocr', 
  authenticate, 
  requireCompany,
  param('companyId').isUUID(),
  param('documentId').isUUID(),
  body('ocr_text').notEmpty(),
  body('confidence').optional().isFloat({ min: 0, max: 1 }),
  body('extracted_data').optional().isObject(),
  processClientOCR
);

// Create transaction from document (no AI required)
router.post('/:companyId/:documentId/create-transaction', 
  authenticate, 
  requireCompany,
  param('companyId').isUUID(),
  param('documentId').isUUID(),
  createTransactionFromDocument
);

export default router;