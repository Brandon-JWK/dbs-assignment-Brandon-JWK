// you can modify the code 
// you will need to add code to handle the form submission

window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");
    const review = JSON.parse(localStorage.getItem("reviewToDelete"));

    if (!token || !review) {
        alert("No review selected or not logged in.");
        window.location.href = "/review/retrieve/all/";
        return;
    }

    // Decode member ID from token
    function getMemberIdFromToken(token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            return payload.memberId || payload.userId || payload.id;
        } catch (e) {
            console.error("Invalid token", e);
            return null;
        }
    }

    const memberId = getMemberIdFromToken(token);
    if (!memberId) {
        alert("Invalid token. Please log in again.");
        window.location.href = "/login.html";
        return;
    }

    // Display review details
    const reviewDetails = document.getElementById("review-details");
    reviewDetails.innerHTML = `
        <h3>Are you sure you want to delete this review?</h3>
        <p><strong>Product:</strong> ${review.productName}</p>
        <p><strong>Rating:</strong> ${"⭐".repeat(review.rating)}</p>
        <p><strong>Review:</strong> ${review.reviewText}</p>
        <p><strong>Last Updated:</strong> ${review.lastUpdated ? new Date(review.lastUpdated).toLocaleString() : "N/A"}</p>
        <button id="confirm-delete">Yes, Delete</button>
        <button id="cancel-delete">Cancel</button>
    `;

    document.getElementById("confirm-delete").addEventListener("click", function () {
        fetch("/reviews/delete", {
            method: "DELETE", 
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                memberId,
                reviewId: review.reviewId
            })
        })
            .then(response => response.json())
            .then(data => {
                if (data.error) throw new Error(data.error);
                alert("Review deleted successfully.");
                localStorage.removeItem("reviewToDelete");
                window.location.href = "/review/retrieve/all/";
            })
            .catch(err => {
                console.error("Failed to delete review:", err);
                alert("Failed to delete review: " + err.message);
            });
    });

    document.getElementById("cancel-delete").addEventListener("click", function () {
        localStorage.removeItem("reviewToDelete");
        window.location.href = "/review/retrieve/all/";
    });
});