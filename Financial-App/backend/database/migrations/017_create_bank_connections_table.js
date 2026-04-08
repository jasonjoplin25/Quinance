exports.up = function(knex) {
  return knex.schema.createTable('bank_connections', function(table) {
    table.string('id').primary();
    table.string('company_id').notNullable();
    table.string('bank_name').notNullable();
    table.string('external_connection_id').notNullable();
    table.enum('status', ['connected', 'disconnected', 'error', 'requires_reauth']).defaultTo('connected');
    table.timestamp('last_sync').nullable();
    table.json('connection_metadata').nullable();
    table.timestamps(true, true);
    
    table.foreign('company_id').references('id').inTable('companies').onDelete('CASCADE');
    table.index(['company_id']);
    table.index(['status']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('bank_connections');
};