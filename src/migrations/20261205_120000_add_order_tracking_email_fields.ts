import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * "Your order has shipped" email (src/lib/orders/trackingEmail.ts): 4 new, empty columns on "orders". ADDITIVE ONLY.
 * Existing orders keep NULL, so nothing is emailed for them until someone changes their tracking link.
 * Safe order: 1) run this migration  2) deploy the new code. (New code deployed first cannot place or open orders.)
 */
export const MIGRATION_NAME = '20261205_120000_add_order_tracking_email_fields'

export const TRACKING_EMAIL_UP_STATEMENTS: string[] = [
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "tracking_emailed_at" timestamp(3) with time zone`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "tracking_emailed_links" varchar`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "skip_tracking_email" boolean`,
  `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "resend_tracking_email" boolean`,
]

/** Objects this migration creates (used by the runner's dry-run and post-check). */
export const EXPECTED_NEW_TABLES: string[] = []
export const EXPECTED_NEW_COLUMNS: [string, string][] = [
  ['orders', 'tracking_emailed_at'],
  ['orders', 'tracking_emailed_links'],
  ['orders', 'skip_tracking_email'],
  ['orders', 'resend_tracking_email'],
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const statement of TRACKING_EMAIL_UP_STATEMENTS) {
    await db.execute(sql.raw(statement))
  }
}

/** Removes ONLY what this migration added. */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const column of ['resend_tracking_email', 'skip_tracking_email', 'tracking_emailed_links', 'tracking_emailed_at']) {
    await db.execute(sql.raw(`ALTER TABLE "orders" DROP COLUMN IF EXISTS "${column}"`))
  }
}
