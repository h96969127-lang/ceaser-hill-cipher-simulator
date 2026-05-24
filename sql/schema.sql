-- Run this on your Neon database to create tables for the backend.

create extension if not exists pgcrypto;

create table if not exists cipher_operations (
  id uuid primary key default gen_random_uuid(),
  cipher_type text not null check (cipher_type in ('caesar', 'hill')),
  mode text not null check (mode in ('encrypt', 'decrypt')),
  params jsonb not null default '{}'::jsonb,
  input_text text not null,
  output_text text not null,
  client_ip inet null,
  created_at timestamptz not null default now()
);

create index if not exists cipher_operations_created_at_idx
  on cipher_operations (created_at desc);
