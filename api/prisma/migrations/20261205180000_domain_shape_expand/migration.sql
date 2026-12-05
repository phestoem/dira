-- Stage 0.5 expand: new shape beside legacy columns. No data rewrite (that is 01b).

ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "truthStatus" TEXT;
ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "lifecycleStatus" TEXT;
ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "approximate" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "sourceIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "sourceIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "supersededById" TEXT;

CREATE TABLE IF NOT EXISTS "sources" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rawContent" TEXT NOT NULL,
    "contentType" TEXT NOT NULL DEFAULT 'text',
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "visibility" TEXT NOT NULL DEFAULT 'normal',
    "status" TEXT NOT NULL DEFAULT 'stored',
    "channel" TEXT,
    "mimeType" TEXT,
    "filePath" TEXT,
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sources_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "facts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "predicate" TEXT NOT NULL,
    "subjectKind" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "objectKind" TEXT,
    "objectId" TEXT,
    "value" JSONB,
    "truthStatus" TEXT NOT NULL DEFAULT 'proposed',
    "supersededById" TEXT,
    "evidenceText" TEXT,
    "sourceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "facts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "sources_userId_receivedAt_idx" ON "sources"("userId", "receivedAt");
CREATE INDEX IF NOT EXISTS "sources_userId_visibility_status_idx" ON "sources"("userId", "visibility", "status");
CREATE INDEX IF NOT EXISTS "facts_userId_truthStatus_idx" ON "facts"("userId", "truthStatus");
CREATE INDEX IF NOT EXISTS "facts_userId_subjectKind_subjectId_idx" ON "facts"("userId", "subjectKind", "subjectId");
CREATE INDEX IF NOT EXISTS "facts_userId_predicate_idx" ON "facts"("userId", "predicate");

DO $$ BEGIN
  ALTER TABLE "sources" ADD CONSTRAINT "sources_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "facts" ADD CONSTRAINT "facts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
