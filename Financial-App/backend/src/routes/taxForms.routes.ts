import express, { Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { authenticate } from '../middleware/auth';
import { AuthRequest } from '../types';
import knex from '../config/database';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../../uploads/tax-forms');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    cb(null, `upload_${timestamp}${ext}`);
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

// Get all available tax forms - working version based on debug route
router.get('/forms-library', authenticate, async (req: AuthRequest, res) => {
  console.log('GET /forms route called');
  try {
    const { form_type, entity_type, tax_year } = req.query;
    console.log('Query params:', { form_type, entity_type, tax_year });
    
    let query = knex('pdf_forms_library')
      .select(
        'id',
        'form_number',
        'form_name',
        'tax_year',
        'description',
        'form_type',
        'entity_type',
        'is_system_form',
        'file_name',
        'file_size',
        'is_fillable',
        'uploaded_at'
      )
      .where('is_active', true)
      .where(function() {
        this.where('is_system_form', true)
          .orWhere('company_id', req.user?.company_id);
      })
      .orderBy('form_number')
      .orderBy('tax_year', 'desc');
    
    // Apply filters
    if (form_type) {
      query = query.where('form_type', form_type);
    }
    
    if (entity_type) {
      query = query.where('entity_type', entity_type);
    }
    
    if (tax_year) {
      query = query.where('tax_year', tax_year);
    }
    
    console.log('About to execute query...');
    const forms = await query;
    console.log('Query executed. Found forms:', forms.length);
    
    res.json({
      success: true,
      forms,
      total: forms.length
    });
  } catch (error) {
    console.error('Error fetching tax forms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch tax forms'
    });
  }
});

// Get specific form by ID
router.get('/forms/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const form = await knex('pdf_forms_library')
      .where('id', req.params.id)
      .where(function() {
        this.where('is_system_form', true)
          .orWhere('company_id', req.user?.company_id);
      })
      .first();
    
    if (!form) {
      return res.status(404).json({
        success: false,
        error: 'Tax form not found'
      });
    }
    
    res.json({
      success: true,
      form
    });
  } catch (error) {
    console.error('Error fetching tax form:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch tax form'
    });
  }
});

// Download/view form PDF
router.get('/forms-library/:id/pdf', async (req, res) => {
  console.log('PDF route called for ID:', req.params.id);
  console.log('Request headers:', req.headers);
  try {
    const form = await knex('pdf_forms_library')
      .where('id', req.params.id)
      .where('is_system_form', true)
      .first();
    
    if (!form) {
      console.log('Form not found for ID:', req.params.id);
      return res.status(404).json({
        success: false,
        error: 'Tax form not found'
      });
    }
    
    const filePath = form.file_path;
    console.log('Form found:', form.form_name);
    console.log('File path:', filePath);
    console.log('File exists:', fs.existsSync(filePath));
    
    if (!fs.existsSync(filePath)) {
      console.log('File does not exist at path:', filePath);
      return res.status(404).json({
        success: false,
        error: 'PDF file not found'
      });
    }
    
    // Add explicit CORS headers for PDF serving
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${form.file_name}"`);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    
    console.log('Serving PDF file:', form.file_name);
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Error serving PDF:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to serve PDF'
    });
  }
});

// Upload new tax form
router.post('/forms/upload', authenticate, upload.single('pdf'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No PDF file uploaded'
      });
    }
    
    const {
      form_number,
      form_name,
      tax_year,
      description,
      form_type = 'form',
      entity_type = 'general'
    } = req.body;
    
    if (!form_number || !form_name || !tax_year) {
      return res.status(400).json({
        success: false,
        error: 'Form number, name, and tax year are required'
      });
    }
    
    // Calculate file hash
    const fileBuffer = fs.readFileSync(req.file.path);
    const fileHash = crypto.createHash('md5').update(fileBuffer).digest('hex');
    
    // Check for duplicates in pdf_forms_library
    const existingForm = await knex('pdf_forms_library')
      .where('file_hash', fileHash)
      .where(function() {
        this.where('company_id', req.user?.company_id)
          .orWhere('is_system_form', true);
      })
      .first();
    
    if (existingForm) {
      // Remove uploaded file
      fs.unlinkSync(req.file.path);
      
      return res.status(409).json({
        success: false,
        error: 'This form has already been uploaded'
      });
    }
    
    // Insert form record
    const [result] = await knex('pdf_forms_library').insert({
      company_id: req.user?.company_id,
      form_number: form_number.toUpperCase(),
      form_name,
      tax_year,
      description,
      form_type,
      entity_type,
      is_system_form: false,
      file_name: req.file.originalname,
      file_path: req.file.path,
      file_hash: fileHash,
      file_size: req.file.size,
      mime_type: req.file.mimetype,
      is_fillable: false, // Will be analyzed later
      is_active: true
    }).returning('id');
    
    res.json({
      success: true,
      message: 'Tax form uploaded successfully',
      form_id: result.id
    });
  } catch (error) {
    console.error('Error uploading tax form:', error);
    
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({
      success: false,
      error: 'Failed to upload tax form'
    });
  }
});

// Get user's saved form instances
router.get('/user-forms', authenticate, async (req: AuthRequest, res) => {
  try {
    const userForms = await knex('user_tax_forms as utf')
      .join('pdf_forms_library as tf', 'utf.pdf_form_id', 'tf.id')
      .select(
        'utf.id as instance_id',
        'utf.form_instance_name',
        'utf.status',
        'utf.last_modified',
        'utf.completed_at',
        'utf.is_favorite',
        'tf.id as form_id',
        'tf.form_number',
        'tf.form_name',
        'tf.tax_year',
        'tf.form_type'
      )
      .where('utf.company_id', req.user?.company_id)
      .where('utf.user_id', req.user?.id)
      .orderBy('utf.last_modified', 'desc');
    
    res.json({
      success: true,
      user_forms: userForms
    });
  } catch (error) {
    console.error('Error fetching user forms:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user forms'
    });
  }
});

// Get specific user form instance data
router.get('/user-forms/:instanceId/data', authenticate, async (req: AuthRequest, res) => {
  try {
    console.log('=== GET FORM DATA REQUEST ===');
    console.log('Instance ID:', req.params.instanceId);
    console.log('User ID:', req.user?.id);
    console.log('Company ID:', req.user?.company_id);
    
    const formInstance = await knex('user_tax_forms as utf')
      .join('pdf_forms_library as tf', 'utf.pdf_form_id', 'tf.id')
      .select(
        'utf.id as instance_id',
        'utf.form_instance_name',
        'utf.filled_data',
        'utf.calculations',
        'utf.ai_suggestions',
        'utf.status',
        'utf.notes',
        'utf.is_favorite',
        'utf.last_modified',
        'utf.completed_at',
        'tf.id as form_id',
        'tf.form_number',
        'tf.form_name',
        'tf.tax_year',
        'tf.form_type',
        'tf.file_path'
      )
      .where('utf.id', req.params.instanceId)
      .where('utf.company_id', req.user?.company_id)
      .where('utf.user_id', req.user?.id)
      .first();
    
    if (!formInstance) {
      console.log('Form instance not found for ID:', req.params.instanceId);
      return res.status(404).json({
        success: false,
        error: 'Form instance not found or access denied'
      });
    }
    
    console.log('Found form instance:', formInstance.form_instance_name);
    console.log('Filled data:', JSON.stringify(formInstance.filled_data, null, 2));
    
    res.json({
      success: true,
      form_instance: formInstance
    });
  } catch (error) {
    console.error('Error fetching form instance data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch form instance data'
    });
  }
});

// Create new form instance
router.post('/user-forms', authenticate, async (req: AuthRequest, res) => {
  try {
    const { pdf_form_id, form_instance_name } = req.body;
    
    if (!pdf_form_id) {
      return res.status(400).json({
        success: false,
        error: 'Tax form ID is required'
      });
    }
    
    // Verify form exists and is accessible
    const form = await knex('pdf_forms_library')
      .where('id', pdf_form_id)
      .where(function() {
        this.where('is_system_form', true)
          .orWhere('company_id', req.user?.company_id);
      })
      .first();
    
    if (!form) {
      return res.status(404).json({
        success: false,
        error: 'Tax form not found'
      });
    }
    
    // Create user form instance
    const [result] = await knex('user_tax_forms').insert({
      company_id: req.user?.company_id,
      user_id: req.user?.id,
      pdf_form_id,
      form_instance_name: form_instance_name || `${form.form_name} - ${new Date().toLocaleDateString()}`,
      filled_data: {},
      calculations: {},
      ai_suggestions: {},
      status: 'draft',
      notes: '',
      is_favorite: false
    }).returning('id');
    
    res.json({
      success: true,
      message: 'Form instance created successfully',
      instance_id: result.id
    });
  } catch (error) {
    console.error('Error creating form instance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create form instance'
    });
  }
});

// Update form instance data
router.put('/user-forms/:instanceId', authenticate, async (req: AuthRequest, res) => {
  try {
    console.log('=== FORM SAVE REQUEST ===');
    console.log('Instance ID:', req.params.instanceId);
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    console.log('User ID:', req.user?.id);
    console.log('Company ID:', req.user?.company_id);
    
    const { filled_data, calculations, ai_suggestions, status, notes, is_favorite } = req.body;
    
    const updateData: any = {
      last_modified: new Date()
    };
    
    if (filled_data !== undefined) updateData.filled_data = filled_data;
    if (calculations !== undefined) updateData.calculations = calculations;
    if (ai_suggestions !== undefined) updateData.ai_suggestions = ai_suggestions;
    if (status !== undefined) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes;
    if (is_favorite !== undefined) updateData.is_favorite = is_favorite;
    
    if (status === 'completed') {
      updateData.completed_at = new Date();
    }
    
    console.log('Update data:', JSON.stringify(updateData, null, 2));
    
    const result = await knex('user_tax_forms')
      .where('id', req.params.instanceId)
      .where('company_id', req.user?.company_id)
      .where('user_id', req.user?.id)
      .update(updateData);
    
    console.log('Database update result:', result);
    
    // Fetch the updated record to verify
    const updatedRecord = await knex('user_tax_forms')
      .where('id', req.params.instanceId)
      .first();
    console.log('Updated record filled_data:', updatedRecord?.filled_data);
    
    res.json({
      success: true,
      message: 'Form instance updated successfully'
    });
  } catch (error) {
    console.error('Error updating form instance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update form instance'
    });
  }
});

// Update form metadata in library
router.put('/forms-library/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const {
      form_number,
      form_name,
      tax_year,
      description,
      form_type,
      entity_type
    } = req.body;

    if (!form_number || !form_name || !tax_year) {
      return res.status(400).json({
        success: false,
        error: 'Form number, name, and tax year are required'
      });
    }

    // Verify form exists and user has access (either system form or user's own form)
    const form = await knex('pdf_forms_library')
      .where('id', id)
      .where(function() {
        this.where('is_system_form', true)
          .orWhere('company_id', req.user?.company_id);
      })
      .first();

    if (!form) {
      return res.status(404).json({
        success: false,
        error: 'Form not found or access denied'
      });
    }

    // Allow editing both system and user forms metadata
    // Update form metadata
    const updateData = {
      form_number: form_number.toUpperCase(),
      form_name,
      tax_year,
      description,
      form_type,
      entity_type,
      updated_at: new Date()
    };

    await knex('pdf_forms_library')
      .where('id', id)
      .update(updateData);

    res.json({
      success: true,
      message: 'Form updated successfully'
    });
  } catch (error) {
    console.error('Error updating form:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update form'
    });
  }
});

// Delete form instance
router.delete('/user-forms/:instanceId', authenticate, async (req: AuthRequest, res) => {
  try {
    const { instanceId } = req.params;
    
    // Verify the form instance belongs to the user
    const formInstance = await knex('user_tax_forms')
      .where('id', instanceId)
      .where('company_id', req.user?.company_id)
      .where('user_id', req.user?.id)
      .first();
    
    if (!formInstance) {
      return res.status(404).json({
        success: false,
        error: 'Form instance not found or access denied'
      });
    }
    
    // Delete the form instance
    await knex('user_tax_forms')
      .where('id', instanceId)
      .where('company_id', req.user?.company_id)
      .where('user_id', req.user?.id)
      .del();
    
    res.json({
      success: true,
      message: 'Form instance deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting form instance:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete form instance'
    });
  }
});

export default router;