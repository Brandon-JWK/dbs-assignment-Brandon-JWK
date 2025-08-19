window.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('token');
  const memberId = localStorage.getItem('memberId'); 

  if (!token || !memberId) {
    alert('Please log in first.');
    window.location.href = '/login.html';
    return;
  }

  const checkoutButton = document.getElementById('checkout-button');
  if (checkoutButton) {
    checkoutButton.addEventListener('click', () => {
      window.location.href = '/checkout/index.html';
    });
  }

  // Initial load
  fetchCartItems(memberId, token)
    .then(() => fetchCartSummary(memberId, token))
    .catch(err => showError(err.message));
});

// -------- API helpers --------
function authHeaders(token) {
  return { Authorization: `Bearer ${token}` };
}

function handleJson(response) {
  return response.json().then(body => {
    if (!response.ok) {
      const msg = body?.error || `HTTP ${response.status}`;
      throw new Error(msg);
    }
    return body;
  });
}

function currency(n) {
  const num = typeof n === 'number' ? n : parseFloat(n);
  return isNaN(num) ? '0.00' : num.toFixed(2);
}

function showError(msg) {
  console.error(msg);
  alert(msg);
}

// -------- Fetch + Render items --------
function fetchCartItems(memberId, token) {
  // NOTE: if you later change your routes to not include memberId, switch to `/carts`
  return fetch(`/carts/${memberId}`, { headers: authHeaders(token) })
    .then(handleJson)
    .then(body => {
      if (body.error) throw new Error(body.error);
      renderCartItems(body.cartItems, token);
    })
    .catch(err => {
      // Empty cart will be 404 from controller; show a friendly message
      const tbody = document.querySelector('#cart-items-tbody');
      if (tbody) {
        tbody.innerHTML = `
          <tr><td colspan="7" style="text-align:center;padding:16px;">
            ${err.message.includes('No items') ? 'Your cart is empty.' : 'Failed to load cart items.'}
          </td></tr>`;
      }
      throw err;
    });
}

function renderCartItems(cartItems, token) {
  const tbody = document.querySelector('#cart-items-tbody');
  tbody.innerHTML = '';

  cartItems.forEach(cartItem => {
    const row = document.createElement('tr');
    row.classList.add('product');
    row.dataset.id = cartItem.id;

    const nameCell = document.createElement('td');
    const descriptionCell = document.createElement('td');
    const countryCell = document.createElement('td');
    const subTotalCell = document.createElement('td');
    const unitPriceCell = document.createElement('td');
    const quantityCell = document.createElement('td');
    const updateButtonCell = document.createElement('td');
    const deleteButtonCell = document.createElement('td');

    nameCell.textContent = cartItem.product.name;
    descriptionCell.textContent = cartItem.product.description;
    countryCell.textContent = cartItem.product.country;
    unitPriceCell.textContent = currency(cartItem.product.unitPrice);

    const subTotal = parseFloat(cartItem.product.unitPrice) * cartItem.quantity;
    subTotalCell.textContent = currency(subTotal);

    const quantityInput = document.createElement('input');
    quantityInput.type = 'number';
    quantityInput.min = '1';
    quantityInput.value = cartItem.quantity;
    quantityInput.inputMode = 'numeric';
    quantityCell.appendChild(quantityInput);

    const updateButton = document.createElement('button');
    updateButton.textContent = 'Update';
    updateButton.addEventListener('click', async () => {
      updateButton.disabled = true;
      try {
        await updateCartItem(cartItem.id, parseInt(quantityInput.value, 10), token);
        // update row subtotal & refresh summary
        const newSub = parseFloat(cartItem.product.unitPrice) * parseInt(quantityInput.value, 10);
        subTotalCell.textContent = currency(newSub);
        const memberId = localStorage.getItem('memberId');
        await fetchCartSummary(memberId, token);
        alert('Quantity updated successfully');
      } catch (e) {
        showError(e.message);
        // optionally reset input value back to previous known good
        quantityInput.value = cartItem.quantity;
      } finally {
        updateButton.disabled = false;
      }
    });

    const deleteButton = document.createElement('button');
    deleteButton.textContent = 'Delete';
    deleteButton.addEventListener('click', async () => {
      if (!confirm('Remove this item from the cart?')) return;
      deleteButton.disabled = true;
      try {
        await deleteCartItem(cartItem.id, token);
        row.remove();
        const memberId = localStorage.getItem('memberId');
        await fetchCartSummary(memberId, token).catch(() => {
          // if cart now empty, clear summary
          const cartSummaryDiv = document.querySelector('#cart-summary');
          if (cartSummaryDiv) cartSummaryDiv.innerHTML = '<p>Your cart is empty.</p>';
        });
      } catch (e) {
        showError(e.message);
      } finally {
        deleteButton.disabled = false;
      }
    });

    updateButtonCell.appendChild(updateButton);
    deleteButtonCell.appendChild(deleteButton);

    row.append(
      nameCell,
      descriptionCell,
      countryCell,
      subTotalCell,
      unitPriceCell,
      quantityCell,
      updateButtonCell,
      deleteButtonCell
    );
    tbody.appendChild(row);
  });
}

// -------- Summary --------
function fetchCartSummary(memberId, token) {
  // NOTE: if you later change your routes to not include memberId, switch to `/carts/summary`
  return fetch(`/carts/summary/${memberId}`, { headers: authHeaders(token) })
    .then(handleJson)
    .then(body => {
      if (body.error) throw new Error(body.error);
      renderCartSummary(body.cartSummary);
    });
}

function renderCartSummary(cartSummary) {
  const cartSummaryDiv = document.querySelector('#cart-summary');
  if (!cartSummaryDiv) return;

  // Expecting { totalItems, totalPrice } from your model
  cartSummaryDiv.innerHTML = `
    <p><strong>Total Quantity:</strong> ${cartSummary.totalItems}</p>
    <p><strong>Total Checkout Price:</strong> $${currency(cartSummary.totalPrice)}</p>
  `;
}

// -------- Mutations --------
function updateCartItem(cartItemId, quantity, token) {
  return fetch(`/carts/update/${cartItemId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ quantity })
  }).then(handleJson);
}

function deleteCartItem(cartItemId, token) {
  return fetch(`/carts/delete/${cartItemId}`, {
    method: 'DELETE',
    headers: authHeaders(token)
  }).then(resp => {
    if (!resp.ok) return resp.json().then(b => { throw new Error(b?.error || `HTTP ${resp.status}`); });
  });
}
