exports.up = function(knex) {
  return knex.schema.createTable('pdf_forms_library', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('company_id').nullable().references('id').inTable('companies').onDelete('CASCADE');
    table.string('form_number').notNullable(); // e.g., "1040", "1120", "1065"
    table.string('form_name').notNullable(); // e.g., "Individual Income Tax Return"
    table.string('tax_year').notNullable(); // e.g., "2024"
    table.text('description').nullable();
    table.enum('form_type', ['form', 'instructions', 'worksheet']).notNullable();
    table.enum('entity_type', ['individual', 'corporation', 'partnership', 'llc', 'general']).defaultTo('general');
    table.boolean('is_system_form').defaultTo(false); // Pre-loaded forms vs user uploads
    table.string('file_name').notNullable();
    table.string('file_path').notNullable();
    table.string('file_hash').nullable(); // For duplicate detection
    table.integer('file_size').notNullable();
    table.string('mime_type').defaultTo('application/pdf');
    table.json('form_fields').nullable(); // Extracted form fields metadata
    table.json('form_structure').nullable(); // PDF structure info for editing
    table.boolean('is_fillable').defaultTo(false); // Whether form has fillable fields
    table.boolean('is_active').defaultTo(true);
    table.timestamp('uploaded_at').defaultTo(knex.fn.now());
    table.uuid('uploaded_by').nullable().references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    
    // Indexes
    table.index(['company_id']);
    table.index(['form_number']);
    table.index(['tax_year']);
    table.index(['form_type']);
    table.index(['entity_type']);
    table.index(['is_system_form']);
    table.index(['is_active']);
    table.unique(['form_number', 'tax_year', 'form_type', 'company_id']); // Prevent duplicates per company
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('pdf_forms_library');
};