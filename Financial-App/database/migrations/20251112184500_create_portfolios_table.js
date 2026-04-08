/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('portfolios', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('company_id').references('id').inTable('companies').onDelete('CASCADE').notNullable();
    table.string('name', 255).notNullable();
    table.text('description');
    table.enum('portfolio_type', ['personal', 'business', 'investment', 'retirement']).defaultTo('personal');
    table.boolean('is_default').defaultTo(false);
    table.decimal('total_value', 15, 2).defaultTo(0);
    table.decimal('total_cost_basis', 15, 2).defaultTo(0);
    table.json('settings'); // Store portfolio-specific settings
    table.timestamps(true, true);

    // Indexes
    table.index(['company_id']);
    table.index(['portfolio_type']);
    table.unique(['company_id', 'name']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('portfolios');
};