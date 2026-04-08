exports.up = function(knex) {
  return knex.schema.createTable('user_tax_forms', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('company_id').notNullable().references('id').inTable('companies').onDelete('CASCADE');
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.uuid('pdf_form_id').notNullable().references('id').inTable('pdf_forms_library').onDelete('CASCADE');
    table.string('form_instance_name').nullable(); // User's name for this instance
    table.json('filled_data').nullable(); // User's filled form data
    table.json('calculations').nullable(); // Calculated values
    table.json('ai_suggestions').nullable(); // AI recommendations and notes
    table.enum('status', ['draft', 'in_progress', 'completed', 'reviewed', 'submitted']).defaultTo('draft');
    table.text('notes').nullable(); // User notes
    table.boolean('is_favorite').defaultTo(false);
    table.timestamp('last_modified').defaultTo(knex.fn.now());
    table.timestamp('completed_at').nullable();
    table.timestamps(true, true);
    
    // Indexes
    table.index(['company_id']);
    table.index(['user_id']);
    table.index(['pdf_form_id']);
    table.index(['status']);
    table.index(['last_modified']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('user_tax_forms');
};