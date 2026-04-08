exports.up = function(knex) {
  return knex.schema.createTable('currency_conversions', function(table) {
    table.increments('id').primary();
    table.string('from_currency', 3).notNullable();
    table.string('to_currency', 3).notNullable();
    table.decimal('amount', 15, 2).notNullable();
    table.decimal('converted_amount', 15, 2).notNullable();
    table.decimal('exchange_rate', 12, 6).notNullable();
    table.timestamp('conversion_date').notNullable();
    table.timestamps(true, true);
    
    table.foreign('from_currency').references('code').inTable('currencies');
    table.foreign('to_currency').references('code').inTable('currencies');
    
    table.index(['from_currency', 'to_currency']);
    table.index(['conversion_date']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('currency_conversions');
};