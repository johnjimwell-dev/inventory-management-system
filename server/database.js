import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Database } from 'node:sqlite'

const serverDirectory = path.dirname(fileURLToPath(import.meta.url))
const dataDirectory = path.resolve(serverDirectory, '../data')

mkdirSync(dataDirectory, { recursive: true })

// Open the local SQLite database file
const database = new Database(path.join(dataDirectory, 'inventory.sqlite'))

// Enforce relationships between products, variants, and stock movements
database.exec('PRAGMA foreign_keys = ON')

// Create the tables if they do not already exist
database.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS variants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id),
    sku TEXT NOT NULL UNIQUE,
    color TEXT NOT NULL,
    size TEXT NOT NULL,
    stock INTEGER NOT NULL CHECK (stock >= 0),
    reorder_at INTEGER NOT NULL CHECK (reorder_at >= 0)
  );

  CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    variant_id INTEGER NOT NULL REFERENCES variants(id),
    direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`)

// Add demo clothing variants only when the database is empty
const variantCount = database
  .prepare('SELECT COUNT(*) AS count FROM variants')
  .get().count

if (variantCount === 0) {
  const seedVariants = [
    { product: 'Classic Tee', sku: 'TEE-BLK-M', color: 'Black', size: 'M', stock: 12, reorderAt: 5 },
    { product: 'Classic Tee', sku: 'TEE-BLK-L', color: 'Black', size: 'L', stock: 3, reorderAt: 5 },
    { product: 'Classic Tee', sku: 'TEE-WHT-S', color: 'White', size: 'S', stock: 8, reorderAt: 4 },
    { product: 'Everyday Hoodie', sku: 'HDY-NVY-M', color: 'Navy', size: 'M', stock: 7, reorderAt: 3 },
    { product: 'Everyday Hoodie', sku: 'HDY-NVY-L', color: 'Navy', size: 'L', stock: 2, reorderAt: 3 },
    { product: 'Straight Jeans', sku: 'JNS-IND-30', color: 'Indigo', size: '30', stock: 5, reorderAt: 5 },
    { product: 'Linen Dress', sku: 'DRS-SGE-S', color: 'Sage', size: 'S', stock: 9, reorderAt: 3 },
  ]

  const addProduct = database.prepare(
    'INSERT OR IGNORE INTO products (name) VALUES (?)'
  )
  const findProduct = database.prepare(
    'SELECT id FROM products WHERE name = ?'
  )
  const addVariant = database.prepare(`
    INSERT INTO variants (product_id, sku, color, size, stock, reorder_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `)

  for (const variant of seedVariants) {
    addProduct.run(variant.product)
    const productId = findProduct.get(variant.product).id

    addVariant.run(
      productId,
      variant.sku,
      variant.color,
      variant.size,
      variant.stock,
      variant.reorderAt
    )
  }
}

export default database