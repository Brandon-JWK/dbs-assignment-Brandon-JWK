window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const reviewData = JSON.parse(localStorage.getItem('reviewToUpdate'));

    // Validate presence of token 
    if (!token) {
        alert("You must be logged in.");
        window.location.href = "/login.html";
        return;
    }

    // Decode JWT to extract memberId 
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

    // Validate extracted memberId 
    if (!memberId || typeof memberId !== 'number' || memberId <= 0) {
        alert("Invalid token. Please log in again.");
        window.location.href = "/login.html";
        return;
    }

    // Validate presence of review data 
    if (
        !reviewData ||
        typeof reviewData.reviewId !== 'number' ||
        typeof reviewData.rating !== 'number' ||
        typeof reviewData.reviewText !== 'string'
    ) {
        alert("No valid review selected for update.");
        window.location.href = "/review/retrieve/all/";
        return;
    }

    // Pre-fill update form with existing review data
    const form = document.querySelector('form');
    form.querySelector('input[name=reviewId]').value = reviewData.reviewId;
    form.querySelector('select[name=rating]').value = reviewData.rating;
    form.querySelector('textarea[name=reviewText]').value = reviewData.reviewText;

    // Handle form submission to update review ---
    form.addEventListener('submit', function (event) {
        event.preventDefault();

        const reviewId = parseInt(form.querySelector('input[name=reviewId]').value.trim());
        const rating = parseInt(form.querySelector('select[name=rating]').value.trim());
        const reviewText = form.querySelector('textarea[name=reviewText]').value.trim();

        // Validate inputs 
        if (!reviewId || isNaN(reviewId) || reviewId <= 0) {
            return alert("Invalid review ID.");
        }

        if (!rating || isNaN(rating) || rating < 1 || rating > 5) {
            return alert("Rating must be between 1 and 5.");
        }

        if (!reviewText) {
            return alert("Review text cannot be empty.");
        }

        // Send update request to backend 
        fetch("/reviews/update", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                memberId,
                reviewId,
                rating,
                reviewText
            })
        })
            .then(response => response.json())
            .then(data => {
                if (data.error) throw new Error(data.error);
                alert("Review updated successfully!");
                localStorage.removeItem("reviewToUpdate");
                window.location.href = "/review/retrieve/all/";
            })
            .catch(error => {
                console.error("Review update failed:", error);
                alert("Failed to update review: " + error.message);
            });
    });
});