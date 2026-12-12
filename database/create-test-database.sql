-- Creates the test database only if it does not already exist.
--
-- Docker runs this file automatically only when the PostgreSQL data volume
-- is created for the first time. Because it checks first, it is also safe
-- to run by hand on an existing volume (see the recovery step in the README).
SELECT 'CREATE DATABASE ticket_booking_test'
WHERE NOT EXISTS (
  SELECT FROM pg_database WHERE datname = 'ticket_booking_test'
)\gexec