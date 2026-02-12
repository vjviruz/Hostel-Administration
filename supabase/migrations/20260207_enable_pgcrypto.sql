-- Enable pgcrypto extension (required for audit blockchain functions)
-- This extension provides the digest() function used for blockchain hashing

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
