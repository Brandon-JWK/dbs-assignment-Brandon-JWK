window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");
    const memberId = localStorage.getItem("memberId");

    if (!token || !memberId) {
        alert("Please log in first.");
        window.location.href = "/login.html";
        return;
    }

    const checkoutButton = document.getElementById("checkout-button");
    checkoutButton.addEventListener("click", function () {
        window.location.href = "/checkout/index.html"; 
    });

    fetchCartItems(memberId, token)
        .then(() => fetchCartSummary(memberId, token));
});

function fetchCartItems(memberId, token) {
    return fetch(`/carts/${memberId}`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);
        const cartItems = body.cartItems;
        const tbody = document.querySelector("#cart-items-tbody");
        tbody.innerHTML = "";

        cartItems.forEach(cartItem => {
            const row = document.createElement("tr");
            row.classList.add("product");

            const descriptionCell = document.createElement("td");
            const countryCell = document.createElement("td");
            const subTotalCell = document.createElement("td");
            const unitPriceCell = document.createElement("td");
            const quantityCell = document.createElement("td");
            const updateButtonCell = document.createElement("td");
            const deleteButtonCell = document.createElement("td");

            descriptionCell.textContent = cartItem.product.description;
            countryCell.textContent = cartItem.product.country;
            unitPriceCell.textContent = cartItem.product.unitPrice;
            subTotalCell.textContent = (cartItem.product.unitPrice * cartItem.quantity).toFixed(2);

            const quantityInput = document.createElement("input");
            quantityInput.type = "number";
            quantityInput.value = cartItem.quantity;
            quantityCell.appendChild(quantityInput);

            const updateButton = document.createElement("button");
            updateButton.textContent = "Update";
            updateButton.addEventListener("click", function () {
                updateCartItem(cartItem.id, quantityInput.value, token);
            });

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.addEventListener("click", function () {
                deleteCartItem(cartItem.id, token);
            });

            updateButtonCell.appendChild(updateButton);
            deleteButtonCell.appendChild(deleteButton);

            row.append(descriptionCell, countryCell, subTotalCell, unitPriceCell, quantityCell, updateButtonCell, deleteButtonCell);
            tbody.appendChild(row);
        });
    })
    .catch(error => console.error(error));
}

function fetchCartSummary(memberId, token) {
    return fetch(`/carts/summary/${memberId}`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);
        const cartSummary = body.cartSummary;
        const cartSummaryDiv = document.querySelector("#cart-summary");
        cartSummaryDiv.innerHTML = `
            <p><strong>Total Quantity:</strong> ${cartSummary.totalItems}</p>
            <p><strong>Total Checkout Price:</strong> $${cartSummary.totalPrice.toFixed(2)}</p>
        `;
    })
    .catch(error => console.error(error));
}

function updateCartItem(cartItemId, quantity, token) {
    fetch(`/carts/update/${cartItemId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ quantity: parseInt(quantity) })
    })
    .then(response => response.json())
    .then(() => {
        alert("Quantity updated successfully");
        const memberId = localStorage.getItem("memberId");
        fetchCartSummary(memberId, token);
    })
    .catch(console.error);
}

function deleteCartItem(cartItemId, token) {
    fetch(`/carts/delete/${cartItemId}`, {
        method: 'DELETE',
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
    .then(() => location.reload())
    .catch(console.error);
}