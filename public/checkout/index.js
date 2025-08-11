window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");
    const memberId = localStorage.getItem("memberId");

    if (!token || !memberId) {
        alert("Please log in first.");
        window.location.href = "/login.html";
        return;
    }

    fetchCheckoutSummary(memberId, token);

    const placeOrderButton = document.getElementById("place-order-button");
    placeOrderButton.addEventListener("click", function () {
        placeOrder(memberId, token);
    });
});

function fetchCheckoutSummary(memberId, token) {
    fetch(`/checkout/${memberId}`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);

        const summary = body.checkoutSummary;
        const summaryDiv = document.getElementById("checkout-summary");

        // Safely parse values
        const subtotal = Number(summary.subtotal || 0).toFixed(2);
        const discount = Number(summary.productDiscountTotal || 0).toFixed(2);
        const shipping = Number(summary.shippingCost || 0).toFixed(2);
        const total = Number(summary.finalTotal || 0).toFixed(2);

        // Build discounts list
        let discountsHtml = '';
        if (summary.appliedDiscounts && summary.appliedDiscounts.length > 0) {
            discountsHtml = `
                <p><strong>Applied Discounts:</strong></p>
                <ul>
                    ${summary.appliedDiscounts.map(desc => `<li>${desc}</li>`).join('')}
                </ul>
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
    })
    .catch(error => {
        console.error("Error fetching checkout summary:", error);
        document.getElementById("checkout-summary").textContent = 
            `Failed to load summary: ${error.message}`;
    });
}


function placeOrder(memberId, token) {
    fetch(`/checkout/place-order/${memberId}`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);
        alert(body.message);
        window.location.href = "/order/index.html"; 
    })
    .catch(error => {
        console.error("Error placing order:", error);
        alert("Failed to place order.");
    });
}
