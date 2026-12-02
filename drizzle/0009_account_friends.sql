INSERT OR IGNORE INTO orbit_friend_requests(sender,receiver,created)
SELECT f.owner,f.friend,CAST(strftime('%s','now') AS INTEGER)*1000
FROM friends f
JOIN orbit_accounts sender ON sender.profile_id=f.owner
JOIN orbit_accounts receiver ON receiver.profile_id=f.friend
WHERE f.owner<>f.friend AND NOT EXISTS(
  SELECT 1 FROM friends other WHERE other.owner=f.friend AND other.friend=f.owner
) AND NOT EXISTS(
  SELECT 1 FROM orbit_friend_requests pending WHERE pending.sender=f.friend AND pending.receiver=f.owner
);
