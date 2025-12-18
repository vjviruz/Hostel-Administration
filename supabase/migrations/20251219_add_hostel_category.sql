-- Migration: Add hostel_category column to student_applicants table
-- Categories: general (Rs.50,000), delux (Rs.75,000), international (Rs.1,00,000)

ALTER TABLE student_applicants 
ADD COLUMN IF NOT EXISTS hostel_category text NOT NULL DEFAULT 'general';

-- Also add to students table for assigned students
ALTER TABLE students 
ADD COLUMN IF NOT EXISTS hostel_category text DEFAULT 'general';

-- Add fee_amount column to track the fee based on category
ALTER TABLE students 
ADD COLUMN IF NOT EXISTS fee_amount numeric DEFAULT 50000;

-- Add fee_paid column to track payment status
ALTER TABLE students 
ADD COLUMN IF NOT EXISTS fee_paid boolean DEFAULT false;
