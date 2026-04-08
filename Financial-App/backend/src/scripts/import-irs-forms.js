const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const knex = require('knex')(require('../../knexfile')[process.env.NODE_ENV || 'development']);

// Path to IRS forms folder (local copy)
const IRS_FORMS_PATH = path.join(__dirname, '../../../irs-forms');
// Target directory for storing forms in the app
const TARGET_FORMS_DIR = path.join(__dirname, '../../../uploads/tax-forms');

// Ensure target directory exists
if (!fs.existsSync(TARGET_FORMS_DIR)) {
  fs.mkdirSync(TARGET_FORMS_DIR, { recursive: true });
}

// Common IRS form mappings
const FORM_MAPPINGS = {
  '1040': { name: 'U.S. Individual Income Tax Return', entity_type: 'individual' },
  '1120': { name: 'U.S. Corporation Income Tax Return', entity_type: 'corporation' },
  '1120s': { name: 'U.S. Income Tax Return for an S Corporation', entity_type: 'corporation' },
  '1065': { name: 'U.S. Return of Partnership Income', entity_type: 'partnership' },
  '1120f': { name: 'U.S. Income Tax Return of a Foreign Corporation', entity_type: 'corporation' },
  '990': { name: 'Return of Organization Exempt From Income Tax', entity_type: 'general' },
  '941': { name: 'Employers QUARTERLY Federal Tax Return', entity_type: 'general' },
  '940': { name: 'Employers Annual Federal Unemployment (FUTA) Tax Return', entity_type: 'general' },
  '8879': { name: 'IRS e-file Signature Authorization', entity_type: 'general' },
  'w2': { name: 'Wage and Tax Statement', entity_type: 'general' },
  'w3': { name: 'Transmittal of Wage and Tax Statements', entity_type: 'general' },
  '1099': { name: 'Miscellaneous Income', entity_type: 'general' }
};

function parseFormInfo(filename) {
  const cleanName = filename.toLowerCase().replace(/\.pdf$/, '');
  
  // Extract form number and type
  let formNumber = '';
  let formType = 'form';
  let taxYear = '2024'; // Default to current year
  let description = '';
  
  // Check if it's instructions
  if (cleanName.includes('instructions') || cleanName.includes('inst')) {
    formType = 'instructions';
  }
  
  // Extract year
  const yearMatch = cleanName.match(/20\d{2}/);
  if (yearMatch) {
    taxYear = yearMatch[0];
  }
  
  // Extract form number
  const formMatches = [
    cleanName.match(/\b(1040[a-z]*)\b/),
    cleanName.match(/\b(1120[a-z]*)\b/),
    cleanName.match(/\b(1065[a-z]*)\b/),
    cleanName.match(/\b(990[a-z]*)\b/),
    cleanName.match(/\b(941[a-z]*)\b/),
    cleanName.match(/\b(940[a-z]*)\b/),
    cleanName.match(/\b(8879[a-z]*)\b/),
    cleanName.match(/\b(w-?2)\b/),
    cleanName.match(/\b(w-?3)\b/),
    cleanName.match(/\b(1099[a-z]*)\b/)
  ];
  
  for (const match of formMatches) {
    if (match) {
      formNumber = match[1].replace(/-/g, '').toUpperCase();
      break;
    }
  }
  
  if (!formNumber) {
    // Try to extract any number pattern
    const numberMatch = cleanName.match(/\b(\d+[a-z]*)\b/);
    if (numberMatch) {
      formNumber = numberMatch[1].toUpperCase();
    } else {
      formNumber = cleanName.replace(/[^a-z0-9]/g, '').toUpperCase();
    }
  }
  
  // Get form info from mappings
  const formInfo = FORM_MAPPINGS[formNumber.toLowerCase()] || 
                   FORM_MAPPINGS[formNumber.toLowerCase().replace(/[a-z]$/, '')] || 
                   { name: `Form ${formNumber}`, entity_type: 'general' };
  
  return {
    formNumber,
    formName: formType === 'instructions' ? `${formInfo.name} - Instructions` : formInfo.name,
    taxYear,
    formType,
    entityType: formInfo.entity_type,
    description: formType === 'instructions' ? `Instructions for Form ${formNumber}` : `${formInfo.name} for tax year ${taxYear}`
  };
}

function calculateFileHash(filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  return crypto.createHash('md5').update(fileBuffer).digest('hex');
}

async function importForms() {
  try {
    console.log('Starting IRS forms import...');
    
    // Check if source directory exists
    if (!fs.existsSync(IRS_FORMS_PATH)) {
      console.error(`Source directory not found: ${IRS_FORMS_PATH}`);
      console.log('Please ensure the D:\\irs folder exists and contains PDF files.');
      return;
    }
    
    // Get all PDF files from the IRS folder
    const files = fs.readdirSync(IRS_FORMS_PATH).filter(file => 
      file.toLowerCase().endsWith('.pdf')
    );
    
    if (files.length === 0) {
      console.log('No PDF files found in the IRS folder.');
      return;
    }
    
    console.log(`Found ${files.length} PDF files to import.`);
    
    let importedCount = 0;
    let skippedCount = 0;
    
    for (const file of files) {
      try {
        const sourcePath = path.join(IRS_FORMS_PATH, file);
        const stats = fs.statSync(sourcePath);
        const fileHash = calculateFileHash(sourcePath);
        
        // Check if file already exists in database
        const existingForm = await knex('pdf_forms_library')
          .where('file_hash', fileHash)
          .first();
        
        if (existingForm) {
          console.log(`Skipping ${file} - already imported`);
          skippedCount++;
          continue;
        }
        
        // Parse form information
        const formInfo = parseFormInfo(file);
        
        // Copy file to target directory
        const targetFileName = `${formInfo.formNumber}_${formInfo.taxYear}_${formInfo.formType}_${Date.now()}.pdf`;
        const targetPath = path.join(TARGET_FORMS_DIR, targetFileName);
        
        fs.copyFileSync(sourcePath, targetPath);
        
        // Insert into database
        await knex('pdf_forms_library').insert({
          form_number: formInfo.formNumber,
          form_name: formInfo.formName,
          tax_year: formInfo.taxYear,
          description: formInfo.description,
          form_type: formInfo.formType,
          entity_type: formInfo.entityType,
          company_id: null, // System forms available to all
          is_system_form: true,
          file_name: file,
          file_path: targetPath,
          file_hash: fileHash,
          file_size: stats.size,
          mime_type: 'application/pdf',
          is_fillable: false, // Will be updated after PDF analysis
          is_active: true,
          uploaded_at: new Date(),
          uploaded_by: null // System import
        });
        
        console.log(`Imported: ${file} as ${formInfo.formNumber} (${formInfo.formType})`);
        importedCount++;
        
      } catch (error) {
        console.error(`Error importing ${file}:`, error.message);
      }
    }
    
    console.log(`\nImport completed:`);
    console.log(`- Imported: ${importedCount} forms`);
    console.log(`- Skipped: ${skippedCount} forms (already exist)`);
    console.log(`- Total processed: ${files.length} files`);
    
  } catch (error) {
    console.error('Import failed:', error);
  } finally {
    await knex.destroy();
  }
}

// Run the import if this file is executed directly
if (require.main === module) {
  importForms();
}

module.exports = { importForms, parseFormInfo };