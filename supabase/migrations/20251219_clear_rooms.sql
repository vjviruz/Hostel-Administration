-- Migration: Delete all preloaded rooms that are not associated with any hostel
-- or delete all rooms to start fresh

DELETE FROM rooms;
