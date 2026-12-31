/** The move to stock holds, run on data shaped like the old code left it. Needs TEST_DATABASE_URL (a throwaway server). */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { describe, expect, it } from "vitest";

const DB = process.env.TEST_DATABASE_URL;
const MIGRATIONS = join(process.cwd(), "prisma", "migrations");
const THIS = "20261231120000_stock_reservations";

describe.skipIf(!DB)("stock reservation migration", () => {
  it("returns the units of unpaid orders to stock and holds them instead, leaving everything else alone", async () => {
    const admin = new pg.Client({ connectionString: DB });
    await admin.connect();
    await admin.query("DROP DATABASE IF EXISTS lesparo_migration_test");
    await admin.query("CREATE DATABASE lesparo_migration_test");
    const url = new URL(DB!);
    url.pathname = "/lesparo_migration_test";
    const db = new pg.Client({ connectionString: url.toString() });
    await db.connect();
    try {
      const sql = (name: string) => readFileSync(join(MIGRATIONS, name, "migration.sql"), "utf8");
      await db.query("CREATE TABLE _prisma_migrations (id text)"); // made by Prisma itself on a real database
      for (const name of readdirSync(MIGRATIONS).filter((n) => n.startsWith("2026") && n < THIS).sort()) await db.query(sql(name));

      await db.query(`INSERT INTO products (id, name, slug, track_inventory, updated_at) VALUES ('p', 'P', 'p', true, now())`);
      await db.query(`INSERT INTO product_stock (id, product_id, size, quantity, updated_at) VALUES ('s', 'p', 'M', 10, now())`);
      const order = async (id: string, method: string, status: string, payment: string, rzp: string | null) => {
        await db.query(
          `INSERT INTO retail_orders (id, order_number, idempotency_key, customer_name, email, phone, address_line, city, state, postcode, payment_method, status, payment_status, razorpay_order_id, subtotal, payment_due_at, updated_at)
           VALUES ($1,$1,$1,'n','e','p','a','c','s','1',$2,$3,$4,$5,1,now(),now())`,
          [id, method, status, payment, rzp],
        );
        await db.query(`INSERT INTO stock_movements (id, product_id, size, delta, quantity_after, reason, order_id) VALUES ($1,'p','M',-1,10,'order',$1)`, [id]);
      };
      await order("unpaid", "razorpay", "new", "pending", null);
      await order("opened", "razorpay", "new", "verifying", "order_1");
      await order("paid", "razorpay", "new", "paid", "order_2");
      await order("cod", "cod", "new", "pending", null);
      await order("confirmed", "razorpay", "confirmed", "pending", null);

      await db.query(sql(THIS));

      expect((await db.query("SELECT quantity FROM product_stock WHERE id = 's'")).rows[0].quantity).toBe(12);
      const holds = (await db.query("SELECT order_id, quantity, status, locked_at IS NOT NULL AS locked FROM stock_reservations ORDER BY order_id")).rows;
      expect(holds).toEqual([
        { order_id: "opened", quantity: 1, status: "active", locked: true },
        { order_id: "unpaid", quantity: 1, status: "active", locked: false },
      ]);
      expect((await db.query("SELECT order_id FROM stock_movements WHERE reason = 'order' ORDER BY 1")).rows.map((r) => r.order_id)).toEqual(["cod", "confirmed", "paid"]);
    } finally {
      await db.end();
      await admin.query("DROP DATABASE IF EXISTS lesparo_migration_test");
      await admin.end();
    }
  }, 120_000);
});
