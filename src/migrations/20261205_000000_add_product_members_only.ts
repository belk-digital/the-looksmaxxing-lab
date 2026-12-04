import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * "Members only" checkbox on products: one new column, products.members_only.
 *
 * Until now a product was members-only because of its ADDRESS (it contained "spray", "tirzepatide" or "semaglutide").
 * The column is created with that same rule applied, so exactly the same products stay members-only; from then on only
 * the checkbox in the admin decides.
 *
 * The ticking happens ONLY while the column is being created. Running this again does nothing, so it can never undo a
 * change staff have made in the admin. No other column, row or table is touched.
 *
 * Safe order: 1) run this migration  2) deploy the new code. (The new code deployed first cannot read products at all.)
 */
export const MIGRATION_NAME = '20261205_000000_add_product_members_only'

export const MEMBERS_ONLY_UP_STATEMENTS: string[] = [
  `DO $$ BEGIN
     IF NOT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'members_only'
     ) THEN
       ALTER TABLE "products" ADD COLUMN "members_only" boolean DEFAULT false;
       UPDATE "products" SET "members_only" = true
        WHERE lower("slug") LIKE '%spray%' OR lower("slug") LIKE '%tirzepatide%' OR lower("slug") LIKE '%semaglutide%';
     END IF;
   END $$`,
]

/** Objects this migration creates (used by the runner's dry-run and post-check). */
export const EXPECTED_NEW_TABLES: string[] = []
export const EXPECTED_NEW_COLUMNS: [string, string][] = [['products', 'members_only']]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const statement of MEMBERS_ONLY_UP_STATEMENTS) {
    await db.execute(sql.raw(statement))
  }
}

/** Removes ONLY what this migration added. */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql.raw(`ALTER TABLE "products" DROP COLUMN IF EXISTS "members_only"`))
}
