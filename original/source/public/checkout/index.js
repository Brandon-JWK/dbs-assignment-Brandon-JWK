window.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('token');
  const memberId = localStorage.getItem('memberId');

  if (!token || !memberId) {
    alert('Please log in first.');
    window.location.href = '/login.html';
    return;
  }

  const placeOrderButton = document.getElementById('place-order-button');
  placeOrderButton.disabled = true; // disable until we know cart state

  // Load summary and enable/disable button accordingly
  fetchCheckoutSummary(memberId, token).then(hasItems => {
    placeOrderButton.disabled = !hasItems;
  });

  placeOrderButton.addEventListener('click', async () => {
    // Guard in case cart becomes empty between load and click
    if (!window.__cartHasItems) {
      alert('Your cart is empty. Add items before placing an order.');
      return;
    }
    try {
      const body = await placeOrder(memberId, token);
      alert(body.message);
      window.location.href = '/order/index.html';
    } catch (err) {
      // Handle known empty-cart error from backend
      if (err.code === 'EMPTY_CART' || /cart is empty/i.test(err.message)) {
        alert('Your cart is empty. Add items before placing an order.');
        // Optional: disable button again
        placeOrderButton.disabled = true;
        return;
      }
      console.error('Error placing order:', err);
      alert(err.message || 'Failed to place order.');
    }
  });
});

// ---------- helpers ----------

function authHeaders(token) {
  return { Authorization: `Bearer ${token}` };
}

async function handleJson(resp) {
  let body = {};
  try { body = await resp.json(); } catch {}
  if (!resp.ok) {
    const err = new Error(body?.error || `HTTP ${resp.status}`);
    err.status = resp.status;
    if (body?.code) err.code = body.code; // e.g., EMPTY_CART
    throw err;
  }
  return body;
}

function money(n) {
  const num = Number(n);
  return isNaN(num) ? '0.00' : num.toFixed(2);
}

// ---------- summary ----------

async function fetchCheckoutSummary(memberId, token) {
  const summaryDiv = document.getElementById('checkout-summary');
  summaryDiv.innerHTML = 'Loading...';

  try {
    // Keep your existing route shape
    const body = await fetch(`/checkout/${memberId}`, { headers: authHeaders(token) }).then(handleJson);

    const summary = body.checkoutSummary;
    // Safely parse values
    const subtotal = money(summary.subtotal || 0);
    const discount = money(summary.productDiscountTotal || 0);
    const shipping = money(summary.shippingCost || 0);
    const total = money(summary.finalTotal || 0);

    let discountsHtml = '';
    if (Array.isArray(summary.appliedDiscounts) && summary.appliedDiscounts.length > 0) {
      discountsHtml = `
        <p><strong>Applied Discounts:</strong></p>
        <ul>${summary.appliedDiscounts.map(desc => `<li>${desc}</li>`).join('')}</ul>
      `;
    } else {
      discountsHtml = `<p><em>No discounts applied</em></p>`;
    }

    summaryDiv.innerHTML = `
      <p><strong>Subtotal:</strong> $${subtotal}</p>
      ${discountsHtml}
      <p><strong>Product Discounts:</strong> -$${discount}</p>
      <p><strong>Shipping Cost:</strong> $${shipping}</p>
      <hr>
      <p><strong>Total:</strong> $${total}</p>
    `;

    window.__cartHasItems = true;
    return true; // has items
  } catch (err) {
    // If the backend sends 404/empty cart message, show a friendly message and keep button disabled
    console.warn('Checkout summary load failed:', err);
    if (err.status === 404 || /cart is empty/i.test(err.message)) {
      summaryDiv.innerHTML = `<p>Your cart is empty.</p>`;
    } else {
      summaryDiv.textContent = `Failed to load summary: ${err.message}`;
    }
    window.__cartHasItems = false;
    return false; // no items
  }
}

// ---------- place order ----------

async function placeOrder(memberId, token) {
  // Keep your existing route shape
  const resp = await fetch(`/checkout/place-order/${memberId}`, {
    method: 'POST',
    headers: authHeaders(token)
  });

  let body = {};
  try { body = await resp.json(); } catch {}

  if (!resp.ok) {
    const err = new Error(body?.error || `HTTP ${resp.status}`);
    err.status = resp.status;
    if (body?.code) err.code = body.code; // e.g., EMPTY_CART
    throw err;
  }

  return body;
}