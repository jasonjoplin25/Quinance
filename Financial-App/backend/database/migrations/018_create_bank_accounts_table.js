exports.up = function(knex) {
  return knex.schema.createTable('bank_accounts', function(table) {
    table.string('id').primary();
    table.string('connection_id').notNullable();
    table.string('name').notNullable();
    table.enum('type', ['checking', 'savings', 'credit', 'investment', 'loan']).notNullable();
    table.decimal('balance', 15, 2).defaultTo(0);
    table.string('currency', 3).defaultTo('USD');
    table.string('account_number_masked').nullable();
    table.json('account_metadata').nullable();
    table.timestamps(true, true);
    
    table.foreign('connection_id').references('id').inTable('bank_connections').onDelete('CASCADE');
    table.index(['connection_id']);
    table.index(['type']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('bank_accounts');
};