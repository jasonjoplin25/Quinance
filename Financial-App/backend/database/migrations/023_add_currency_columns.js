exports.up = function(knex) {
  return Promise.all([
    // Add currency columns to companies table
    knex.schema.table('companies', table => {
      table.string('base_currency', 3).defaultTo('USD');
      table.json('supported_currencies').nullable();
      table.foreign('base_currency').references('code').inTable('currencies');
    }),
    
    // Add currency columns to transactions table
    knex.schema.table('transactions', table => {
      table.string('currency', 3).defaultTo('USD');
      table.decimal('exchange_rate', 12, 6).defaultTo(1.0);
      table.decimal('base_currency_amount', 15, 2).nullable();
      table.foreign('currency').references('code').inTable('currencies');
    }),
    
    // Add currency columns to invoices table
    knex.schema.table('invoices', table => {
      table.string('currency', 3).defaultTo('USD');
      table.decimal('exchange_rate', 12, 6).defaultTo(1.0);
      table.foreign('currency').references('code').inTable('currencies');
    }),
    
    // Add currency columns to bills table (if exists)
    knex.schema.hasTable('bills').then(exists => {
      if (exists) {
        return knex.schema.table('bills', table => {
          table.string('currency', 3).defaultTo('USD');
          table.decimal('exchange_rate', 12, 6).defaultTo(1.0);
          table.foreign('currency').references('code').inTable('currencies');
        });
      }
    }),
    
    // Add currency columns to payments table
    knex.schema.table('payments', table => {
      table.string('currency', 3).defaultTo('USD');
      table.decimal('exchange_rate', 12, 6).defaultTo(1.0);
      table.decimal('base_currency_amount', 15, 2).nullable();
      table.foreign('currency').references('code').inTable('currencies');
    })
  ]);
};

exports.down = function(knex) {
  return Promise.all([
    knex.schema.table('companies', table => {
      table.dropForeign(['base_currency']);
      table.dropColumn('base_currency');
      table.dropColumn('supported_currencies');
    }),
    
    knex.schema.table('transactions', table => {
      table.dropForeign(['currency']);
      table.dropColumn('currency');
      table.dropColumn('exchange_rate');
      table.dropColumn('base_currency_amount');
    }),
    
    knex.schema.table('invoices', table => {
      table.dropForeign(['currency']);
      table.dropColumn('currency');
      table.dropColumn('exchange_rate');
    }),
    
    knex.schema.hasTable('bills').then(exists => {
      if (exists) {
        return knex.schema.table('bills', table => {
          table.dropForeign(['currency']);
          table.dropColumn('currency');
          table.dropColumn('exchange_rate');
        });
      }
    }),
    
    knex.schema.table('payments', table => {
      table.dropForeign(['currency']);
      table.dropColumn('currency');
      table.dropColumn('exchange_rate');
      table.dropColumn('base_currency_amount');
    })
  ]);
};