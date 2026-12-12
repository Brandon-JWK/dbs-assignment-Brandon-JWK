window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");

    // Extracts memberId from JWT token payload
    function getMemberIdFromToken(token) {
        if (!token) return null;
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            return payload.id || payload.memberId;
        } catch (err) {
            console.error("Invalid token format");
            return null;
        }
    }

    const memberId = getMemberIdFromToken(token);

    // Fetch sale orders and render them in the table
    fetch('/saleOrders', {
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
        .then(response => response.json())
        .then(body => {
            if (body.error) throw new Error(body.error);

            const saleOrders = body.saleOrders;
            if (!Array.isArray(saleOrders)) {
                throw new Error("Invalid response: saleOrders is not an array.");
            }

            const tbody = document.querySelector("#product-tbody");

            saleOrders.forEach(saleOrder => {
                // Only show completed orders
                if (saleOrder.status !== 'COMPLETED') return;

                const row = document.createElement("tr");
                row.classList.add("product");

                // Render each product's details in a row
                row.innerHTML = `
                    <td>${saleOrder.name}</td>
                    <td>${saleOrder.description}</td>
                    <td><img src="${saleOrder.imageUrl}" alt="Product Image" width="50" height="50"></td>
                    <td>${saleOrder.unitPrice}</td>
                    <td>${saleOrder.quantity}</td>
                    <td>${saleOrder.country}</td>
                    <td>${saleOrder.saleOrderId}</td>
                    <td>${new Date(saleOrder.orderDatetime).toLocaleString()}</td>
                    <td>${saleOrder.status}</td>
                    <td><button class="create-review-btn">Create Review</button></td>
                `;

                // Pre-fill product ID when 'Create Review' button is clicked
                row.querySelector(".create-review-btn").addEventListener("click", () => {
                    document.querySelector("#review-product-id").textContent = saleOrder.name;
                    document.querySelector("#productId").value = saleOrder.productId;
                });

                tbody.appendChild(row);
            });
        })
        .catch(error => {
            console.error(error);
            alert("Failed to load sale orders: " + error.message);
        });

    const form = document.querySelector("form");

    // Handles form submission to create a review
    form.addEventListener("submit", function (event) {
        event.preventDefault();

        const productId = parseInt(document.querySelector("#productId").value.trim());
        const rating = parseInt(document.querySelector("#rating").value.trim());
        const reviewText = document.querySelector("#reviewText").value.trim();

        // Basic client-side validation
        if (!productId || isNaN(productId) || productId <= 0) {
            return alert("Invalid or missing product.");
        }

        if (!rating || isNaN(rating) || rating < 1 || rating > 5) {
            return alert("Rating must be a number between 1 and 5.");
        }

        if (!reviewText) {
            return alert("Review text cannot be empty.");
        }

        if (!memberId) {
            return alert("Could not identify member. Please log in again.");
        }

        // Send review creation request to server
        fetch("/reviews/create", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ memberId, productId, rating, reviewText })
        })
            .then(response => response.json())
            .then(data => {
                if (data.error) throw new Error(data.error);
                alert("Review created successfully!");
                form.reset();
                document.querySelector("#review-product-id").textContent = "";
            })
            .catch(error => {
                console.error(error);
                alert("Failed to create review: " + error.message);
            });
    });
});