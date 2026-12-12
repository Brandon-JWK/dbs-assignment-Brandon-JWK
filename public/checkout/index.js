async function readResponse(response) {
    const body = await response.json();
    if (!response.ok) {
        const error = new Error(body.error || 'Checkout is temporarily unavailable.');
        error.code = body.code;
        error.status = response.status;
        throw error;
    }
    return body;
}

const money = amount => '$' + Number(amount).toFixed(2);

function startCheckout() {
    const token = localStorage.getItem('token');
    const memberId = localStorage.getItem('memberId');
    if (!token || !memberId) return;

    const headers = { Authorization: 'Bearer ' + token };
    const memberPath = encodeURIComponent(memberId);
    const button = document.getElementById('place-order-button');
    const summaryTitle = document.getElementById('summary-title');
    const summaryMessage = document.getElementById('summary-message');
    const totals = document.getElementById('checkout-totals');
    const discounts = document.getElementById('discounts');
    const orderResult = document.getElementById('order-result');
    const viewOrders = document.getElementById('view-orders');

    async function refreshSummary() {
        totals.hidden = true;
        discounts.hidden = true;
        summaryMessage.hidden = false;
        summaryMessage.textContent = 'Loading summary…';
        try {
            const { checkoutSummary: summary } = await fetch('/checkout/' + memberPath, { headers }).then(readResponse);
            document.getElementById('subtotal').textContent = money(summary.subtotal);
            document.getElementById('discount').textContent = Number(summary.productDiscountTotal)
                ? '−' + money(summary.productDiscountTotal) : money(0);
            document.getElementById('shipping').textContent = money(summary.shippingCost);
            document.getElementById('estimate').textContent = money(summary.finalTotal);
            discounts.replaceChildren(...summary.appliedDiscounts.map(description => {
                const item = document.createElement('li');
                item.textContent = description;
                return item;
            }));
            discounts.hidden = !discounts.childElementCount;
            summaryMessage.hidden = true;
            totals.hidden = false;
            button.disabled = false;
        } catch (error) {
            summaryMessage.textContent = error.status === 404
                ? 'Your cart is empty.'
                : 'Couldn’t load the order summary. Return to your cart or reload this page.';
            button.disabled = true;
        }
    }

    button.addEventListener('click', async () => {
        button.disabled = true;
        button.textContent = 'Placing order…';
        try {
            const outcome = await fetch('/checkout/place-order/' + memberPath, { method: 'POST', headers })
                .then(readResponse);
            orderResult.textContent = outcome.message;
            orderResult.dataset.tone = 'success';
            viewOrders.hidden = false;
        } catch (error) {
            orderResult.textContent = error.code === 'NO_ITEMS_ORDERED' || error.code === 'EMPTY_CART'
                ? error.message
                : 'We couldn’t confirm the result. Check your orders and cart before trying again.';
            orderResult.dataset.tone = 'warning';
            viewOrders.hidden = false;
        }
        summaryTitle.textContent = 'Remaining cart';
        orderResult.hidden = false;
        orderResult.focus();
        await refreshSummary();
        button.textContent = 'Place order';
    });

    refreshSummary();
}

startCheckout();
