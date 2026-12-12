// Decodes the user ID (memberId/userId/id) from a JWT token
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

// Fetches all reviews written by the currently logged-in user
function fetchUserReviews() {
    const token = localStorage.getItem("token");

    // Validate token presence
    if (!token) {
        alert("You must be logged in to view reviews.");
        return;
    }

    const memberId = fetchUserIdFromToken(token);

    // Validate extracted memberId
    if (!memberId || typeof memberId !== "number" || memberId <= 0) {
        alert("Invalid or expired login token. Please log in again.");
        return;
    }

    // Fetch user's reviews from backend
    fetch(`/reviews/retrieve/all/${memberId}`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
        .then(response => response.json())
        .then(reviews => {
            // Validate response format
            if (!Array.isArray(reviews)) {
                throw new Error("Invalid response format: expected an array of reviews.");
            }

            const reviewContainer = document.getElementById("review-container");
            reviewContainer.innerHTML = "";

            // If no reviews, display friendly message
            if (reviews.length === 0) {
                reviewContainer.innerHTML = "<p>You have not submitted any reviews yet.</p>";
                return;
            }

            // Render each review in the DOM
            reviews.forEach(review => {
                console.log("Each review object:", review);

                // Validate critical fields
                if (
                    !review.reviewId ||
                    !review.productName ||
                    typeof review.rating !== "number" ||
                    typeof review.reviewText !== "string"
                ) {
                    console.warn("Skipping invalid review object:", review);
                    return;
                }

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

                // Store review in localStorage for update
                reviewDiv.querySelector(".update-button").addEventListener("click", function () {
                    localStorage.setItem("reviewToUpdate", JSON.stringify(review));
                    window.location.href = "/review/update";
                });

                // Store review in localStorage for delete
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

// Run fetchUserReviews once the DOM is fully loaded
document.addEventListener("DOMContentLoaded", fetchUserReviews);