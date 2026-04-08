exports.up = function(knex) {
  return knex.schema.createTable('bank_transactions', function(table) {
    table.string('id').primary();
    table.string('company_id').notNullable();
    table.string('connection_id').notNullable();
    table.string('bank_account_id').nullable();
    table.string('external_transaction_id').notNullable().unique();
    table.decimal('amount', 15, 2).notNullable();
    table.text('description').notNullable();
    table.date('transaction_date').notNullable();
    table.enum('type', ['debit', 'credit']).notNullable();
    table.string('category').nullable();
    table.string('merchant').nullable();
    table.boolean('pending').defaultTo(false);
    table.boolean('matched').defaultTo(false); // Whether it's been matched to a journal entry
    table.string('matched_transaction_id').nullable(); // Link to transactions table
    table.json('transaction_metadata').nullable();
    table.timestamps(true, true);
    
    table.foreign('company_id').references('id').inTable('companies').onDelete('CASCADE');
    table.foreign('connection_id').references('id').inTable('bank_connections').onDelete('CASCADE');
    table.foreign('matched_transaction_id').references('id').inTable('transactions');
    
    table.index(['company_id']);
    table.index(['connection_id']);
    table.index(['transaction_date']);
    table.index(['type']);
    table.index(['pending']);
    table.index(['matched']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('bank_transactions');
};