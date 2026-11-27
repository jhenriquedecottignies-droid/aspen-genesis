-- ASPEN Genesis 004 (release-candidate hardening, no new feature).
-- (a) Rollback compatibility: the PREVIOUS application version deletes `actions` rows during session cleanup and knows nothing about `reviews`.
--     With ON DELETE CASCADE that old cleanup keeps working even if review rows exist.
ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_action_id_fkey;
ALTER TABLE reviews ADD CONSTRAINT reviews_action_id_fkey FOREIGN KEY (action_id) REFERENCES actions(id) ON DELETE CASCADE;
-- (b) No real payment path: the database itself refuses any execution that is not flagged as simulated.
ALTER TABLE executions DROP CONSTRAINT IF EXISTS executions_simulated_only;
ALTER TABLE executions ADD CONSTRAINT executions_simulated_only CHECK (simulated = true);
