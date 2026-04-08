exports.up = function(knex) {
  return knex.schema.createTable('currencies', function(table) {
    table.string('code', 3).primary(); // ISO 4217 currency codes
    table.string('name').notNullable();
    table.string('symbol').notNullable();
    table.integer('decimal_places').defaultTo(2);
    table.boolean('is_base_currency').defaultTo(false);
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
    
    table.index(['is_active']);
    table.index(['is_base_currency']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('currencies');
};