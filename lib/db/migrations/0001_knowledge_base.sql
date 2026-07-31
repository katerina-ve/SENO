CREATE TYPE "public"."knowledge_doc_status" AS ENUM('processing', 'ready', 'error');--> statement-breakpoint
CREATE TYPE "public"."knowledge_doc_type" AS ENUM('company', 'services', 'pricing', 'process', 'contract', 'presentation', 'portfolio', 'project', 'review', 'faq', 'regulation', 'tone_of_voice', 'brandbook', 'text_example', 'forbidden_phrases', 'founder', 'other');--> statement-breakpoint
CREATE TYPE "public"."knowledge_source_kind" AS ENUM('file', 'link', 'manual');--> statement-breakpoint
ALTER TABLE "knowledge_documents" ALTER COLUMN "type" SET DEFAULT 'other'::"public"."knowledge_doc_type";--> statement-breakpoint
ALTER TABLE "knowledge_documents" ALTER COLUMN "type" SET DATA TYPE "public"."knowledge_doc_type" USING "type"::"public"."knowledge_doc_type";--> statement-breakpoint
ALTER TABLE "knowledge_documents" ALTER COLUMN "status" SET DEFAULT 'processing'::"public"."knowledge_doc_status";--> statement-breakpoint
ALTER TABLE "knowledge_documents" ALTER COLUMN "status" SET DATA TYPE "public"."knowledge_doc_status" USING "status"::"public"."knowledge_doc_status";--> statement-breakpoint
ALTER TABLE "knowledge_chunks" ADD COLUMN "brand_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "knowledge_chunks" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "source_kind" "knowledge_source_kind" DEFAULT 'file' NOT NULL;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "file_name" text;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "mime_type" text;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "file_size" integer;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "source_url" text;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "error_message" text;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "chunk_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "uploaded_by" uuid;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "knowledge_chunks" ADD CONSTRAINT "knowledge_chunks_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "knowledge_chunks_brand_id_idx" ON "knowledge_chunks" USING btree ("brand_id");--> statement-breakpoint
CREATE INDEX "knowledge_documents_status_idx" ON "knowledge_documents" USING btree ("status");--> statement-breakpoint
-- Полнотекстовый поиск на русском (ARCHITECTURE.md, раздел 5): индексы добавлены вручную,
-- drizzle-kit не генерирует выражения to_tsvector.
CREATE INDEX "knowledge_chunks_fts_idx" ON "knowledge_chunks" USING gin (to_tsvector('russian', "chunk_text"));--> statement-breakpoint
CREATE INDEX "knowledge_documents_fts_idx" ON "knowledge_documents" USING gin (to_tsvector('russian', coalesce("title", '') || ' ' || coalesce("parsed_text", '')));--> statement-breakpoint
CREATE INDEX "knowledge_documents_tags_idx" ON "knowledge_documents" USING gin ("tags" jsonb_path_ops);
