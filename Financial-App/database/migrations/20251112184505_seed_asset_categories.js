/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex('asset_categories').insert([
    // Financial Assets
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Stocks & Equities',
      code: 'STOCKS',
      asset_class: 'financial',
      description: 'Common and preferred stocks, equity investments',
      is_system: true,
      metadata: JSON.stringify({ api_supported: true, real_time_pricing: true })
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Bonds & Fixed Income',
      code: 'BONDS',
      asset_class: 'financial',
      description: 'Government and corporate bonds, CDs, fixed income securities',
      is_system: true,
      metadata: JSON.stringify({ api_supported: true, real_time_pricing: false })
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Mutual Funds & ETFs',
      code: 'FUNDS',
      asset_class: 'financial',
      description: 'Mutual funds, exchange-traded funds, index funds',
      is_system: true,
      metadata: JSON.stringify({ api_supported: true, real_time_pricing: true })
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Cryptocurrency',
      code: 'CRYPTO',
      asset_class: 'cryptocurrency',
      description: 'Bitcoin, Ethereum, altcoins, and digital assets',
      is_system: true,
      metadata: JSON.stringify({ api_supported: true, real_time_pricing: true, volatile: true })
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Cash & Bank Accounts',
      code: 'CASH',
      asset_class: 'financial',
      description: 'Savings accounts, checking accounts, money market accounts',
      is_system: true,
      metadata: JSON.stringify({ api_supported: false, real_time_pricing: false })
    },
    
    // Real Estate
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Residential Real Estate',
      code: 'REAL_ESTATE_RES',
      asset_class: 'real_estate',
      description: 'Primary residence, vacation homes, rental properties',
      is_system: true,
      metadata: JSON.stringify({ api_supported: true, real_time_pricing: false, appraisal_required: true })
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Commercial Real Estate',
      code: 'REAL_ESTATE_COM',
      asset_class: 'real_estate',
      description: 'Office buildings, retail spaces, industrial properties',
      is_system: true,
      metadata: JSON.stringify({ api_supported: false, real_time_pricing: false, appraisal_required: true })
    },
    
    // Physical Assets
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Vehicles',
      code: 'VEHICLES',
      asset_class: 'physical',
      description: 'Cars, trucks, motorcycles, boats, aircraft',
      is_system: true,
      metadata: JSON.stringify({ api_supported: true, real_time_pricing: false, depreciation: true })
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Precious Metals',
      code: 'PRECIOUS_METALS',
      asset_class: 'commodity',
      description: 'Gold, silver, platinum, palladium coins and bars',
      is_system: true,
      metadata: JSON.stringify({ api_supported: true, real_time_pricing: true })
    },
    
    // Collectibles
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Art & Collectibles',
      code: 'ART_COLLECTIBLES',
      asset_class: 'collectible',
      description: 'Paintings, sculptures, antiques, trading cards, memorabilia',
      is_system: true,
      metadata: JSON.stringify({ api_supported: false, real_time_pricing: false, appraisal_required: true })
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Jewelry & Watches',
      code: 'JEWELRY',
      asset_class: 'collectible',
      description: 'Fine jewelry, luxury watches, precious stones',
      is_system: true,
      metadata: JSON.stringify({ api_supported: false, real_time_pricing: false, appraisal_required: true })
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Equipment & Machinery',
      code: 'EQUIPMENT',
      asset_class: 'physical',
      description: 'Business equipment, machinery, tools, technology',
      is_system: true,
      metadata: JSON.stringify({ api_supported: false, real_time_pricing: false, depreciation: true })
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Other Assets',
      code: 'OTHER',
      asset_class: 'other',
      description: 'Miscellaneous assets not covered by other categories',
      is_system: true,
      metadata: JSON.stringify({ api_supported: false, real_time_pricing: false })
    }
  ]);
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex('asset_categories').where('is_system', true).del();
};