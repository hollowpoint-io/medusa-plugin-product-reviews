import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260918114010 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "product_review" drop constraint if exists "product_review_submission_key_unique";`);
    this.addSql(`alter table if exists "product_review" drop constraint if exists "product_review_source_source_id_unique";`);
    this.addSql(`create table if not exists "product_review" ("id" text not null, "product_id" text null, "display_name" text not null, "email" text null, "title" text null, "content" text not null, "rating" integer not null, "status" text check ("status" in ('pending', 'approved', 'rejected')) not null default 'pending', "verified" boolean not null default false, "verification_basis" text check ("verification_basis" in ('none', 'customer_email', 'source')) not null default 'none', "reviewed_at" timestamptz not null, "source" text not null default 'native', "source_id" text null, "source_hash" text null, "submission_key" text null, "moderation_reason" text null, "moderated_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_review_pkey" primary key ("id"), constraint product_review_rating_range check (rating >= 1 AND rating <= 5));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_review_deleted_at" ON "product_review" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_review_product_id_status_reviewed_at" ON "product_review" ("product_id", "status", "reviewed_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_review_source_source_id_unique" ON "product_review" ("source", "source_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_review_submission_key_unique" ON "product_review" ("submission_key") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "product_review" cascade;`);
  }

}
