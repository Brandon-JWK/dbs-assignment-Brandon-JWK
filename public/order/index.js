window.addEventListener('DOMContentLoaded', async () => {
  const token = localStorage.getItem('token');
  if (!token) {
    alert('Please log in first.');
    window.location.href = '/login.html';
    return;
  }

  try {
    const res = await fetch('/saleOrders/member', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Failed to load orders');

    const rows = body.orders || [];
    const tbody = document.getElementById('orders-tbody');
    tbody.innerHTML = '';

    rows.forEach(r => {
      const tr = document.createElement('tr');

      // r has columns from your join:
      // s = sale_order_item, o = sale_order, p = product, m = member
      console.log(r)
      const orderId = r.saleOrderId;
      const orderDatetime = r.orderDatetime;
      const status = r.status;
      const productName = r.name || r.description; // whichever you prefer to display
      const qty = Number(r.quantity);
      const unitPrice = Number(r.unitPrice);
      const lineTotal = (qty * unitPrice).toFixed(2);

      tr.innerHTML = `
        <td>${orderId}</td>
        <td>${orderDatetime}</td>
        <td>${status || ''}</td>
        <td>${productName || ''}</td>
        <td>${qty}</td>
        <td>$${unitPrice.toFixed(2)}</td>
        <td>$${lineTotal}</td>
      `;
      tbody.appendChild(tr);
    });

  } catch (err) {
    console.error(err);
    alert(err.message);
  }
});
