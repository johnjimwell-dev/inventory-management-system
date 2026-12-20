import { useState } from 'react'
import './App.css'

// Sample clothing variants for the first dashboard view
const initialVariants = [
  {
    id: 1,
    product: 'Classic Tee',
    sku: 'TEE-BLK-M',
    color: 'Black',
    size: 'M',
    stock: 12,
    reorderAt: 5,
  },
  {
    id: 2,
    product: 'Classic Tee',
    sku: 'TEE-BLK-L',
    color: 'Black',
    size: 'L',
    stock: 3,
    reorderAt: 5,
  },
]

// Starting values for a new clothing variant
const blankVariant = {
  product: '',
  sku: '',
  color: '',
  size: '',
  stock: '',
  reorderAt: '',
}

// Blank values for a new stock adjustment
const blankAdjustment = {
  direction: 'in',
  quantity: '',
  reason: '',
}

function App() {

  // Keep the current inventory in React state
  const [variants, setVariants] = useState(initialVariants)

  // Track whether the add-variant form is visible
  const [isFormOpen, setIsFormOpen] = useState(false)

  // Store what the user types into the form
  const [formData, setFormData] = useState(blankVariant)

  // Show validation feedback in the add-variant form
  const [formError, setFormError] = useState('')

  // Store the variant currently selected for a stock adjustment
  const [adjustingVariant, setAdjustingVariant] = useState(null)
  // Store the adjustment form values
  const [adjustment, setAdjustment] = useState(blankAdjustment)

  // Keep a temporary record of stock changes
  const [movements, setMovements] = useState([])

  // Show an error if a stock-out amount is too large
  const [adjustmentError, setAdjustmentError] = useState('')

  // Store the search text and stock filter selection
  const [searchTerm, setSearchTerm] = useState('')
  const [stockFilter, setStockFilter] = useState('all')

  // Open the add-variant form with clean values
  function openVariantForm() {
    setFormData(blankVariant)
    setFormError('')
    setIsFormOpen(true)
  }

  // Close the add-variant form and clear its values
  function closeVariantForm() {
    setIsFormOpen(false)
    setFormData(blankVariant)
    setFormError('')
  }

  // Open a clean adjustment form for the selected variant
  function openAdjustmentForm(variant) {
    setAdjustingVariant(variant)
    setAdjustment(blankAdjustment)
    setAdjustmentError('')
  }

  // Close the form and clear its old values
  function closeAdjustmentForm() {
    setAdjustingVariant(null)
    setAdjustment(blankAdjustment)
    setAdjustmentError('')
  }

  // Update a field in the stock adjustment form
  function handleAdjustmentChange(event) {
    const { name, value } = event.target

    setAdjustment((current) => ({
      ...current,
      [name]: value,
    }))
    setAdjustmentError('')
  }

  // Apply a stock-in or stock-out adjustment
  function handleStockAdjustment(event) {
    event.preventDefault()

    if (!adjustingVariant) return

    const quantity = Number(adjustment.quantity)
    if (!Number.isInteger(quantity) || quantity < 1 || !adjustment.reason.trim()) {
      setAdjustmentError('Enter a whole-number quantity and a reason.')
      return
    }

    const change = adjustment.direction === 'in' ? quantity : -quantity
    const updatedStock = adjustingVariant.stock + change

    if (updatedStock < 0) {
      setAdjustmentError('Stock out cannot be greater than the current stock.')
      return
    }

    setVariants((current) =>
      current.map((variant) =>
        variant.id === adjustingVariant.id
          ? { ...variant, stock: updatedStock }
          : variant
      )
    )

    // Keep a temporary record of why the stock changed
    setMovements((current) => [
      {
        id: Date.now(),
        variantId: adjustingVariant.id,
        product: adjustingVariant.product,
        sku: adjustingVariant.sku,
        direction: adjustment.direction,
        quantity,
        reason: adjustment.reason.trim(),
        date: new Date().toLocaleString(),
      },
      ...current,
    ])

    closeAdjustmentForm()
  }
  // Update the matching form field as the user types
  function handleFormChange(event) {
    const { name, value } = event.target

    setFormData((current) => ({
      ...current,
      [name]: value,
    }))
  }

  // Add a new clothing variant after validating its SKU and quantities
  function handleAddVariant(event) {
    event.preventDefault()

    const sku = formData.sku.trim().toUpperCase()
    const stock = Number(formData.stock)
    const reorderAt = Number(formData.reorderAt)

    if (variants.some((variant) => variant.sku.toUpperCase() === sku)) {
      setFormError('That SKU already exists. Enter a unique SKU.')
      return
    }

    if (
      !Number.isInteger(stock) ||
      stock < 0 ||
      !Number.isInteger(reorderAt) ||
      reorderAt < 0
    ) {
      setFormError('Stock and reorder levels must be whole numbers of zero or more.')
      return
    }

    const newVariant = {
      id: Date.now(),
      product: formData.product.trim(),
      sku,
      color: formData.color.trim(),
      size: formData.size.trim(),
      stock,
      reorderAt,
    }

    setVariants((current) => [...current, newVariant])
    closeVariantForm()
  }
  // Filter table rows by product details and stock level
  const filteredVariants = variants.filter((variant) => {
    const searchableText =
      `${variant.product} ${variant.sku} ${variant.color} ${variant.size}`.toLowerCase()

    const matchesSearch = searchableText.includes(searchTerm.trim().toLowerCase())

    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'low' && variant.stock <= variant.reorderAt) ||
      (stockFilter === 'healthy' && variant.stock > variant.reorderAt)

    return matchesSearch && matchesStock
  })

  // Count unique clothing styles
  const totalStyles = new Set(variants.map((variant) => variant.product)).size

  // Add the stock quantities across all variants
  const totalUnits = variants.reduce(
    (total, variant) => total + variant.stock,
    0
  )

  // Count variants at or below their reorder threshold
  const lowStockCount = variants.filter(
    (variant) => variant.stock <= variant.reorderAt
  ).length

  return (
    <main>
      {/* Brand and page heading */}
      <header>
        <p>MARSHALL CO.</p>
        <h1>Inventory</h1>
        <button type="button" onClick={openVariantForm}>
          Add variant
        </button>
      </header>

      {/* Form for adding one size-and-color variant */}
      {isFormOpen && (
        <section aria-labelledby="add-variant-title">
          <h2 id="add-variant-title">Add a clothing variant</h2>

          <form onSubmit={handleAddVariant}>
            <label>
              Product name
              <input
                name="product"
                value={formData.product}
                onChange={handleFormChange}
                required
              />
            </label>

            <label>
              SKU
              <input
                name="sku"
                value={formData.sku}
                onChange={handleFormChange}
                required
              />
            </label>

            <label>
              Color
              <input
                name="color"
                value={formData.color}
                onChange={handleFormChange}
                required
              />
            </label>

            <label>
              Size
              <input
                name="size"
                value={formData.size}
                onChange={handleFormChange}
                required
              />
            </label>

            <label>
              In stock
              <input
                type="number"
                name="stock"
                min="0"
                step="1"
                value={formData.stock}
                onChange={handleFormChange}
                required
              />
            </label>

            <label>
              Reorder at
              <input
                type="number"
                name="reorderAt"
                min="0"
                step="1"
                value={formData.reorderAt}
                onChange={handleFormChange}
                required
              />
            </label>

            {formError && <p role="alert">{formError}</p>}

            <button type="button" onClick={closeVariantForm}>
              Cancel
            </button>
            <button type="submit">Save variant</button>
          </form>
        </section>
      )}

      {/* Inventory summary cards */}
      <section aria-labelledby="summary-title">
        <h2 id="summary-title">STOCK OVERVIEW</h2>

        <div className="summary-cards">
          <article className="summary-card">
            <h3>Product styles</h3>
            <p>{totalStyles}</p>
          </article>

          <article className="summary-card">
            <h3>Units in stock</h3>
            <p>{totalUnits}</p>
          </article>

          <article className="summary-card">
            <h3>Low-stock variants</h3>
            <p>{lowStockCount}</p>
          </article>
        </div>
      </section>

      {/* Product and variant stock table */}
      <section aria-labelledby="products-title">
        <h2 id="products-title">Products and variants</h2>
        {/* Search and filter the displayed variants */}
        <div className="inventory-controls">
          <label>
            Search inventory
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Product, SKU, color, or size"
            />
          </label>

          <label>
            Stock status
            <select
              value={stockFilter}
              onChange={(event) => setStockFilter(event.target.value)}
            >
              <option value="all">All variants</option>
              <option value="low">Needs reorder</option>
              <option value="healthy">Above reorder level</option>
            </select>
          </label>
        </div>

        <table>
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">SKU</th>
              <th scope="col">Color</th>
              <th scope="col">Size</th>
              <th scope="col">In stock</th>
              <th scope="col">Reorder at</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>

          <tbody>
            {/* Render one table row for each size-and-color variant */}
            {filteredVariants.map((variant) => (
              <tr key={variant.id}>
                <td>{variant.product}</td>
                <td>{variant.sku}</td>
                <td>{variant.color}</td>
                <td>{variant.size}</td>
                <td>{variant.stock}</td>
                <td>{variant.reorderAt}</td>
                <td>
                  <button
                    type="button"
                    onClick={() => openAdjustmentForm(variant)}
                  >
                    Adjust stock
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Form for recording a stock change */}
      {adjustingVariant && (
        <section aria-labelledby="adjust-stock-title">
          <h3 id="adjust-stock-title">
            Adjust {adjustingVariant.product} — {adjustingVariant.color}, size{' '}
            {adjustingVariant.size}
          </h3>

          <p>Current stock: {adjustingVariant.stock}</p>

          <form onSubmit={handleStockAdjustment}>
            <label>
              Direction
              <select
                name="direction"
                value={adjustment.direction}
                onChange={handleAdjustmentChange}
              >
                <option value="in">Stock in</option>
                <option value="out">Stock out</option>
              </select>
            </label>

            <label>
              Quantity
              <input
                type="number"
                name="quantity"
                min="1"
                step="1"
                value={adjustment.quantity}
                onChange={handleAdjustmentChange}
                required
              />
            </label>

            <label>
              Reason
              <input
                name="reason"
                value={adjustment.reason}
                onChange={handleAdjustmentChange}
                placeholder="For example: supplier delivery"
                required
              />
            </label>

            {adjustmentError && <p role="alert">{adjustmentError}</p>}

            <button type="button" onClick={closeAdjustmentForm}>
              Cancel
            </button>
            <button type="submit">Save adjustment</button>
          </form>
        </section>
      )}
      {/* Show recent stock changes recorded during this session */}
      {movements.length > 0 && (
        <section aria-labelledby="activity-title">
          <h2 id="activity-title">Recent stock activity</h2>

          <ul>
            {movements.slice(0, 5).map((movement) => (
              <li key={movement.id}>
                <strong>{movement.product}</strong>
                <span>SKU: {movement.sku}</span>
                <span>
                  {movement.direction === 'in' ? '+' : '−'}
                  {movement.quantity} units
                </span>
                <span>{movement.reason}</span>
                <time>{movement.date}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

export default App