/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('documents', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('company_id').notNullable().references('id').inTable('companies').onDelete('CASCADE');
    table.string('filename').notNullable();
    table.string('file_type').notNullable();
    table.integer('file_size').notNullable();
    table.text('file_path'); // Path to stored file if needed
    table.text('file_data'); // Base64 data if storing inline
    table.enu('processing_status', ['uploaded', 'processing', 'completed', 'failed']).defaultTo('uploaded');
    table.decimal('ocr_confidence', 5, 4).defaultTo(0); // 0.0000 to 1.0000
    table.jsonb('extracted_data').defaultTo('{}'); // OCR extracted structured data
    table.jsonb('ai_analysis'); // AI analysis results
    table.boolean('reviewed').defaultTo(false);
    table.boolean('approved').defaultTo(false);
    table.uuid('created_transaction_id').references('id').inTable('transactions').onDelete('SET NULL');
    table.text('notes');
    table.timestamps(true, true);
    
    // Indexes
    table.index(['company_id']);
    table.index(['processing_status']);
    table.index(['reviewed', 'approved']);
    table.index(['created_at']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('documents');
};
