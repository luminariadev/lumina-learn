-- Separate databases used by automated tests.
-- apps/api (RefreshDatabase) and apps/engine (contract tests) each get their own so they can run in parallel.
CREATE DATABASE lumina_test OWNER lumina;
CREATE DATABASE lumina_engine_test OWNER lumina;
