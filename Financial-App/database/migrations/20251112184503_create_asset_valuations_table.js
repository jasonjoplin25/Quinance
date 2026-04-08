/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('asset_valuations', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('asset_id').references('id').inTable('portfolio_assets').onDelete('CASCADE').notNullable();
    
    // Valuation data
    table.decimal('price', 15, 2).notNullable();
    table.decimal('market_cap', 20, 2); // For stocks/crypto
    table.decimal('volume', 20, 2); // Trading volume
    table.date('valuation_date').notNullable();
    
    // Source and type
    table.enum('source', ['manual', 'api', 'estimate', 'appraisal']).notNullable();
    table.string('source_name'); // API name, appraiser name, etc.
    table.enum('valuation_type', ['market', 'book', 'replacement', 'liquidation']).defaultTo('market');
    
    // Additional context
    table.text('notes');
    table.json('metadata'); // Source-specific data
    table.timestamps(true, true);

    // Indexes
    table.index(['asset_id', 'valuation_date']);
    table.index(['valuation_date']);
    table.index(['source']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('asset_valuations');
};