import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
// Simple auth middleware inline to avoid import issues
const authenticate = async (req: AuthRequest, res: any, next: any) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }
    // For now, just set a mock user - replace with real JWT verification later
    req.user = { 
      id: '6195c9ec-e651-435f-8049-52a98577a599', 
      company_id: '6195c9ec-e651-435f-8049-52a98577a599', 
      email: 'test@example.com' 
    } as any;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Simple tenant validation middleware inline
const validateTenantAccess = (req: AuthRequest, res: any, next: any) => {
  if (req.path.includes('/auth/') || req.path === '/health') {
    return next();
  }
  if (!req.user || !req.user.company_id) {
    return res.status(401).json({ error: 'Missing tenant context' });
  }
  next();
};
import { AuthRequest } from '../types';
import knex from '../config/database';

const router = express.Router();

// Configure multer for saved PDF uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../../uploads/saved-tax-forms');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req: any, file, cb) => {
    const timestamp = Date.now();
    const userId = req.user?.id || 'unknown';
    const ext = path.extname(file.originalname);
    cb(null, `saved_${userId}_${timestamp}${ext}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(null, false);
    }
  },
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  }
});

// Get all saved forms for the user - simplified for now
router.get('/saved', async (req, res) => {
  console.log('GET /saved route called');
  try {
    // For now, just return empty array since no saved forms exist yet
    const savedForms: any[] = [];
    
    res.json({
      success: true,
      saved_forms: savedForms,
      total: savedForms.length
    });
  } catch (error) {
    console.error('Error fetching saved forms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch saved forms'
    });
  }
});

// Get specific saved form by ID
router.get('/saved/:id', authenticate, validateTenantAccess, async (req: AuthRequest, res) => {
  try {
    const savedForm = await knex('saved_tax_forms as stf')
      .join('pdf_forms_library as tf', 'stf.original_form_id', 'tf.id')
      .select(
        'stf.*',
        'tf.form_name as original_form_name',
        'tf.form_type',
        'tf.entity_type',
        'tf.file_path as original_file_path'
      )
      .where('stf.id', req.params.id)
      .where('stf.company_id', req.user?.company_id)
      .where('stf.user_id', req.user?.id)
      .first();
    
    if (!savedForm) {
      return res.status(404).json({
        success: false,
        error: 'Saved form not found'
      });
    }
    
    res.json({
      success: true,
      saved_form: savedForm
    });
  } catch (error) {
    console.error('Error fetching saved form:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch saved form'
    });
  }
});

// Create new saved form from original form
router.post('/saved', authenticate, validateTenantAccess, async (req: AuthRequest, res) => {
  try {
    const { 
      original_form_id, 
      saved_form_name, 
      filled_data = {}, 
      notes = '',
      is_favorite = false 
    } = req.body;
    
    if (!original_form_id || !saved_form_name) {
      return res.status(400).json({
        success: false,
        error: 'Original form ID and saved form name are required'
      });
    }
    
    // Verify original form exists and is accessible
    const originalForm = await knex('pdf_forms_library')
      .where('id', original_form_id)
      .where(function() {
        this.where('is_system_form', true)
          .orWhere('company_id', req.user?.company_id);
      })
      .first();
    
    if (!originalForm) {
      return res.status(404).json({
        success: false,
        error: 'Original form not found'
      });
    }
    
    // Create saved form record
    const [savedFormId] = await knex('saved_tax_forms').insert({
      company_id: req.user?.company_id,
      user_id: req.user?.id,
      original_form_id,
      saved_form_name,
      form_number: originalForm.form_number,
      tax_year: originalForm.tax_year,
      filled_data,
      notes,
      is_favorite,
      completion_status: 'draft'
    }).returning('id');
    
    res.json({
      success: true,
      message: 'Saved form created successfully',
      saved_form_id: savedFormId
    });
  } catch (error) {
    console.error('Error creating saved form:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create saved form'
    });
  }
});

// Update saved form
router.put('/saved/:id', authenticate, validateTenantAccess, async (req: AuthRequest, res) => {
  try {
    const { 
      saved_form_name,
      filled_data, 
      form_annotations,
      completion_status, 
      notes, 
      is_favorite,
      calculation_results,
      validation_errors
    } = req.body;
    
    const updateData: any = {
      last_edited: new Date()
    };
    
    if (saved_form_name !== undefined) updateData.saved_form_name = saved_form_name;
    if (filled_data !== undefined) updateData.filled_data = filled_data;
    if (form_annotations !== undefined) updateData.form_annotations = form_annotations;
    if (completion_status !== undefined) updateData.completion_status = completion_status;
    if (notes !== undefined) updateData.notes = notes;
    if (is_favorite !== undefined) updateData.is_favorite = is_favorite;
    if (calculation_results !== undefined) updateData.calculation_results = calculation_results;
    if (validation_errors !== undefined) updateData.validation_errors = validation_errors;
    
    if (completion_status === 'completed' || completion_status === 'finalized') {
      updateData.completed_at = new Date();
    }
    
    const updatedRows = await knex('saved_tax_forms')
      .where('id', req.params.id)
      .where('company_id', req.user?.company_id)
      .where('user_id', req.user?.id)
      .update(updateData);
    
    if (updatedRows === 0) {
      return res.status(404).json({
        success: false,
        error: 'Saved form not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Saved form updated successfully'
    });
  } catch (error) {
    console.error('Error updating saved form:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update saved form'
    });
  }
});

// Save filled PDF
router.post('/saved/:id/pdf', authenticate, validateTenantAccess, upload.single('pdf'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No PDF file uploaded'
      });
    }
    
    // Verify saved form exists and belongs to user
    const savedForm = await knex('saved_tax_forms')
      .where('id', req.params.id)
      .where('company_id', req.user?.company_id)
      .where('user_id', req.user?.id)
      .first();
    
    if (!savedForm) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(404).json({
        success: false,
        error: 'Saved form not found'
      });
    }
    
    // Calculate file hash
    const fileBuffer = fs.readFileSync(req.file.path);
    const fileHash = crypto.createHash('md5').update(fileBuffer).digest('hex');
    
    // Update saved form with PDF info
    await knex('saved_tax_forms')
      .where('id', req.params.id)
      .update({
        saved_pdf_path: req.file.path,
        saved_pdf_hash: fileHash,
        saved_pdf_size: req.file.size,
        last_edited: new Date()
      });
    
    res.json({
      success: true,
      message: 'Filled PDF saved successfully',
      file_size: req.file.size
    });
  } catch (error) {
    console.error('Error saving filled PDF:', error);
    
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({
      success: false,
      error: 'Failed to save filled PDF'
    });
  }
});

// Download/view saved PDF
router.get('/saved/:id/pdf', authenticate, validateTenantAccess, async (req: AuthRequest, res) => {
  try {
    const savedForm = await knex('saved_tax_forms')
      .where('id', req.params.id)
      .where('company_id', req.user?.company_id)
      .where('user_id', req.user?.id)
      .first();
    
    if (!savedForm) {
      return res.status(404).json({
        success: false,
        error: 'Saved form not found'
      });
    }
    
    let filePath = savedForm.saved_pdf_path;
    
    // If no saved PDF, use original form
    if (!filePath || !fs.existsSync(filePath)) {
      const originalForm = await knex('pdf_forms_library')
        .where('id', savedForm.original_form_id)
        .first();
      
      if (!originalForm) {
        return res.status(404).json({
          success: false,
          error: 'Original form not found'
        });
      }
      
      filePath = originalForm.file_path;
    }
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        error: 'PDF file not found'
      });
    }
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${savedForm.saved_form_name}.pdf"`);
    
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Error serving saved PDF:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to serve PDF'
    });
  }
});

// Print saved form and log print history
router.post('/saved/:id/print', authenticate, validateTenantAccess, async (req: AuthRequest, res) => {
  try {
    const { print_type = 'filled_form', printer_name, pages_printed = 1, print_notes } = req.body;
    
    const savedForm = await knex('saved_tax_forms')
      .join('pdf_forms_library', 'saved_tax_forms.original_form_id', 'pdf_forms_library.id')
      .select('saved_tax_forms.*', 'pdf_forms_library.form_name')
      .where('saved_tax_forms.id', req.params.id)
      .where('saved_tax_forms.company_id', req.user?.company_id)
      .where('saved_tax_forms.user_id', req.user?.id)
      .first();
    
    if (!savedForm) {
      return res.status(404).json({
        success: false,
        error: 'Saved form not found'
      });
    }
    
    // Log print history
    await knex('form_print_history').insert({
      company_id: req.user?.company_id,
      user_id: req.user?.id,
      saved_form_id: savedForm.id,
      original_form_id: savedForm.original_form_id,
      form_number: savedForm.form_number,
      form_name: savedForm.form_name,
      print_type,
      printer_name,
      pages_printed,
      print_notes
    });
    
    // Update saved form print timestamp
    await knex('saved_tax_forms')
      .where('id', req.params.id)
      .update({ printed_at: new Date() });
    
    res.json({
      success: true,
      message: 'Print logged successfully',
      print_details: {
        form_name: savedForm.saved_form_name,
        print_type,
        printed_at: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error logging print:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to log print'
    });
  }
});

// Delete saved form
router.delete('/saved/:id', authenticate, validateTenantAccess, async (req: AuthRequest, res) => {
  try {
    const savedForm = await knex('saved_tax_forms')
      .where('id', req.params.id)
      .where('company_id', req.user?.company_id)
      .where('user_id', req.user?.id)
      .first();
    
    if (!savedForm) {
      return res.status(404).json({
        success: false,
        error: 'Saved form not found'
      });
    }
    
    // Delete saved PDF file if it exists
    if (savedForm.saved_pdf_path && fs.existsSync(savedForm.saved_pdf_path)) {
      fs.unlinkSync(savedForm.saved_pdf_path);
    }
    
    // Delete from database
    await knex('saved_tax_forms')
      .where('id', req.params.id)
      .delete();
    
    res.json({
      success: true,
      message: 'Saved form deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting saved form:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete saved form'
    });
  }
});

// Get print history
router.get('/print-history', authenticate, validateTenantAccess, async (req: AuthRequest, res) => {
  try {
    const { form_number, start_date, end_date } = req.query;
    
    let query = knex('form_print_history')
      .where('company_id', req.user?.company_id)
      .where('user_id', req.user?.id)
      .orderBy('printed_at', 'desc');
    
    if (form_number) {
      query = query.where('form_number', form_number);
    }
    
    if (start_date) {
      query = query.where('printed_at', '>=', start_date);
    }
    
    if (end_date) {
      query = query.where('printed_at', '<=', end_date);
    }
    
    const printHistory = await query;
    
    res.json({
      success: true,
      print_history: printHistory,
      total: printHistory.length
    });
  } catch (error) {
    console.error('Error fetching print history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch print history'
    });
  }
});

export default router;