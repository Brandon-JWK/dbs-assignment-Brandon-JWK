window.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('token');
  const memberId = localStorage.getItem('memberId'); // not sent to server
  const cartProductId = localStorage.getItem('cartProductId');

  if (!token || !memberId) {
    alert('Please log in first.');
    window.location.href = '/login.html';
    return;
  }

  // Pre-fill productId from local storage
  const productIdInput = document.querySelector('#productId');
  if (productIdInput) productIdInput.value = cartProductId || '';

  const form = document.getElementById('add-to-cart-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const productId = parseInt(document.querySelector('#productId').value, 10);
    const quantity = parseInt(document.querySelector('#quantity').value, 10);

    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity <= 0) {
      alert('Please enter valid product and quantity.');
      return;
    }

    try {
      await addToCart({ productId, quantity }, token);
      alert('Item added to cart successfully!');
      window.location.href = '/cart/retrieve/all/index.html';
    } catch (err) {
      // Handle duplicate line item explicitly; everything else is a normal error
      if (err.code === 'DUPLICATE_ITEM') {
        alert('This product is already in your cart. Please update the quantity there.');
        window.location.href = '/cart/retrieve/all/index.html';
        return; // stop here so the success alert never shows
      }
      console.error('Error adding item:', err);
      alert(err.message || 'Failed to add item to cart.');
    }
  });
});

// ---- API helper: throw (no alerts) on non-OK so submit handler controls UI ----
async function addToCart({ productId, quantity }, token) {
  const resp = await fetch('/carts/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ productId, quantity }) // do NOT send memberId
  });

  // try to parse JSON body even on errors
  let body = {};
  try { body = await resp.json(); } catch {}

  if (!resp.ok) {
    const err = new Error(body?.error || `HTTP ${resp.status}`);
    if (resp.status === 409) err.code = 'DUPLICATE_ITEM';
    throw err;
  }

  return body;
}