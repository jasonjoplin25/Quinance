/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('asset_categories', function(table) {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name', 255).notNullable();
    table.string('code', 50).notNullable().unique();
    table.enum('asset_class', [
      'financial', 
      'physical', 
      'real_estate', 
      'commodity', 
      'collectible',
      'cryptocurrency',
      'other'
    ]).notNullable();
    table.text('description');
    table.boolean('is_system').defaultTo(true); // System categories vs user-defined
    table.json('metadata'); // Additional category properties
    table.timestamps(true, true);

    // Indexes
    table.index(['asset_class']);
    table.index(['is_system']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('asset_categories');
};