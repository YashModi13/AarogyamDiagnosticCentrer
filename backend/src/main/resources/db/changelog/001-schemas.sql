--liquibase formatted sql

--changeset aarogyam:001-create-schemas
CREATE SCHEMA IF NOT EXISTS cms;
CREATE SCHEMA IF NOT EXISTS catalog;
CREATE SCHEMA IF NOT EXISTS orders;

--changeset aarogyam:001-cleanup-legacy-public
DROP TABLE IF EXISTS public.flyway_schema_history CASCADE;
DROP TABLE IF EXISTS public.booking CASCADE;
DROP TABLE IF EXISTS public.prescription_request CASCADE;
DROP TABLE IF EXISTS public.inquiry CASCADE;
DROP TABLE IF EXISTS public.health_package CASCADE;
DROP TABLE IF EXISTS public.lab_test CASCADE;
