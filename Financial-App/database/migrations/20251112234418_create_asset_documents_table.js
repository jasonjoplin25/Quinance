/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('asset_documents', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('asset_id').references('id').inTable('portfolio_assets').onDelete('CASCADE');
    table.string('document_type').notNullable(); // 'purchase_receipt', 'insurance', 'appraisal', 'warranty', 'manual', 'other'
    table.string('title').notNullable();
    table.text('description');
    table.string('file_name').notNullable();
    table.string('file_path').notNullable();
    table.string('mime_type').notNullable();
    table.integer('file_size').notNullable();
    table.string('processing_status').defaultTo('pending'); // 'pending', 'processing', 'completed', 'failed'
    table.jsonb('extracted_data'); // OCR extracted text and structured data
    table.jsonb('ocr_metadata'); // Confidence scores, language detection, etc.
    table.text('ocr_raw_text'); // Full OCR extracted text
    table.uuid('uploaded_by').references('id').inTable('users');
    table.timestamps(true, true);
    
    // Indexes
    table.index(['asset_id']);
    table.index(['document_type']);
    table.index(['processing_status']);
    table.index(['uploaded_by']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('asset_documents');
};
