/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('portfolio_assets', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('portfolio_id').references('id').inTable('portfolios').onDelete('CASCADE').notNullable();
    table.uuid('category_id').references('id').inTable('asset_categories').notNullable();
    
    // Asset identification
    table.string('name', 255).notNullable();
    table.string('symbol', 50); // Stock ticker, crypto symbol, etc.
    table.text('description');
    
    // Quantity and values
    table.decimal('quantity', 15, 8).defaultTo(0); // Support crypto decimals
    table.decimal('current_price', 15, 2).defaultTo(0);
    table.decimal('current_value', 15, 2).defaultTo(0);
    table.decimal('cost_basis', 15, 2).defaultTo(0);
    table.decimal('unrealized_gain_loss', 15, 2).defaultTo(0);
    
    // Asset specific data
    table.string('asset_type', 100); // 'stock', 'bond', 'real_estate', 'vehicle', etc.
    table.date('purchase_date');
    table.decimal('purchase_price', 15, 2);
    table.string('location'); // For physical assets
    table.string('condition'); // For physical assets
    table.text('notes');
    
    // External data
    table.string('external_id'); // For API integration
    table.string('exchange'); // Stock exchange or platform
    table.string('currency', 3).defaultTo('USD');
    
    // Metadata and tracking
    table.json('metadata'); // Flexible data storage
    table.timestamp('last_price_update');
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);

    // Indexes
    table.index(['portfolio_id']);
    table.index(['category_id']);
    table.index(['asset_type']);
    table.index(['symbol']);
    table.index(['is_active']);
    table.index(['last_price_update']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('portfolio_assets');
};