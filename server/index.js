import express from 'express'
import database from './database.js'

const app = express()
const port = 3001

// Allow the API to read JSON request bodies
app.use(express.json())

// Confirm that the backend is running
app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

// Return every clothing variant with its product style name
app.get('/api/variants', (_request, response) => {
  const variants = database
    .prepare(`
      SELECT
        variants.id,
        products.name AS product,
        variants.sku,
        variants.color,
        variants.size,
        variants.stock,
        variants.reorder_at AS reorderAt
      FROM variants
      JOIN products ON products.id = variants.product_id
      ORDER BY products.name, variants.color, variants.size
    `)
    .all()

  response.json(variants)
})

// Return saved stock movements, newest first
app.get('/api/stock-movements', (_request, response) => {
  const movements = database
    .prepare(`
      SELECT
        stock_movements.id,
        stock_movements.variant_id AS variantId,
        products.name AS product,
        variants.sku,
        stock_movements.direction,
        stock_movements.quantity,
        stock_movements.reason,
        stock_movements.created_at AS date
      FROM stock_movements
      JOIN variants ON variants.id = stock_movements.variant_id
      JOIN products ON products.id = variants.product_id
      ORDER BY stock_movements.id DESC
    `)
    .all()

  response.json(movements)
})

// Adjust a variant's stock and save the movement
app.post('/api/variants/:id/adjust-stock', (request, response) => {
  const variantId = Number(request.params.id)
  const body = request.body ?? {}
  const direction = String(body.direction ?? '')
  const quantity = Number(body.quantity)
  const reason = String(body.reason ?? '').trim()

  // Validate the variant ID, movement direction, quantity, and reason
  if (
    !Number.isInteger(variantId) ||
    variantId < 1 ||
    !['in', 'out'].includes(direction) ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    !reason
  ) {
    return response.status(400).json({
      error: 'Enter a valid direction, whole-number quantity, and reason.',
    })
  }

  // Find the variant before starting the stock update
  const currentVariant = database
    .prepare('SELECT id, stock FROM variants WHERE id = ?')
    .get(variantId)

  if (!currentVariant) {
    return response.status(404).json({
      error: 'Variant not found.',
    })
  }

  const updatedStock =
    direction === 'in'
      ? currentVariant.stock + quantity
      : currentVariant.stock - quantity

  // Prevent stock from becoming negative
  if (updatedStock < 0) {
    return response.status(400).json({
      error: 'Stock out cannot be greater than the current stock.',
    })
  }

  try {
    database.exec('BEGIN')

    // Save the new stock quantity
    database
      .prepare('UPDATE variants SET stock = ? WHERE id = ?')
      .run(updatedStock, variantId)

    // Save why and how the stock changed
    const movementResult = database
      .prepare(`
        INSERT INTO stock_movements (variant_id, direction, quantity, reason)
        VALUES (?, ?, ?, ?)
      `)
      .run(variantId, direction, quantity, reason)

    database.exec('COMMIT')

    // Return the updated variant and the saved stock movement
    const updatedVariant = database
      .prepare(`
        SELECT
          variants.id,
          products.name AS product,
          variants.sku,
          variants.color,
          variants.size,
          variants.stock,
          variants.reorder_at AS reorderAt
        FROM variants
        JOIN products ON products.id = variants.product_id
        WHERE variants.id = ?
      `)
      .get(variantId)

    const savedMovement = database
      .prepare(`
        SELECT
          id,
          variant_id AS variantId,
          direction,
          quantity,
          reason,
          created_at AS date
        FROM stock_movements
        WHERE id = ?
      `)
      .get(Number(movementResult.lastInsertRowid))

    return response.json({
      variant: updatedVariant,
      movement: savedMovement,
    })
  } catch (error) {
    database.exec('ROLLBACK')
    console.error('Could not adjust stock:', error)

    return response.status(500).json({
      error: 'Could not save the stock adjustment.',
    })
  }
})

// Save a new clothing size-and-color variant
app.post('/api/variants', (request, response) => {
  const body = request.body ?? {}

  const product = String(body.product ?? '').trim()
  const sku = String(body.sku ?? '').trim().toUpperCase()
  const color = String(body.color ?? '').trim()
  const size = String(body.size ?? '').trim()
  const stock = Number(body.stock)
  const reorderAt = Number(body.reorderAt)

  // Validate the required fields and whole-number quantities
  if (
    !product ||
    !sku ||
    !color ||
    !size ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    !Number.isInteger(reorderAt) ||
    reorderAt < 0
  ) {
    return response.status(400).json({
      error: 'Enter the product, SKU, color, size, and valid stock levels.',
    })
  }

  // Reject SKUs that are already in use
  const existingVariant = database
    .prepare('SELECT id FROM variants WHERE sku = ?')
    .get(sku)

  if (existingVariant) {
    return response.status(409).json({
      error: 'That SKU already exists.',
    })
  }

  try {
    database.exec('BEGIN')

    // Reuse the style record, or create it for a new product name
    let productRecord = database
      .prepare('SELECT id FROM products WHERE name = ? COLLATE NOCASE')
      .get(product)

    if (!productRecord) {
      database.prepare('INSERT INTO products (name) VALUES (?)').run(product)
      productRecord = database
        .prepare('SELECT id FROM products WHERE name = ? COLLATE NOCASE')
        .get(product)
    }

    const result = database
      .prepare(`
        INSERT INTO variants (product_id, sku, color, size, stock, reorder_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(productRecord.id, sku, color, size, stock, reorderAt)

    database.exec('COMMIT')

    const savedVariant = database
      .prepare(`
        SELECT
          variants.id,
          products.name AS product,
          variants.sku,
          variants.color,
          variants.size,
          variants.stock,
          variants.reorder_at AS reorderAt
        FROM variants
        JOIN products ON products.id = variants.product_id
        WHERE variants.id = ?
      `)
      .get(Number(result.lastInsertRowid))

    return response.status(201).json(savedVariant)
  } catch (error) {
    database.exec('ROLLBACK')
    console.error('Could not save variant:', error)

    return response.status(500).json({
      error: 'Could not save the variant.',
    })
  }
})

// Start the API server on your computer
app.listen(port, '127.0.0.1', () => {
  console.log(`API running at http://127.0.0.1:${port}`)
})