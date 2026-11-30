INSERT INTO "AgentProfile" (
  "id", "userId", "rating", "reviewCount", "totalSales",
  "isVerified", "createdAt", "updatedAt"
)
SELECT gen_random_uuid()::text, u."id", 0, 0, 0, false, NOW(), NOW()
FROM "User" u
WHERE u."role" = 'AGENT'
  AND NOT EXISTS (
    SELECT 1 FROM "AgentProfile" ap WHERE ap."userId" = u."id"
  );
