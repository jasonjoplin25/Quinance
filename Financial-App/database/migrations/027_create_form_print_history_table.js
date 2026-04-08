exports.up = function(knex) {
  return knex.schema.createTable('form_print_history', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('company_id').notNullable().references('id').inTable('companies').onDelete('CASCADE');
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.uuid('saved_form_id').nullable().references('id').inTable('saved_tax_forms').onDelete('CASCADE');
    table.uuid('original_form_id').nullable().references('id').inTable('pdf_forms_library').onDelete('CASCADE');
    table.string('form_number').notNullable();
    table.string('form_name').notNullable();
    table.enum('print_type', ['blank_form', 'filled_form', 'draft', 'final']).notNullable();
    table.string('printer_name').nullable(); // Name of printer used
    table.integer('pages_printed').defaultTo(1);
    table.text('print_notes').nullable(); // Any notes about the print job
    table.timestamp('printed_at').defaultTo(knex.fn.now());
    table.timestamps(true, true);
    
    // Indexes
    table.index(['company_id']);
    table.index(['user_id']);
    table.index(['saved_form_id']);
    table.index(['form_number']);
    table.index(['printed_at']);
    table.index(['print_type']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('form_print_history');
};