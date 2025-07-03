window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const reviewData = JSON.parse(localStorage.getItem('reviewToUpdate'));

    if (!token) {
        alert("You must be logged in.");
        window.location.href = "/login.html";
        return;
    }

    // --- Decode token to get memberId ---
    function getMemberIdFromToken(token) {
        if (!token) return null;
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload.id || payload.memberId;
    }

    const memberId = getMemberIdFromToken(token);
    if (!memberId) {
        alert("Invalid token. Please log in again.");
        window.location.href = "/login.html";
        return;
    }

    if (!reviewData) {
        alert("No review selected for update.");
        window.location.href = "/review/retrieve/all/";
        return;
    }

    // Pre-fill form
    const form = document.querySelector('form');
    form.querySelector('input[name=reviewId]').value = reviewData.reviewId;
    form.querySelector('select[name=rating]').value = reviewData.rating;
    form.querySelector('textarea[name=reviewText]').value = reviewData.reviewText;

    // Submit updated review
    form.addEventListener('submit', function (event) {
        event.preventDefault();

        const reviewId = form.querySelector('input[name=reviewId]').value.trim();
        const rating = form.querySelector('select[name=rating]').value.trim();
        const reviewText = form.querySelector('textarea[name=reviewText]').value.trim();

        if (!reviewId || !rating || !reviewText) {
            alert("Please fill in all fields.");
            return;
        }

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
                console.error(error);
                alert("Failed to update review: " + error.message);
            });
    });
});