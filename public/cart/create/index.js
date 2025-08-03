window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");
    const memberId = localStorage.getItem("memberId");
    const cartProductId = localStorage.getItem("cartProductId");

    if (!token || !memberId) {
        alert("Please log in first.");
        window.location.href = "/login.html";
        return;
    }

    // Pre-fill productId from local storage
    document.querySelector("#productId").value = cartProductId || "";

    const form = document.getElementById("add-to-cart-form");
    form.addEventListener("submit", function (e) {
        e.preventDefault();

        const productId = parseInt(document.querySelector("#productId").value);
        const quantity = parseInt(document.querySelector("#quantity").value);

        if (!productId || !quantity || quantity <= 0) {
            alert("Please enter valid product and quantity.");
            return;
        }

        fetch('/carts/add', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ memberId: parseInt(memberId), productId, quantity })
        })
        .then(response => response.json())
        .then(body => {
            if (body.error) throw new Error(body.error);
            alert("Item added to cart successfully!");
            window.location.href = "/cart/retrieve/all/index.html"; // redirect to cart
        })
        .catch(error => {
            console.error("Error adding item:", error);
            alert("Failed to add item to cart.");
        });
    });
});