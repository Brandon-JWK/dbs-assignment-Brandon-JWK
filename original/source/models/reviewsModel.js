const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

// Creates a new review for a product.
// Validates input and calls the Postgres stored function `create_review(member_id, product_id, rating, review_text)`.
module.exports.createReview = function createReview(memberId, productId, rating, reviewText) {
    // Validate IDs
    if (!Number.isInteger(memberId) || memberId <= 0) throw new Error("Invalid memberId");
    if (!Number.isInteger(productId) || productId <= 0) throw new Error("Invalid productId");

    // Validate rating (must be 1–5)
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Rating must be between 1 and 5");

    // Validate review text
    if (typeof reviewText !== 'string' || reviewText.trim() === '') throw new Error("Review text cannot be empty");

    const sql = `SELECT create_review($1, $2, $3, $4) AS message;`;
    return query(sql, [memberId, productId, rating, reviewText.trim()]).then(result => {
        const message = result.rows[0]?.message;
        if (message !== 'Review created successfully.') {
            throw new Error(message || "Unknown error while creating review");
        }
        return message;
    });
};

// Retrieves all reviews submitted by a specific member.
// Validates input and calls the Postgres function `get_reviews(member_id)`.
module.exports.getReviews = function getReviews(memberId) {
    // Validate memberId
    if (!Number.isInteger(memberId) || memberId <= 0) throw new Error("Invalid memberId");

    const sql = `SELECT * FROM get_reviews($1);`;
    return query(sql, [memberId]).then(result => result.rows);
};

// Retrieves all reviews for a specific product.
// Validates input and calls the Postgres function `get_reviews_by_product(product_id)`.
module.exports.getReviewsByProduct = function getReviewsByProduct(productId) {
    // Validate productId
    if (!Number.isInteger(productId) || productId <= 0) throw new Error("Invalid productId");

    const sql = `SELECT * FROM get_reviews_by_product($1);`;
    return query(sql, [productId]).then(result => {
        const rows = result.rows;
        if (rows.length === 0) {
            throw new Error(EMPTY_RESULT_ERROR);
        }
        return rows;
    });
};

// Updates an existing review.
// Validates input and calls the Postgres stored function `update_review(member_id, review_id, new_rating, new_text)`.
module.exports.updateReview = function updateReview(memberId, reviewId, newRating, newText) {
    // Validate IDs
    if (!Number.isInteger(memberId) || memberId <= 0) throw new Error("Invalid memberId");
    if (!Number.isInteger(reviewId) || reviewId <= 0) throw new Error("Invalid reviewId");

    // Validate rating
    if (!Number.isInteger(newRating) || newRating < 1 || newRating > 5) throw new Error("Rating must be between 1 and 5");

    // Validate review text
    if (typeof newText !== 'string' || newText.trim() === '') throw new Error("Review text cannot be empty");

    const sql = `SELECT update_review($1, $2, $3, $4) AS message;`;
    return query(sql, [memberId, reviewId, newRating, newText.trim()]).then(result => {
        const message = result.rows[0]?.message;
        if (message !== 'Review updated successfully.') {
            throw new Error(message || "Unknown error while updating review");
        }
        return message;
    });
};

// Deletes a review made by a member.
// Validates input and calls the Postgres stored function `delete_review(member_id, review_id)`.
module.exports.deleteReview = function deleteReview(memberId, reviewId) {
    // Validate IDs
    if (!Number.isInteger(memberId) || memberId <= 0) throw new Error("Invalid memberId");
    if (!Number.isInteger(reviewId) || reviewId <= 0) throw new Error("Invalid reviewId");

    const sql = `SELECT delete_review($1, $2) AS message;`;
    return query(sql, [memberId, reviewId]).then(result => {
        const message = result.rows[0]?.message;
        if (message !== 'Review deleted successfully.') {
            throw new Error(message || "Unknown error while deleting review");
        }
        return message;
    });
};