import { Response } from 'express';
import { validationResult } from 'express-validator';
import { AuthRequest } from '@/types';
import PortfolioService from '@/services/portfolio.service';
import logger from '@/utils/logger';

// Extend AuthRequest to include file from multer
interface AuthRequestWithFile extends AuthRequest {
  file?: Express.Multer.File;
}

export const getPortfolios = async (req: AuthRequest, res: Response) => {
  try {
    const companyId = req.params.companyId;
    
    const result = await PortfolioService.getPortfolios(companyId);
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.json({
      portfolios: result.portfolios
    });
  } catch (error) {
    logger.error('Error in getPortfolios:', error);
    res.status(500).json({ error: 'Failed to fetch portfolios' });
  }
};

export const getPortfolio = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, portfolioId } = req.params;
    
    const result = await PortfolioService.getPortfolio(portfolioId, companyId);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      portfolio: result.portfolio
    });
  } catch (error) {
    logger.error('Error in getPortfolio:', error);
    res.status(500).json({ error: 'Failed to fetch portfolio' });
  }
};

export const createPortfolio = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const companyId = req.params.companyId;
    
    const result = await PortfolioService.createPortfolio({
      company_id: companyId,
      ...req.body
    });
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.status(201).json({
      message: 'Portfolio created successfully',
      portfolio: result.portfolio
    });
  } catch (error) {
    logger.error('Error in createPortfolio:', error);
    res.status(500).json({ error: 'Failed to create portfolio' });
  }
};

export const updatePortfolio = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { companyId, portfolioId } = req.params;
    
    const result = await PortfolioService.updatePortfolio(portfolioId, companyId, req.body);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      message: 'Portfolio updated successfully',
      portfolio: result.portfolio
    });
  } catch (error) {
    logger.error('Error in updatePortfolio:', error);
    res.status(500).json({ error: 'Failed to update portfolio' });
  }
};

export const deletePortfolio = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, portfolioId } = req.params;
    
    const result = await PortfolioService.deletePortfolio(portfolioId, companyId);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      message: 'Portfolio deleted successfully'
    });
  } catch (error) {
    logger.error('Error in deletePortfolio:', error);
    res.status(500).json({ error: 'Failed to delete portfolio' });
  }
};

// Asset management endpoints
export const getPortfolioAssets = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, portfolioId } = req.params;
    
    const result = await PortfolioService.getPortfolioAssets(portfolioId, companyId);
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.json({
      assets: result.assets
    });
  } catch (error) {
    logger.error('Error in getPortfolioAssets:', error);
    res.status(500).json({ error: 'Failed to fetch portfolio assets' });
  }
};

export const createAsset = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { companyId, portfolioId } = req.params;
    const userId = req.user?.id;
    
    const result = await PortfolioService.createAsset({
      portfolio_id: portfolioId,
      ...req.body
    }, userId);
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.status(201).json({
      message: 'Asset added successfully',
      asset: result.asset,
      transaction: result.transaction
    });
  } catch (error) {
    logger.error('Error in createAsset:', error);
    res.status(500).json({ error: 'Failed to create asset' });
  }
};

export const updateAsset = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { companyId, portfolioId, assetId } = req.params;
    
    const result = await PortfolioService.updateAsset(assetId, portfolioId, req.body);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      message: 'Asset updated successfully',
      asset: result.asset
    });
  } catch (error) {
    logger.error('Error in updateAsset:', error);
    res.status(500).json({ error: 'Failed to update asset' });
  }
};

export const deleteAsset = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, portfolioId, assetId } = req.params;
    
    const result = await PortfolioService.deleteAsset(assetId, portfolioId);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      message: 'Asset removed successfully'
    });
  } catch (error) {
    logger.error('Error in deleteAsset:', error);
    res.status(500).json({ error: 'Failed to delete asset' });
  }
};

// Utility endpoints
export const getAssetCategories = async (req: AuthRequest, res: Response) => {
  try {
    const result = await PortfolioService.getAssetCategories();
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.json({
      categories: result.categories
    });
  } catch (error) {
    logger.error('Error in getAssetCategories:', error);
    res.status(500).json({ error: 'Failed to fetch asset categories' });
  }
};

export const getPortfolioPerformance = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, portfolioId } = req.params;
    
    const result = await PortfolioService.getPortfolioPerformance(portfolioId, companyId);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      performance: result.performance
    });
  } catch (error) {
    logger.error('Error in getPortfolioPerformance:', error);
    res.status(500).json({ error: 'Failed to fetch portfolio performance' });
  }
};

// Document management endpoints
export const getAssetDocuments = async (req: AuthRequest, res: Response) => {
  try {
    const { assetId } = req.params;
    
    const result = await PortfolioService.getAssetDocuments(assetId);
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.json({
      documents: result.documents
    });
  } catch (error) {
    logger.error('Error in getAssetDocuments:', error);
    res.status(500).json({ error: 'Failed to fetch asset documents' });
  }
};

export const uploadAssetDocument = async (req: AuthRequestWithFile, res: Response) => {
  try {
    logger.info('Document upload request received', { 
      assetId: req.params.assetId,
      userId: req.user?.id,
      hasFile: !!req.file,
      body: req.body 
    });

    const { assetId } = req.params;
    const userId = req.user?.id;
    
    if (!req.file) {
      logger.error('No file provided in upload request');
      return res.status(400).json({ error: 'No file provided' });
    }
    
    const file = req.file;
    const { document_type, title, description } = req.body;
    
    logger.info('File details', {
      filename: file.filename,
      originalname: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
      path: file.path
    });
    
    // Create document record
    const result = await PortfolioService.createDocument({
      asset_id: assetId,
      document_type: document_type || 'other',
      title: title || file.originalname,
      description,
      file_name: file.filename, // Use the actual saved filename, not originalname
      file_path: file.path,
      mime_type: file.mimetype,
      file_size: file.size,
      uploaded_by: userId
    });
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.status(201).json({
      message: 'Document uploaded successfully',
      document: result.document
    });
  } catch (error) {
    logger.error('Error in uploadAssetDocument:', error);
    res.status(500).json({ error: 'Failed to upload document' });
  }
};

export const processAssetDocumentOCR = async (req: AuthRequest, res: Response) => {
  try {
    const { documentId } = req.params;
    const { raw_text, extracted_data, metadata } = req.body;
    
    const result = await PortfolioService.processDocumentOCR(documentId, {
      raw_text,
      extracted_data,
      metadata
    });
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.json({
      message: 'Document OCR processed successfully',
      document: result.document
    });
  } catch (error) {
    logger.error('Error in processAssetDocumentOCR:', error);
    res.status(500).json({ error: 'Failed to process document OCR' });
  }
};

export const updateAssetDocument = async (req: AuthRequest, res: Response) => {
  try {
    const { documentId } = req.params;
    
    const result = await PortfolioService.updateDocument(documentId, req.body);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      message: 'Document updated successfully',
      document: result.document
    });
  } catch (error) {
    logger.error('Error in updateAssetDocument:', error);
    res.status(500).json({ error: 'Failed to update document' });
  }
};

export const deleteAssetDocument = async (req: AuthRequest, res: Response) => {
  try {
    const { documentId } = req.params;
    
    const result = await PortfolioService.deleteDocument(documentId);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      message: 'Document deleted successfully'
    });
  } catch (error) {
    logger.error('Error in deleteAssetDocument:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
};