function decodeToken(token) {
    try {
        const payload = token.split('.')[1];
        return JSON.parse(atob(payload));
    } catch (e) {
        console.error("Invalid token", e);
        return null;
    }
}

document.addEventListener('DOMContentLoaded', async function () {
    const token = localStorage.getItem("token");
    const productId = localStorage.getItem("productId");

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

        reviewDiv.querySelector(`#comment-form-${review.reviewId}`).addEventListener('submit', async function (e) {
            e.preventDefault();
            const textarea = this.querySelector('textarea');
            const commentText = textarea.value.trim();

            if (!commentText) {
                alert("Comment cannot be empty.");
                return;
            }

            try {
                const response = await fetch('/comments/create', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        reviewId: review.reviewId,
                        commentText: commentText
                    })
                });

                const result = await response.json();
                if (response.ok) {
                    textarea.value = ""; 
                    const commentsContainer = document.getElementById(`comments-container-${review.reviewId}`);
                    commentsContainer.innerHTML = ""; 
                    await fetchAndRenderComments(review, token); 
                } else {
                    alert(result.error || "Failed to post comment");
                }
            } catch (error) {
                console.error("Error posting comment:", error);
            }
        });

        document.querySelector("#reviews-container").appendChild(reviewDiv);
        return review; 
    });
}

function getUserIdFromToken(token) {
    try {
        const payloadBase64 = token.split('.')[1];
        const payload = JSON.parse(atob(payloadBase64));
        return payload.memberId;
    } catch (e) {
        console.error("Invalid token:", e);
        return null;
    }
}

async function fetchAndRenderComments(review, token) {
    const commentsContainer = document.getElementById(`comments-container-${review.reviewId}`);

    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const loggedInMemberId = payload.memberId;

        const response = await fetch(`/comments/retrieve/all/${review.reviewId}`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        let comments = await response.json();

        if (!Array.isArray(comments) || comments.length === 0) {
            commentsContainer.innerHTML = "<p>No comments found.</p>";
            return;
        }

        // Normalize keys and ensure integers are parsed
        comments = comments.map(comment => ({
            commentId: parseInt(comment.id),
            memberId: parseInt(comment.memberId),
            username: comment.username,
            commentText: comment.commentText,
            createdAt: comment.createdAt,
            parentCommentId: parseInt(comment.parentCommentId)
        }));

        // Build comment tree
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

        // Clear container
        commentsContainer.innerHTML = "";

        // Recursive render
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

            // Delete button if user is author
            if (comment.memberId === loggedInMemberId) {
                const deleteBtn = document.createElement("button");
                deleteBtn.textContent = "Delete Comment";

                deleteBtn.addEventListener("click", async () => {
                    const commentId = parseInt(comment.commentId);
                    if (!commentId || isNaN(commentId)) {
                        alert("Invalid comment ID.");
                        console.error("Invalid commentId:", commentId);
                        return;
                    }

                    try {
                        const res = await fetch("/comments/delete", {
                            method: "DELETE",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${token}`
                            },
                            body: JSON.stringify({ commentId }) // sends { "commentId": 123 }
                        });

                        const result = await res.json();
                        if (res.ok) {
                            await fetchAndRenderComments(review, token); // Refresh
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

            // Reply form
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
                        await fetchAndRenderComments(review, token); // Refresh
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

            // Recursively render children
            comment.children.forEach(child => renderComment(child, depth + 1));
        }

        // Render root comments
        rootComments.forEach(comment => renderComment(comment));
    } catch (error) {
        console.error("Error fetching comments:", error);
        commentsContainer.innerHTML = `<p class="error">Failed to load comments.</p>`;
    }
}