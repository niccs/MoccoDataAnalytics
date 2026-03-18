-- See all tables
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';

-- Check seeded clients
SELECT * FROM clients_search;


-- Check warehouse data
SELECT client_id, sku_gaps FROM warehouse_details;
