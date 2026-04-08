/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('portfolio_transactions', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('portfolio_id').references('id').inTable('portfolios').onDelete('CASCADE').notNullable();
    table.uuid('asset_id').references('id').inTable('portfolio_assets').onDelete('CASCADE').notNullable();
    
    // Transaction details
    table.enum('transaction_type', [
      'buy', 'sell', 'dividend', 'interest', 
      'split', 'merge', 'transfer_in', 'transfer_out',
      'valuation_update', 'expense'
    ]).notNullable();
    table.decimal('quantity', 15, 8).notNullable();
    table.decimal('price_per_unit', 15, 2);
    table.decimal('total_amount', 15, 2).notNullable();
    table.decimal('fees', 15, 2).defaultTo(0);
    table.date('transaction_date').notNullable();
    
    // References and metadata
    table.string('reference_id'); // External transaction ID
    table.text('description');
    table.text('notes');
    table.json('metadata');
    
    // Tracking
    table.uuid('created_by'); // User who created the transaction
    table.timestamps(true, true);

    // Indexes
    table.index(['portfolio_id']);
    table.index(['asset_id']);
    table.index(['transaction_type']);
    table.index(['transaction_date']);
    table.index(['created_by']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('portfolio_transactions');
};