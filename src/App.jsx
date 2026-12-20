import { useEffect, useState } from 'react'
import './App.css'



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

  // Inventory will be loaded from the API
  const [variants, setVariants] = useState([])

  // Track the initial API request
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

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

  // Store saved stock activity from the API
  const [movements, setMovements] = useState([])

  // Show an error if a stock-out amount is too large
  const [adjustmentError, setAdjustmentError] = useState('')

  // Store the search text and stock filter selection
  const [searchTerm, setSearchTerm] = useState('')
  const [stockFilter, setStockFilter] = useState('all')

  // Load saved variants from the API when the dashboard opens
  // Load inventory and saved stock activity when the dashboard opens
  useEffect(() => {
    async function loadDashboardData() {
      try {
        const [variantsResponse, movementsResponse] = await Promise.all([
          fetch('/api/variants'),
          fetch('/api/stock-movements'),
        ])

        if (!variantsResponse.ok) {
          throw new Error('Could not load inventory.')
        }

        if (!movementsResponse.ok) {
          throw new Error('Could not load stock activity.')
        }

        const variantsData = await variantsResponse.json()
        const movementsData = await movementsResponse.json()

        setVariants(variantsData)

        // Convert the database timestamp into a readable local date and time
        setMovements(
          movementsData.map((movement) => ({
            ...movement,
            date: new Date(
              `${movement.date.replace(' ', 'T')}Z`
            ).toLocaleString(),
          }))
        )
      } catch (error) {
        setLoadError(error.message)
      } finally {
        setIsLoading(false)
      }
    }

    loadDashboardData()
  }, [])

  // Scroll to the adjustment form after it appears
useEffect(() => {
  if (!adjustingVariant) return

  document
    .getElementById('adjust-stock-section')
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}, [adjustingVariant])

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
  // Save a stock-in or stock-out adjustment through the API
  async function handleStockAdjustment(event) {
    event.preventDefault()

    if (!adjustingVariant) return

    setAdjustmentError('')

    const quantity = Number(adjustment.quantity)
    const reason = adjustment.reason.trim()

    // Validate the quantity and reason before sending the request
    if (!Number.isInteger(quantity) || quantity < 1 || !reason) {
      setAdjustmentError('Enter a whole-number quantity and a reason.')
      return
    }

    try {
      const response = await fetch(
        `/api/variants/${adjustingVariant.id}/adjust-stock`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            direction: adjustment.direction,
            quantity,
            reason,
          }),
        }
      )

      const result = await response.json()

      // Show the API's validation message, such as when stock-out is too large
      if (!response.ok) {
        setAdjustmentError(result.error || 'Could not save the stock adjustment.')
        return
      }

      // Update the displayed stock with the value saved by the API
      setVariants((current) =>
        current.map((variant) =>
          variant.id === result.variant.id ? result.variant : variant
        )
      )

      // Add the saved movement to the recent activity list
      setMovements((current) => [
        {
          id: result.movement.id,
          variantId: result.movement.variantId,
          product: adjustingVariant.product,
          sku: adjustingVariant.sku,
          direction: result.movement.direction,
          quantity: result.movement.quantity,
          reason: result.movement.reason,
          date: new Date(
            `${result.movement.date.replace(' ', 'T')}Z`
          ).toLocaleString(),
        },
        ...current,
      ])

      closeAdjustmentForm()
    } catch (error) {
      setAdjustmentError(
        'Could not reach the API. Check that the server is running.'
      )
    }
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
  // Save a new variant through the API
  async function handleAddVariant(event) {
    event.preventDefault()
    setFormError('')

    const newVariant = {
      product: formData.product.trim(),
      sku: formData.sku.trim().toUpperCase(),
      color: formData.color.trim(),
      size: formData.size.trim(),
      stock: Number(formData.stock),
      reorderAt: Number(formData.reorderAt),
    }

    try {
      const response = await fetch('/api/variants', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newVariant),
      })

      const result = await response.json()

      if (!response.ok) {
        setFormError(result.error || 'Could not save the variant.')
        return
      }

      // Add the database response to the visible inventory
      setVariants((current) => [...current, result])
      closeVariantForm()
    } catch (error) {
      setFormError('Could not reach the API. Check that the server is running.')
    }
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
        {/* Show the status of the initial inventory request */}
        {isLoading && <p>Loading inventory…</p>}
        {loadError && <p role="alert">{loadError}</p>}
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
        <section id="adjust-stock-section" aria-labelledby="adjust-stock-title">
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