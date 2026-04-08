exports.up = function(knex) {
  return knex.schema.createTable('saved_tax_forms', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('company_id').notNullable().references('id').inTable('companies').onDelete('CASCADE');
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.uuid('original_form_id').notNullable().references('id').inTable('pdf_forms_library').onDelete('CASCADE');
    table.string('saved_form_name').notNullable(); // User's name for this saved form
    table.string('form_number').notNullable(); // Copy from original form for easy querying
    table.string('tax_year').notNullable(); // Copy from original form
    table.json('filled_data').nullable(); // Form field values entered by user
    table.json('form_annotations').nullable(); // Any annotations/markups added
    table.string('saved_pdf_path').nullable(); // Path to saved PDF file with filled data
    table.string('saved_pdf_hash').nullable(); // Hash of saved PDF for duplicate detection
    table.integer('saved_pdf_size').nullable(); // Size of saved PDF file
    table.enum('completion_status', ['draft', 'in_progress', 'completed', 'reviewed', 'finalized']).defaultTo('draft');
    table.text('notes').nullable(); // User notes about this form
    table.json('calculation_results').nullable(); // Any calculated values
    table.json('validation_errors').nullable(); // Form validation issues
    table.boolean('is_favorite').defaultTo(false);
    table.boolean('is_printable').defaultTo(true);
    table.timestamp('last_edited').defaultTo(knex.fn.now());
    table.timestamp('completed_at').nullable();
    table.timestamp('printed_at').nullable();
    table.timestamps(true, true);
    
    // Indexes for performance
    table.index(['company_id']);
    table.index(['user_id']);
    table.index(['original_form_id']);
    table.index(['form_number']);
    table.index(['tax_year']);
    table.index(['completion_status']);
    table.index(['last_edited']);
    table.index(['is_favorite']);
    
    // Unique constraint to prevent duplicate saved forms per user
    table.unique(['company_id', 'user_id', 'original_form_id', 'saved_form_name']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('saved_tax_forms');
};