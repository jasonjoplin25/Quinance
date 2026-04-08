import { Response } from 'express';
import { validationResult } from 'express-validator';
import { AuthRequest } from '@/types';
import OCRService from '@/services/ocr.service';
import DocumentService from '@/services/document.service';
import AIAgentService from '@/services/aiAgent.service';
import knex from '@/config/database';
import logger from '@/utils/logger';

export const uploadAndAnalyze = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const companyId = req.params.companyId;
    const { 
      image_base64, 
      document_type = 'receipt',
      auto_analyze = true,
      filename = 'document.jpg',
      use_client_ocr = false
    } = req.body;
    
    if (!image_base64) {
      return res.status(400).json({ error: 'Image data required' });
    }
    
    // Remove data URL prefix if present
    const base64Data = image_base64.replace(/^data:image\/[a-z]+;base64,/, '');
    const fileSize = Buffer.from(base64Data, 'base64').length;
    
    // Create document record first
    const documentService = new DocumentService();
    const documentResult = await documentService.createDocument({
      company_id: companyId,
      filename,
      file_type: req.body.file_type || 'image/jpeg',
      file_size: fileSize,
      file_data: base64Data,
      processing_status: 'processing'
    });
    
    if (!documentResult.success) {
      return res.status(500).json({ error: documentResult.error });
    }
    
    const document = documentResult.document!;
    
    let response: any = {
      message: 'Document uploaded successfully',
      document_id: document.id,
      document_type,
      processing_status: 'processing'
    };
    
    // If client-side OCR is requested, provide instructions
    if (use_client_ocr) {
      const ocrService = new OCRService();
      const clientInstructions = ocrService.getClientSideOCRInstructions();
      response.client_ocr = clientInstructions;
      return res.json(response);
    }
    
    try {
      // Process document with server-side OCR
      const ocrService = new OCRService();
      const ocrResult = await ocrService.processDocument(base64Data, document_type);
      
      if (ocrResult.success) {
        // Update document with OCR results
        await documentService.updateDocumentOCR(document.id, {
          processing_status: 'completed',
          ocr_confidence: ocrResult.result!.confidence,
          extracted_data: ocrResult.result!.structured_data
        });
        
        response.ocr_result = ocrResult.result;
        response.processing_status = 'completed';
        
        // Auto-analyze with AI if requested and sufficient data extracted
        if (auto_analyze && ocrResult.result?.structured_data.amount && ocrResult.result?.structured_data.vendor) {
          const aiService = new AIAgentService();
          
          const analysis = {
            description: `${document_type} from ${ocrResult.result.structured_data.vendor}${ocrResult.result.structured_data.description ? ` - ${ocrResult.result.structured_data.description}` : ''}`,
            amount: ocrResult.result.structured_data.amount,
            date: ocrResult.result.structured_data.date ? new Date(ocrResult.result.structured_data.date) : new Date(),
            reference: ocrResult.result.structured_data.invoice_number,
            attachment_data: ocrResult.result.text,
            context: {
              document_type,
              vendor: ocrResult.result.structured_data.vendor,
              tax_amount: ocrResult.result.structured_data.tax_amount,
              line_items: ocrResult.result.structured_data.line_items,
              ocr_confidence: ocrResult.result.confidence
            }
          };
          
          // Get or create accounting agent
          const agentResult = await aiService.getOrCreateAccountingAgent(companyId);
          if (agentResult.success) {
            // Analyze transaction
            const aiResult = await aiService.analyzeTransaction(companyId, analysis);
            
            if (aiResult.success) {
              // Save suggestion
              const saveResult = await aiService.saveSuggestion(
                companyId,
                agentResult.agent.id,
                aiResult.suggestion!,
                analysis
              );
              
              if (saveResult.success) {
                const aiAnalysis = {
                  suggestion_id: saveResult.suggestionId,
                  suggestion: aiResult.suggestion,
                  auto_generated: true
                };
                
                response.ai_analysis = aiAnalysis;
                
                // Update document with AI analysis
                await documentService.updateDocumentAI(document.id, {
                  ai_analysis: aiAnalysis
                });
              }
            }
          }
        }
      } else {
        // Update document with failed status
        await documentService.updateDocumentOCR(document.id, {
          processing_status: 'failed'
        });
        
        response.processing_status = 'failed';
        response.error = ocrResult.error;
      }
    } catch (ocrError) {
      logger.error('OCR processing error:', ocrError);
      
      // Update document with failed status
      await documentService.updateDocumentOCR(document.id, {
        processing_status: 'failed'
      });
      
      response.processing_status = 'failed';
      response.error = 'OCR processing failed';
    }
    
    res.json(response);
  } catch (error) {
    logger.error('Error processing document:', error);
    res.status(500).json({ error: 'Failed to process document' });
  }
};

export const extractText = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { text } = req.body;
    
    const ocrService = new OCRService();
    const result = await ocrService.extractReceiptData(text);
    
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    
    res.json({
      message: 'Text processed successfully',
      extracted_data: result.data
    });
  } catch (error) {
    logger.error('Error extracting text data:', error);
    res.status(500).json({ error: 'Failed to extract text data' });
  }
};

export const analyzeExtractedData = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const companyId = req.params.companyId;
    const { extracted_data } = req.body;
    
    if (!extracted_data.amount || !extracted_data.vendor) {
      return res.status(400).json({ 
        error: 'Insufficient data for analysis. Amount and vendor are required.' 
      });
    }
    
    const aiService = new AIAgentService();
    
    const analysis = {
      description: `Expense from ${extracted_data.vendor}${extracted_data.description ? ` - ${extracted_data.description}` : ''}`,
      amount: parseFloat(extracted_data.amount),
      date: extracted_data.date ? new Date(extracted_data.date) : new Date(),
      reference: extracted_data.invoice_number || extracted_data.receipt_number,
      context: {
        vendor: extracted_data.vendor,
        tax_amount: extracted_data.tax_amount,
        line_items: extracted_data.line_items,
        manually_entered: true
      }
    };
    
    // Get or create accounting agent
    const agentResult = await aiService.getOrCreateAccountingAgent(companyId);
    if (!agentResult.success) {
      return res.status(500).json({ error: agentResult.error });
    }
    
    // Analyze transaction
    const aiResult = await aiService.analyzeTransaction(companyId, analysis);
    
    if (!aiResult.success) {
      return res.status(400).json({ error: aiResult.error });
    }
    
    // Save suggestion
    const saveResult = await aiService.saveSuggestion(
      companyId,
      agentResult.agent.id,
      aiResult.suggestion!,
      analysis
    );
    
    if (!saveResult.success) {
      return res.status(500).json({ error: saveResult.error });
    }
    
    res.json({
      message: 'Data analyzed successfully',
      suggestion_id: saveResult.suggestionId,
      suggestion: aiResult.suggestion,
      agent: {
        id: agentResult.agent.id,
        name: agentResult.agent.name
      }
    });
  } catch (error) {
    logger.error('Error analyzing extracted data:', error);
    res.status(500).json({ error: 'Failed to analyze extracted data' });
  }
};

// Get company documents
export const getDocuments = async (req: AuthRequest, res: Response) => {
  try {
    const companyId = req.params.companyId;
    const includeFileData = req.query.include_file_data === 'true';
    const documentService = new DocumentService();
    
    const result = await documentService.getCompanyDocuments(companyId, includeFileData);
    
    if (!result.success) {
      return res.status(500).json({ error: result.error });
    }
    
    res.json({
      message: 'Documents retrieved successfully',
      documents: result.documents
    });
  } catch (error) {
    logger.error('Error retrieving documents:', error);
    res.status(500).json({ error: 'Failed to retrieve documents' });
  }
};

// Get single document with file data
export const getDocument = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, documentId } = req.params;
    const documentService = new DocumentService();
    
    const result = await documentService.getDocumentById(documentId, companyId);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      message: 'Document retrieved successfully',
      document: result.document
    });
  } catch (error) {
    logger.error('Error retrieving document:', error);
    res.status(500).json({ error: 'Failed to retrieve document' });
  }
};

// Update document extracted data
export const updateDocumentData = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { companyId, documentId } = req.params;
    const { extracted_data } = req.body;
    
    const documentService = new DocumentService();
    const result = await documentService.updateExtractedData(documentId, companyId, extracted_data);
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      message: 'Document data updated successfully',
      document: result.document
    });
  } catch (error) {
    logger.error('Error updating document data:', error);
    res.status(500).json({ error: 'Failed to update document data' });
  }
};

// Approve/reject document
export const reviewDocument = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, documentId } = req.params;
    const { approved, notes } = req.body;
    
    const documentService = new DocumentService();
    const result = await documentService.reviewDocument(documentId, companyId, {
      reviewed: true,
      approved: approved === true,
      notes
    });
    
    if (!result.success) {
      return res.status(404).json({ error: result.error });
    }
    
    res.json({
      message: `Document ${approved ? 'approved' : 'rejected'} successfully`,
      document: result.document
    });
  } catch (error) {
    logger.error('Error reviewing document:', error);
    res.status(500).json({ error: 'Failed to review document' });
  }
};

// Process client-side OCR results
export const processClientOCR = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, documentId } = req.params;
    const { ocr_text, confidence, extracted_data } = req.body;
    
    if (!ocr_text) {
      return res.status(400).json({ error: 'OCR text is required' });
    }
    
    const documentService = new DocumentService();
    
    // Use the structured data extracted by client-side processing
    // No need for additional OpenAI API calls
    const structuredData = extracted_data || {
      raw_text: ocr_text,
      confidence: confidence || 0.85
    };
    
    // Update document with OCR results
    const updateResult = await documentService.updateDocumentOCR(documentId, {
      processing_status: 'completed',
      ocr_confidence: confidence || 0.85,
      extracted_data: structuredData
    });
    
    if (!updateResult.success) {
      return res.status(404).json({ error: updateResult.error });
    }
    
    res.json({
      message: 'Client OCR results processed successfully',
      document: updateResult.document,
      extracted_data: structuredData
    });
  } catch (error) {
    logger.error('Error processing client OCR:', error);
    res.status(500).json({ error: 'Failed to process client OCR results' });
  }
};

// Create transaction directly from document data
export const createTransactionFromDocument = async (req: AuthRequest, res: Response) => {
  try {
    const { companyId, documentId } = req.params;
    
    const documentService = new DocumentService();
    const documentResult = await documentService.getDocumentById(documentId, companyId);
    
    if (!documentResult.success) {
      return res.status(404).json({ error: 'Document not found' });
    }
    
    const document = documentResult.document!;
    
    // Check if transaction already exists for this document
    if (document.created_transaction_id) {
      return res.status(400).json({ 
        error: 'Transaction already exists for this document',
        transaction_id: document.created_transaction_id
      });
    }
    
    const extractedData = document.extracted_data;
    
    if (!extractedData.total_amount || !extractedData.vendor_name) {
      return res.status(400).json({ 
        error: 'Insufficient data for transaction. Vendor name and amount are required.' 
      });
    }
    
    // Generate a unique transaction number
    const timestamp = Date.now().toString().slice(-6);
    const transactionNumber = `TXN-${timestamp}`;
    
    // Create a basic expense transaction without AI
    const transactionData = {
      company_id: companyId,
      transaction_number: transactionNumber,
      transaction_date: extractedData.date ? new Date(extractedData.date) : new Date(),
      description: `${extractedData.document_type || 'Expense'} - ${extractedData.vendor_name}`,
      reference: extractedData.invoice_number || `DOC-${document.id.slice(0, 8)}`,
      total_amount: parseFloat(extractedData.total_amount.toString()),
      status: 'posted',
      type: 'journal_entry'
    };
    
    try {
      // Insert transaction into database
      const [transaction] = await knex('transactions')
        .insert(transactionData)
        .returning('*');
      
      // Create transaction entries
      // Debit: Expense account (assume general expense account)
      // Credit: Accounts Payable or Cash (assume cash for now)
      
      const entries = [
        {
          transaction_id: transaction.id,
          account_id: null, // Will need to get/create expense account
          description: transactionData.description,
          debit_amount: transactionData.total_amount,
          credit_amount: 0,
          line_number: 1
        },
        {
          transaction_id: transaction.id,
          account_id: null, // Will be set to Accounts Payable
          description: `Accrued expense - ${extractedData.vendor_name}`,
          debit_amount: 0,
          credit_amount: transactionData.total_amount,
          line_number: 2
        }
      ];
      
      // Get or create vendor first
      let vendor = await knex('vendors')
        .where({ 
          company_id: companyId, 
          name: extractedData.vendor_name 
        })
        .first();
      
      if (!vendor) {
        // Generate vendor number
        const vendorCount = await knex('vendors').where('company_id', companyId).count('* as count');
        const vendorNumber = `VEN-${String(parseInt(String(vendorCount[0].count)) + 1).padStart(4, '0')}`;
        
        [vendor] = await knex('vendors')
          .insert({
            company_id: companyId,
            vendor_number: vendorNumber,
            name: extractedData.vendor_name,
            company_name: extractedData.vendor_name,
            is_active: true
          })
          .returning('*');
      }

      // Get expense account - use existing "Other Expense" account (7100)
      let expenseAccount = await knex('accounts')
        .where({ company_id: companyId, code: '7100' })
        .first();
      
      if (!expenseAccount) {
        // Fallback - try any operating expense account
        expenseAccount = await knex('accounts')
          .whereIn('code', ['6000', '6100', '6200', '6300', '6400', '6500', '6700', '6800', '6900', '7000', '7100'])
          .where('company_id', companyId)
          .first();
      }
      
      if (!expenseAccount) {
        // Create Other Expense account if none exists
        const operatingExpenseCategory = await knex('account_categories')
          .where('code', '7000')
          .first();
          
        [expenseAccount] = await knex('accounts')
          .insert({
            company_id: companyId,
            account_category_id: operatingExpenseCategory.id,
            name: 'Other Expense',
            code: '7100',
            normal_balance: 'debit',
            is_active: true
          })
          .returning('*');
      }
      
      // Get Accounts Payable account (for accrual accounting)
      let payableAccount = await knex('accounts')
        .where({ company_id: companyId, code: '2000' })
        .first();
      
      if (!payableAccount) {
        return res.status(500).json({ 
          error: 'Accounts Payable account not found. Please set up your chart of accounts properly.' 
        });
      }
      
      // Update entries with account IDs
      entries[0].account_id = expenseAccount.id;
      entries[1].account_id = payableAccount.id;
      
      // Insert transaction entries
      await knex('transaction_entries').insert(entries);
      
      // Update document as processed
      await documentService.reviewDocument(documentId, companyId, {
        reviewed: true,
        approved: true,
        created_transaction_id: transaction.id
      });
      
      res.json({
        message: 'Transaction created successfully',
        transaction: transaction,
        entries: entries,
        vendor: vendor,
        accounts_used: {
          expense_account: expenseAccount,
          payable_account: payableAccount
        }
      });
      
    } catch (dbError) {
      logger.error('Database error creating transaction:', dbError);
      res.status(500).json({ error: 'Failed to create transaction in database' });
    }
    
  } catch (error) {
    logger.error('Error creating transaction from document:', error);
    res.status(500).json({ error: 'Failed to create transaction' });
  }
};