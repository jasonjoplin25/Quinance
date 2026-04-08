import knex from '@/config/database';
import logger from '@/utils/logger';

export interface Document {
  id: string;
  company_id: string;
  filename: string;
  file_type: string;
  file_size: number;
  file_path?: string;
  file_data?: string;
  processing_status: 'uploaded' | 'processing' | 'completed' | 'failed';
  ocr_confidence: number;
  extracted_data: any;
  ai_analysis?: any;
  reviewed: boolean;
  approved: boolean;
  created_transaction_id?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export class DocumentService {
  
  // Create a new document record
  async createDocument(documentData: {
    company_id: string;
    filename: string;
    file_type: string;
    file_size: number;
    file_data?: string;
    processing_status?: 'uploaded' | 'processing' | 'completed' | 'failed';
  }): Promise<{ success: boolean; document?: Document; error?: string }> {
    try {
      const [document] = await knex('documents')
        .insert({
          company_id: documentData.company_id,
          filename: documentData.filename,
          file_type: documentData.file_type,
          file_size: documentData.file_size,
          file_data: documentData.file_data,
          processing_status: documentData.processing_status || 'uploaded'
        })
        .returning('*');

      return { success: true, document };
    } catch (error) {
      logger.error('Error creating document:', error);
      return { success: false, error: 'Failed to create document' };
    }
  }

  // Update document with OCR results
  async updateDocumentOCR(documentId: string, ocrData: {
    processing_status: 'processing' | 'completed' | 'failed';
    ocr_confidence?: number;
    extracted_data?: any;
  }): Promise<{ success: boolean; document?: Document; error?: string }> {
    try {
      const [document] = await knex('documents')
        .where('id', documentId)
        .update({
          processing_status: ocrData.processing_status,
          ocr_confidence: ocrData.ocr_confidence,
          extracted_data: ocrData.extracted_data,
          updated_at: knex.fn.now()
        })
        .returning('*');

      if (!document) {
        return { success: false, error: 'Document not found' };
      }

      return { success: true, document };
    } catch (error) {
      logger.error('Error updating document OCR:', error);
      return { success: false, error: 'Failed to update document' };
    }
  }

  // Update document with AI analysis
  async updateDocumentAI(documentId: string, aiData: {
    ai_analysis: any;
  }): Promise<{ success: boolean; document?: Document; error?: string }> {
    try {
      const [document] = await knex('documents')
        .where('id', documentId)
        .update({
          ai_analysis: aiData.ai_analysis,
          updated_at: knex.fn.now()
        })
        .returning('*');

      if (!document) {
        return { success: false, error: 'Document not found' };
      }

      return { success: true, document };
    } catch (error) {
      logger.error('Error updating document AI analysis:', error);
      return { success: false, error: 'Failed to update document' };
    }
  }

  // Get documents for a company
  async getCompanyDocuments(companyId: string, includeFileData: boolean = false): Promise<{ success: boolean; documents?: Document[]; error?: string }> {
    try {
      let query = knex('documents')
        .where('company_id', companyId)
        .orderBy('created_at', 'desc');

      if (!includeFileData) {
        // Exclude file_data for list view to improve performance
        query = query.select([
          'id', 'company_id', 'filename', 'file_type', 'file_size', 'file_path',
          'processing_status', 'ocr_confidence', 'extracted_data', 'ai_analysis',
          'reviewed', 'approved', 'created_transaction_id', 'notes', 'created_at', 'updated_at'
        ]);
      }

      const documents = await query;

      return { success: true, documents };
    } catch (error) {
      logger.error('Error fetching company documents:', error);
      return { success: false, error: 'Failed to fetch documents' };
    }
  }

  // Get document by ID
  async getDocumentById(documentId: string, companyId: string): Promise<{ success: boolean; document?: Document; error?: string }> {
    try {
      const document = await knex('documents')
        .where({ id: documentId, company_id: companyId })
        .first();

      if (!document) {
        return { success: false, error: 'Document not found' };
      }

      return { success: true, document };
    } catch (error) {
      logger.error('Error fetching document:', error);
      return { success: false, error: 'Failed to fetch document' };
    }
  }

  // Mark document as reviewed
  async reviewDocument(documentId: string, companyId: string, data: {
    reviewed: boolean;
    approved: boolean;
    notes?: string;
    created_transaction_id?: string;
  }): Promise<{ success: boolean; document?: Document; error?: string }> {
    try {
      const [document] = await knex('documents')
        .where({ id: documentId, company_id: companyId })
        .update({
          reviewed: data.reviewed,
          approved: data.approved,
          notes: data.notes,
          created_transaction_id: data.created_transaction_id,
          updated_at: knex.fn.now()
        })
        .returning('*');

      if (!document) {
        return { success: false, error: 'Document not found' };
      }

      return { success: true, document };
    } catch (error) {
      logger.error('Error reviewing document:', error);
      return { success: false, error: 'Failed to review document' };
    }
  }

  // Update document extracted data
  async updateExtractedData(documentId: string, companyId: string, extractedData: any): Promise<{ success: boolean; document?: Document; error?: string }> {
    try {
      const [document] = await knex('documents')
        .where({ id: documentId, company_id: companyId })
        .update({
          extracted_data: extractedData,
          reviewed: true,
          updated_at: knex.fn.now()
        })
        .returning('*');

      if (!document) {
        return { success: false, error: 'Document not found' };
      }

      return { success: true, document };
    } catch (error) {
      logger.error('Error updating extracted data:', error);
      return { success: false, error: 'Failed to update extracted data' };
    }
  }

  // Delete document
  async deleteDocument(documentId: string, companyId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const deletedRows = await knex('documents')
        .where({ id: documentId, company_id: companyId })
        .del();

      if (deletedRows === 0) {
        return { success: false, error: 'Document not found' };
      }

      return { success: true };
    } catch (error) {
      logger.error('Error deleting document:', error);
      return { success: false, error: 'Failed to delete document' };
    }
  }

  // Get statistics for company documents
  async getDocumentStats(companyId: string): Promise<{ success: boolean; stats?: any; error?: string }> {
    try {
      const [result] = await knex('documents')
        .where('company_id', companyId)
        .select(
          knex.raw('COUNT(*) as total_documents'),
          knex.raw('COUNT(*) FILTER (WHERE processing_status = \'completed\' AND reviewed = false) as pending_review'),
          knex.raw('COUNT(*) FILTER (WHERE reviewed = true AND approved = true) as approved'),
          knex.raw('COUNT(*) FILTER (WHERE processing_status = \'failed\') as failed'),
          knex.raw('AVG(ocr_confidence) FILTER (WHERE ocr_confidence > 0) as avg_confidence')
        );

      return { success: true, stats: result };
    } catch (error) {
      logger.error('Error getting document stats:', error);
      return { success: false, error: 'Failed to get document stats' };
    }
  }
}

export default DocumentService;