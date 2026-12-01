-- Emit only the target user id; no notification content or personal data
-- is placed in PostgreSQL's NOTIFY payload.
CREATE OR REPLACE FUNCTION jaview_notify_notification_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM pg_notify(
    'jaview_notifications',
    json_build_object('userId', NEW."userId")::text
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notification_pubsub_after_write ON "Notification";

CREATE TRIGGER notification_pubsub_after_write
AFTER INSERT OR UPDATE OF "readAt" ON "Notification"
FOR EACH ROW
EXECUTE FUNCTION jaview_notify_notification_change();
