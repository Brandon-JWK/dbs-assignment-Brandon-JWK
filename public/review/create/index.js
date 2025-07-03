window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");

    // --- Decode token to extract memberId ---
    function getMemberIdFromToken(token) {
        if (!token) return null;
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload.id || payload.memberId;
    }

    const memberId = getMemberIdFromToken(token);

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
                if (saleOrder.status !== 'COMPLETED') return; 

                const row = document.createElement("tr");
                row.classList.add("product");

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
    form.addEventListener("submit", function (event) {
        event.preventDefault();

        const productId = document.querySelector("#productId").value.trim();
        const rating = document.querySelector("#rating").value.trim();
        const reviewText = document.querySelector("#reviewText").value.trim();

        if (!productId || !rating || !reviewText) {
            return alert("All fields are required.");
        }

        if (!memberId) {
            return alert("Could not identify member. Please log in again.");
        }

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