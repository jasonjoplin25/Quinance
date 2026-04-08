exports.up = function(knex) {
  return knex.schema.createTable('exchange_rates', function(table) {
    table.increments('id').primary();
    table.string('base_currency', 3).notNullable();
    table.string('target_currency', 3).notNullable();
    table.decimal('rate', 12, 6).notNullable();
    table.date('rate_date').notNullable();
    table.timestamps(true, true);
    
    table.foreign('base_currency').references('code').inTable('currencies');
    table.foreign('target_currency').references('code').inTable('currencies');
    
    table.unique(['base_currency', 'target_currency', 'rate_date']);
    table.index(['base_currency', 'rate_date']);
    table.index(['target_currency', 'rate_date']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('exchange_rates');
};