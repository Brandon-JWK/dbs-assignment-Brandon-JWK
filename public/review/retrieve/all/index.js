function fetchUserIdFromToken(token) {
    try {
        const payloadBase64 = token.split('.')[1];
        const payload = JSON.parse(atob(payloadBase64));
        return payload.memberId || payload.userId || payload.id;
    } catch (e) {
        console.error("Invalid token", e);
        return null;
    }
}

function fetchUserReviews() {
    const token = localStorage.getItem("token");
    const memberId = fetchUserIdFromToken(token);

    if (!token || !memberId) {
        alert("You must be logged in to view reviews.");
        return;
    }

    fetch(`/reviews/retrieve/all/${memberId}`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
        .then(response => response.json())
        .then(reviews => {
            if (!Array.isArray(reviews)) {
                throw new Error("Invalid response format");
            }

            const reviewContainer = document.getElementById("review-container");
            reviewContainer.innerHTML = "";

            if (reviews.length === 0) {
                reviewContainer.innerHTML = "<p>You have not submitted any reviews yet.</p>";
                return;
            }

            reviews.forEach(review => {
                console.log("Each review object:", review);
                const reviewDiv = document.createElement("div");
                reviewDiv.classList.add("review-row");

                const stars = "⭐".repeat(review.rating);

                reviewDiv.innerHTML = `
                    <h3>Review ID: ${review.reviewId}</h3>
                    <p><strong>Product Name:</strong> ${review.productName}</p>
                    <p><strong>Rating:</strong> ${stars}</p>
                    <p><strong>Review Text:</strong> ${review.reviewText}</p>
                    <p><strong>Last Updated:</strong> ${review.lastUpdated ? new Date(review.lastUpdated).toLocaleString() : "N/A"}</p>
                    <button class="update-button">Update</button>
                    <button class="delete-button">Delete</button>
                `;

                reviewDiv.querySelector(".update-button").addEventListener("click", function () {
                    localStorage.setItem("reviewToUpdate", JSON.stringify(review));
                    window.location.href = "/review/update";
                });

                reviewDiv.querySelector(".delete-button").addEventListener("click", function () {
                    localStorage.setItem("reviewToDelete", JSON.stringify(review));
                    window.location.href = "/review/delete";
                });

                reviewContainer.appendChild(reviewDiv);
            });
        })
        .catch(error => {
            console.error("Failed to load reviews:", error);
            const reviewContainer = document.getElementById("review-container");
            reviewContainer.innerHTML = `<p class="error">Unable to load reviews: ${error.message}</p>`;
        });
}

document.addEventListener("DOMContentLoaded", fetchUserReviews);