#!/usr/bin/env node

// Import script for IRS forms from Windows D:\irs folder
// Run with: node import-forms.js

const { importForms } = require('./src/scripts/import-irs-forms');

console.log('🚀 Starting IRS Forms Import Process...');
console.log('This will import all PDF files from D:\\irs into the database.');
console.log('');

importForms()
  .then(() => {
    console.log('✅ Import process completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Import process failed:', error);
    process.exit(1);
  });