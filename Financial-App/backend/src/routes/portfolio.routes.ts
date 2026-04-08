import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  getPortfolios,
  getPortfolio,
  createPortfolio,
  updatePortfolio,
  deletePortfolio,
  getPortfolioAssets,
  createAsset,
  updateAsset,
  deleteAsset,
  getAssetCategories,
  getPortfolioPerformance,
  getAssetDocuments,
  uploadAssetDocument,
  processAssetDocumentOCR,
  updateAssetDocument,
  deleteAssetDocument
} from '@/controllers/portfolio.controller';
import { authenticate, requireCompany } from '@/middleware/auth';
import multer from 'multer';
import path from 'path';

const router = Router();

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/asset-documents/')
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname))
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: function (req, file, cb) {
    // Accept images and PDFs
    const allowedTypes = /jpeg|jpg|png|gif|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images (JPEG, JPG, PNG, GIF) and PDF files are allowed'));
    }
  }
});

// Validation rules
const portfolioValidation = [
  body('name').notEmpty().trim().withMessage('Portfolio name is required'),
  body('description').optional().trim(),
  body('portfolio_type').optional().isIn(['personal', 'business', 'investment', 'retirement']),
  body('is_default').optional().isBoolean(),
  body('settings').optional().isObject()
];

const portfolioUpdateValidation = [
  body('name').optional().notEmpty().trim().withMessage('Portfolio name cannot be empty'),
  body('description').optional().trim(),
  body('portfolio_type').optional().isIn(['personal', 'business', 'investment', 'retirement']),
  body('is_default').optional().isBoolean(),
  body('settings').optional().isObject()
];

const assetValidation = [
  body('category_id').isUUID().withMessage('Valid category ID is required'),
  body('name').notEmpty().trim().withMessage('Asset name is required'),
  body('symbol').optional().trim(),
  body('description').optional().trim(),
  body('quantity').isFloat({ min: 0 }).withMessage('Quantity must be a positive number'),
  body('current_price').isFloat({ min: 0 }).withMessage('Current price must be a positive number'),
  body('cost_basis').optional().isFloat({ min: 0 }).withMessage('Cost basis must be a positive number'),
  body('asset_type').notEmpty().trim().withMessage('Asset type is required'),
  body('purchase_date').optional().isISO8601().withMessage('Purchase date must be valid'),
  body('purchase_price').optional().isFloat({ min: 0 }).withMessage('Purchase price must be a positive number'),
  body('location').optional().trim(),
  body('condition').optional().trim(),
  body('notes').optional().trim(),
  body('external_id').optional().trim(),
  body('exchange').optional().trim(),
  body('currency').optional().isLength({ min: 3, max: 3 }).withMessage('Currency must be 3 characters'),
  body('metadata').optional().isObject()
];

const assetUpdateValidation = [
  body('category_id').optional().isUUID().withMessage('Valid category ID is required'),
  body('name').optional().notEmpty().trim().withMessage('Asset name cannot be empty'),
  body('symbol').optional().trim(),
  body('description').optional().trim(),
  body('quantity').optional().isFloat({ min: 0 }).withMessage('Quantity must be a positive number'),
  body('current_price').optional().isFloat({ min: 0 }).withMessage('Current price must be a positive number'),
  body('cost_basis').optional().isFloat({ min: 0 }).withMessage('Cost basis must be a positive number'),
  body('asset_type').optional().notEmpty().trim().withMessage('Asset type cannot be empty'),
  body('purchase_date').optional().isISO8601().withMessage('Purchase date must be valid'),
  body('purchase_price').optional().isFloat({ min: 0 }).withMessage('Purchase price must be a positive number'),
  body('location').optional().trim(),
  body('condition').optional().trim(),
  body('notes').optional().trim(),
  body('external_id').optional().trim(),
  body('exchange').optional().trim(),
  body('currency').optional().isLength({ min: 3, max: 3 }).withMessage('Currency must be 3 characters'),
  body('metadata').optional().isObject()
];

const paramValidation = [
  param('companyId').isUUID().withMessage('Valid company ID is required'),
  param('portfolioId').optional().isUUID().withMessage('Valid portfolio ID is required'),
  param('assetId').optional().isUUID().withMessage('Valid asset ID is required'),
  param('documentId').optional().isUUID().withMessage('Valid document ID is required')
];

const documentValidation = [
  body('document_type').optional().isIn(['purchase_receipt', 'insurance', 'appraisal', 'warranty', 'manual', 'deed', 'title', 'report', 'file', 'award', 'other']),
  body('title').optional().trim(),
  body('description').optional().trim()
];

const ocrValidation = [
  body('raw_text').notEmpty().withMessage('Raw text is required'),
  body('extracted_data').optional().isObject(),
  body('metadata').optional().isObject()
];

// Portfolio routes
router.get('/:companyId/portfolios', 
  authenticate, 
  requireCompany, 
  paramValidation,
  getPortfolios
);

router.get('/:companyId/portfolios/:portfolioId', 
  authenticate, 
  requireCompany, 
  paramValidation,
  getPortfolio
);

router.post('/:companyId/portfolios', 
  authenticate, 
  requireCompany, 
  paramValidation,
  portfolioValidation,
  createPortfolio
);

router.put('/:companyId/portfolios/:portfolioId', 
  authenticate, 
  requireCompany, 
  paramValidation,
  portfolioUpdateValidation,
  updatePortfolio
);

router.delete('/:companyId/portfolios/:portfolioId', 
  authenticate, 
  requireCompany, 
  paramValidation,
  deletePortfolio
);

// Asset routes
router.get('/:companyId/portfolios/:portfolioId/assets', 
  authenticate, 
  requireCompany, 
  paramValidation,
  getPortfolioAssets
);

router.post('/:companyId/portfolios/:portfolioId/assets', 
  authenticate, 
  requireCompany, 
  paramValidation,
  assetValidation,
  createAsset
);

router.put('/:companyId/portfolios/:portfolioId/assets/:assetId', 
  authenticate, 
  requireCompany, 
  paramValidation,
  assetUpdateValidation,
  updateAsset
);

router.delete('/:companyId/portfolios/:portfolioId/assets/:assetId', 
  authenticate, 
  requireCompany, 
  paramValidation,
  deleteAsset
);

// Performance and analytics routes
router.get('/:companyId/portfolios/:portfolioId/performance', 
  authenticate, 
  requireCompany, 
  paramValidation,
  getPortfolioPerformance
);

// Utility routes
router.get('/asset-categories', 
  authenticate,
  getAssetCategories
);

// Document management routes
router.get('/assets/:assetId/documents',
  authenticate,
  paramValidation,
  getAssetDocuments
);

router.post('/assets/:assetId/documents',
  authenticate,
  upload.single('document'),
  paramValidation,
  documentValidation,
  uploadAssetDocument
);

router.put('/documents/:documentId',
  authenticate,
  paramValidation,
  documentValidation,
  updateAssetDocument
);

router.delete('/documents/:documentId',
  authenticate,
  paramValidation,
  deleteAssetDocument
);

router.post('/documents/:documentId/process-ocr',
  authenticate,
  paramValidation,
  ocrValidation,
  processAssetDocumentOCR
);

export default router;