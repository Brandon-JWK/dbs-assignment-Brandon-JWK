// Decodes a JWT token and returns the payload object
function decodeToken(token) {
    try {
        const payload = token.split('.')[1];
        return JSON.parse(atob(payload));
    } catch (e) {
        console.error("Invalid token", e);
        return null;
    }
}

// Page entry point: Fetch product + reviews + comments after DOM loads
document.addEventListener('DOMContentLoaded', async function () {
    const token = localStorage.getItem("token");
    const productId = localStorage.getItem("productId");

    // Validate required data
    if (!token || !productId) {
        console.error("Missing token or productId");
        return;
    }

    try {
        await fetchProduct(productId, token);
        const reviews = await fetchReviewsByProduct(productId, token);
        for (const review of reviews) {
            await fetchAndRenderComments(review, token);
        }
    } catch (err) {
        console.error("Error rendering page:", err);
    }
});

// Fetch product details and display in a table
async function fetchProduct(productId, token) {
    const response = await fetch(`/products/${productId}`, {
        headers: { Authorization: `Bearer ${token}` }
    });

    const body = await response.json();
    if (body.error) throw new Error(body.error);

    const product = body.product;
    const tbody = document.querySelector("#product-tbody");
    const row = document.createElement("tr");
    row.innerHTML = `
        <td>${product.name}</td>
        <td>${product.description}</td>
        <td>${product.unitPrice}</td>
        <td>${product.country}</td>
        <td>${product.productType}</td>
        <td><img src="${product.imageUrl}" alt="Product Image" style="width: 50px;"></td>
        <td>${new Date(product.manufacturedOn).toLocaleString()}</td>
    `;
    tbody.appendChild(row);
}

// Fetch all reviews for the selected product and render them
async function fetchReviewsByProduct(productId, token) {
    const response = await fetch(`/reviews/retrieve/by-product/${productId}`, {
        headers: { Authorization: `Bearer ${token}` }
    });

    const reviews = await response.json();
    if (!Array.isArray(reviews)) throw new Error("Invalid reviews data");

    const reviewsContainer = document.querySelector("#reviews-container");
    reviewsContainer.innerHTML = "";

    return reviews.map(review => {
        const reviewDiv = document.createElement("div");
        reviewDiv.classList.add("review-row");

        const stars = "⭐".repeat(review.rating);

        reviewDiv.innerHTML = `
            <h3>Member Username: ${review.username}</h3>
            <p>Rating: ${stars}</p>
            <p>Review Text: ${review.reviewText}</p>
            <p>Last Updated: ${new Date(review.lastUpdated).toLocaleString()}</p>
            <div id="comments-container-${review.reviewId}" class="comments-box" style="margin-left: 20px; border: 1px solid #ccc; padding: 10px;"></div>
            <form id="comment-form-${review.reviewId}" class="comment-form" style="margin-top: 10px;">
                <textarea name="commentText" rows="2" style="width: 95%;" placeholder="Write a comment..."></textarea><br>
                <button type="submit">Post Comment</button>
            </form>
        `;

        // Handle posting new comment
        reviewDiv.querySelector(`#comment-form-${review.reviewId}`).addEventListener('submit', async function (e) {
            e.preventDefault();
            const textarea = this.querySelector('textarea');
            const commentText = textarea.value.trim();

            if (!commentText) {
                alert("Comment cannot be empty.");
                return;
            }

            try {
                const res = await fetch('/comments/create', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        reviewId: review.reviewId,
                        commentText
                    })
                });

                const result = await res.json();
                if (res.ok) {
                    alert("Comment created successfully!");
                    textarea.value = "";
                    const container = document.getElementById(`comments-container-${review.reviewId}`);
                    container.innerHTML = "";
                    await fetchAndRenderComments(review, token);
                } else {
                    alert(result.error || "Failed to post comment");
                }
            } catch (error) {
                console.error("Error posting comment:", error);
            }
        });

        reviewsContainer.appendChild(reviewDiv);
        return review;
    });
}

// Fetch and render all comments for a given review (with nesting)
async function fetchAndRenderComments(review, token) {
    const commentsContainer = document.getElementById(`comments-container-${review.reviewId}`);

    try {
        const payload = decodeToken(token);
        const loggedInMemberId = payload?.memberId;
        if (!loggedInMemberId) throw new Error("Missing memberId in token");

        const response = await fetch(`/comments/retrieve/all/${review.reviewId}`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        let comments = await response.json();

        if (!Array.isArray(comments) || comments.length === 0) {
            commentsContainer.innerHTML = "<p>No comments found.</p>";
            return;
        }

        // Normalize comment structure
        comments = comments.map(comment => ({
            commentId: parseInt(comment.id),
            memberId: parseInt(comment.memberId),
            username: comment.username,
            commentText: comment.commentText,
            createdAt: comment.createdAt,
            parentCommentId: parseInt(comment.parentCommentId)
        }));

        // Create a comment tree (nested structure)
        const commentMap = {};
        comments.forEach(comment => {
            comment.children = [];
            commentMap[comment.commentId] = comment;
        });

        const rootComments = [];
        comments.forEach(comment => {
            if (comment.parentCommentId && commentMap[comment.parentCommentId]) {
                commentMap[comment.parentCommentId].children.push(comment);
            } else {
                rootComments.push(comment);
            }
        });

        // Clear existing comments
        commentsContainer.innerHTML = "";

        // Recursively render comment threads
        function renderComment(comment, depth = 0) {
            const commentDiv = document.createElement("div");
            commentDiv.style.marginTop = "8px";
            commentDiv.style.paddingLeft = `${depth * 20}px`;
            commentDiv.style.borderLeft = depth > 0 ? "2px solid #ccc" : "none";
            commentDiv.style.marginBottom = "8px";
            commentDiv.style.fontSize = depth > 0 ? "0.95em" : "1em";

            commentDiv.innerHTML = `
                <p><strong>${comment.username}:</strong> ${comment.commentText}</p>
                <p style="font-size: small;">Posted on: ${new Date(comment.createdAt).toLocaleString()}</p>
            `;

            // Allow delete if comment was posted by logged-in user
            if (comment.memberId === loggedInMemberId) {
                const deleteBtn = document.createElement("button");
                deleteBtn.textContent = "Delete Comment";

                deleteBtn.addEventListener("click", async () => {
                    const commentId = parseInt(comment.commentId);
                    if (!commentId || isNaN(commentId)) {
                        alert("Invalid comment ID.");
                        return;
                    }

                    try {
                        const res = await fetch("/comments/delete", {
                            method: "DELETE",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${token}`
                            },
                            body: JSON.stringify({ commentId })
                        });

                        const result = await res.json();
                        if (res.ok) {
                            await fetchAndRenderComments(review, token);
                            alert("Comment deleted successfully!");
                        } else {
                            alert(result.error || "Failed to delete comment.");
                        }
                    } catch (err) {
                        console.error("Delete error:", err);
                        alert("Error deleting comment.");
                    }
                });

                commentDiv.appendChild(deleteBtn);
            }

            // Add reply form below each comment
            const replyForm = document.createElement("form");
            replyForm.innerHTML = `
                <input type="text" placeholder="Reply..." required style="margin-top: 5px; margin-right: 5px;">
                <button type="submit">Reply</button>
            `;
            replyForm.addEventListener("submit", async (e) => {
                e.preventDefault();
                const input = replyForm.querySelector("input");
                const commentText = input.value.trim();
                if (!commentText) return;

                try {
                    const res = await fetch("/comments/create", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            reviewId: review.reviewId,
                            commentText,
                            parentCommentId: comment.commentId
                        })
                    });

                    const result = await res.json();
                    if (res.ok) {
                        await fetchAndRenderComments(review, token);
                    } else {
                        alert(result.error || "Failed to post reply.");
                    }
                } catch (err) {
                    console.error("Reply error:", err);
                    alert("Error posting reply.");
                }
            });

            commentDiv.appendChild(replyForm);
            commentsContainer.appendChild(commentDiv);

            // Render children comments recursively
            comment.children.forEach(child => renderComment(child, depth + 1));
        }

        rootComments.forEach(comment => renderComment(comment));
    } catch (error) {
        console.error("Error fetching comments:", error);
        commentsContainer.innerHTML = `<p class="error">Failed to load comments.</p>`;
    }
}