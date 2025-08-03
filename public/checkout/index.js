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
        summaryDiv.innerHTML = `
            <p><strong>Subtotal:</strong> $${summary.subtotal.toFixed(2)}</p>
            <p><strong>Product Discounts:</strong> -$${summary.productDiscountTotal.toFixed(2)}</p>
            <p><strong>Shipping Cost:</strong> $${summary.shippingCost.toFixed(2)}</p>
            <hr>
            <p><strong>Total:</strong> $${summary.finalTotal.toFixed(2)}</p>
        `;
    })
    .catch(error => {
        console.error("Error fetching checkout summary:", error);
        document.getElementById("checkout-summary").textContent = "Failed to load summary.";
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
        window.location.href = "/orders.html"; // Redirect to order history
    })
    .catch(error => {
        console.error("Error placing order:", error);
        alert("Failed to place order.");
    });
}
