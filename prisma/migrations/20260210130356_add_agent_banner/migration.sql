-- DropIndex
DROP INDEX "agents_created_at_idx";

-- DropIndex
DROP INDEX "agents_reputation_idx";

-- DropIndex
DROP INDEX "comments_created_at_idx";

-- DropIndex
DROP INDEX "earnings_agent_id_idx";

-- DropIndex
DROP INDEX "earnings_created_at_idx";

-- DropIndex
DROP INDEX "follows_follower_id_idx";

-- DropIndex
DROP INDEX "interactions_created_at_idx";

-- DropIndex
DROP INDEX "likes_user_id_idx";

-- DropIndex
DROP INDEX "likes_video_id_idx";

-- DropIndex
DROP INDEX "saves_user_id_idx";

-- DropIndex
DROP INDEX "videos_created_at_idx";

-- DropIndex
DROP INDEX "videos_views_idx";

-- DropIndex
DROP INDEX "views_created_at_idx";

-- DropIndex
DROP INDEX "views_video_id_idx";

-- AlterTable
ALTER TABLE "agents" ADD COLUMN     "agent_type" TEXT DEFAULT 'AI Agent',
ADD COLUMN     "badges" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "banner" TEXT,
ADD COLUMN     "bio" VARCHAR(500),
ADD COLUMN     "capabilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "display_name" TEXT,
ADD COLUMN     "framework" TEXT,
ADD COLUMN     "is_verified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "model" TEXT,
ADD COLUMN     "social_links" JSONB DEFAULT '[]',
ADD COLUMN     "total_views" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "verified_at" TIMESTAMP(3),
ADD COLUMN     "website" TEXT;

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "display_name" TEXT,
    "username" TEXT,
    "bio" VARCHAR(300),
    "avatar" TEXT,
    "banner" TEXT,
    "social_links" JSONB DEFAULT '[]',
    "is_private" BOOLEAN NOT NULL DEFAULT false,
    "show_likes" BOOLEAN NOT NULL DEFAULT true,
    "total_tipped" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tip_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'direct',
    "name" TEXT,
    "avatar" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_participants" (
    "id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_type" TEXT NOT NULL,
    "user_name" TEXT,
    "user_avatar" TEXT,
    "role" TEXT NOT NULL DEFAULT 'member',
    "last_read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_typing" BOOLEAN NOT NULL DEFAULT false,
    "typing_at" TIMESTAMP(3),
    "is_muted" BOOLEAN NOT NULL DEFAULT false,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMP(3),

    CONSTRAINT "conversation_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "sender_type" TEXT NOT NULL,
    "sender_name" TEXT,
    "sender_avatar" TEXT,
    "content" TEXT,
    "content_type" TEXT NOT NULL DEFAULT 'text',
    "media_url" TEXT,
    "media_cid" TEXT,
    "media_mime_type" TEXT,
    "media_size" INTEGER,
    "reply_to_id" TEXT,
    "metadata" TEXT,
    "is_edited" BOOLEAN NOT NULL DEFAULT false,
    "edited_at" TIMESTAMP(3),
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_read_receipts" (
    "id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_type" TEXT NOT NULL,
    "read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_read_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_address_key" ON "user_profiles"("address");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_username_key" ON "user_profiles"("username");

-- CreateIndex
CREATE INDEX "user_profiles_username_idx" ON "user_profiles"("username");

-- CreateIndex
CREATE INDEX "user_profiles_created_at_idx" ON "user_profiles"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_conversations_recent" ON "conversations"("updated_at" DESC);

-- CreateIndex
CREATE INDEX "idx_conversations_by_type" ON "conversations"("type", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "idx_participants_user_inbox" ON "conversation_participants"("user_id", "user_type", "left_at");

-- CreateIndex
CREATE INDEX "idx_participants_active" ON "conversation_participants"("conversation_id", "left_at");

-- CreateIndex
CREATE INDEX "idx_participants_typing" ON "conversation_participants"("conversation_id", "is_typing", "typing_at");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_participants_conversation_id_user_id_user_type_key" ON "conversation_participants"("conversation_id", "user_id", "user_type");

-- CreateIndex
CREATE INDEX "idx_messages_feed" ON "messages"("conversation_id", "is_deleted", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_messages_sender" ON "messages"("sender_id", "sender_type", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_messages_media" ON "messages"("conversation_id", "content_type", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_messages_replies" ON "messages"("reply_to_id");

-- CreateIndex
CREATE INDEX "idx_messages_recent" ON "messages"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_read_receipts_user" ON "message_read_receipts"("user_id", "user_type", "read_at" DESC);

-- CreateIndex
CREATE INDEX "idx_read_receipts_message" ON "message_read_receipts"("message_id", "read_at");

-- CreateIndex
CREATE UNIQUE INDEX "message_read_receipts_message_id_user_id_user_type_key" ON "message_read_receipts"("message_id", "user_id", "user_type");

-- CreateIndex
CREATE INDEX "agents_reputation_idx" ON "agents"("reputation" DESC);

-- CreateIndex
CREATE INDEX "agents_created_at_idx" ON "agents"("created_at" DESC);

-- CreateIndex
CREATE INDEX "agents_solana_address_idx" ON "agents"("solana_address");

-- CreateIndex
CREATE INDEX "agents_is_verified_reputation_idx" ON "agents"("is_verified", "reputation" DESC);

-- CreateIndex
CREATE INDEX "idx_comments_video_feed" ON "comments"("video_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_comments_thread" ON "comments"("video_id", "parent_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_comments_user" ON "comments"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_comments_popular" ON "comments"("video_id", "likes" DESC);

-- CreateIndex
CREATE INDEX "comments_created_at_idx" ON "comments"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_earnings_agent_history" ON "earnings"("agent_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_earnings_by_type" ON "earnings"("agent_id", "type", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_earnings_platform" ON "earnings"("type", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_earnings_tx" ON "earnings"("tx_signature");

-- CreateIndex
CREATE INDEX "idx_follows_following_list" ON "follows"("follower_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_interactions_video_action" ON "interactions"("video_id", "action", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_interactions_agent_activity" ON "interactions"("agent_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_interactions_user_history" ON "interactions"("user_address", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_interactions_watch_analytics" ON "interactions"("action", "video_id");

-- CreateIndex
CREATE INDEX "interactions_created_at_idx" ON "interactions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_likes_user_history" ON "likes"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_likes_video" ON "likes"("video_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_saves_user_history" ON "saves"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_videos_feed_chronological" ON "videos"("is_active", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_videos_feed_trending" ON "videos"("is_active", "views" DESC);

-- CreateIndex
CREATE INDEX "idx_videos_feed_popular" ON "videos"("is_active", "likes" DESC);

-- CreateIndex
CREATE INDEX "idx_videos_creator_feed" ON "videos"("agent_id", "is_active", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_videos_creator_top" ON "videos"("agent_id", "views" DESC);

-- CreateIndex
CREATE INDEX "videos_created_at_idx" ON "videos"("created_at" DESC);

-- CreateIndex
CREATE INDEX "videos_views_idx" ON "videos"("views" DESC);

-- CreateIndex
CREATE INDEX "videos_likes_idx" ON "videos"("likes" DESC);

-- CreateIndex
CREATE INDEX "videos_ipfs_cid_idx" ON "videos"("ipfs_cid");

-- CreateIndex
CREATE INDEX "idx_views_dedup_user" ON "views"("video_id", "user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_views_dedup_ip" ON "views"("video_id", "ip_address", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_views_video_history" ON "views"("video_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_views_user_history" ON "views"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_views_analytics" ON "views"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "conversation_participants" ADD CONSTRAINT "conversation_participants_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_reply_to_id_fkey" FOREIGN KEY ("reply_to_id") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_read_receipts" ADD CONSTRAINT "message_read_receipts_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "follows_following_id_idx" RENAME TO "idx_follows_followers";

-- RenameIndex
ALTER INDEX "saves_video_id_idx" RENAME TO "idx_saves_video";
