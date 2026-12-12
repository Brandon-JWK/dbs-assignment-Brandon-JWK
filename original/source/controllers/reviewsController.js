const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR, DUPLICATE_TABLE_ERROR } = require('../errors');
const reviewsModel = require('../models/reviewsModel');

// Create a new review for a product by a member
module.exports.createReview = function createReview(req, res) {
    const { memberId, productId, rating, reviewText } = req.body;

    // Validate required fields
    if (!memberId || isNaN(parseInt(memberId))) {
        return res.status(400).json({ error: "Invalid or missing memberId" });
    }
    if (!productId || isNaN(parseInt(productId))) {
        return res.status(400).json({ error: "Invalid or missing productId" });
    }
    if (!rating || isNaN(parseInt(rating)) || parseInt(rating) < 1 || parseInt(rating) > 5) {
        return res.status(400).json({ error: "Rating must be a number between 1 and 5" });
    }
    if (!reviewText || typeof reviewText !== 'string' || reviewText.trim() === '') {
        return res.status(400).json({ error: "Review text cannot be empty" });
    }

    reviewsModel.createReview(
        parseInt(memberId),
        parseInt(productId),
        parseInt(rating),
        reviewText.trim()
    )
        .then(message => res.status(201).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};


// Get all reviews by a specific member
module.exports.getReviews = function getReviews(req, res) {
    const { memberId } = req.params;

    // Validate memberId
    if (!memberId || isNaN(parseInt(memberId))) {
        return res.status(400).json({ error: "Invalid or missing memberId" });
    }

    reviewsModel.getReviews(parseInt(memberId))
        .then(reviews => res.status(200).json(reviews))
        .catch(err => {
            if (err.message === EMPTY_RESULT_ERROR) {
                res.status(404).json({ message: 'No reviews found.' });
            } else {
                res.status(500).json({ error: err.message });
            }
        });
};


// Get all reviews for a specific product
module.exports.getReviewsByProduct = function (req, res) {
    const { productId } = req.params;

    // Validate productId
    if (!productId || isNaN(parseInt(productId))) {
        return res.status(400).json({ error: "Invalid or missing productId" });
    }

    reviewsModel.getReviewsByProduct(parseInt(productId))
        .then(reviews => res.status(200).json(reviews))
        .catch(err => {
            if (err.message === EMPTY_RESULT_ERROR) {
                res.status(404).json({ message: "No reviews found." });
            } else {
                res.status(500).json({ error: err.message });
            }
        });
};


// Update an existing review
module.exports.updateReview = function updateReview(req, res) {
    const { memberId, reviewId, rating, reviewText } = req.body;

    // Validate input
    if (!memberId || isNaN(parseInt(memberId))) {
        return res.status(400).json({ error: "Invalid or missing memberId" });
    }
    if (!reviewId || isNaN(parseInt(reviewId))) {
        return res.status(400).json({ error: "Invalid or missing reviewId" });
    }
    if (!rating || isNaN(parseInt(rating)) || parseInt(rating) < 1 || parseInt(rating) > 5) {
        return res.status(400).json({ error: "Rating must be a number between 1 and 5" });
    }
    if (!reviewText || typeof reviewText !== 'string' || reviewText.trim() === '') {
        return res.status(400).json({ error: "Review text cannot be empty" });
    }

    reviewsModel.updateReview(
        parseInt(memberId),
        parseInt(reviewId),
        parseInt(rating),
        reviewText.trim()
    )
        .then(message => res.status(200).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};


// Delete a review by a member
module.exports.deleteReview = function deleteReview(req, res) {
    const { memberId, reviewId } = req.body;

    // Validate input
    if (!memberId || isNaN(parseInt(memberId))) {
        return res.status(400).json({ error: "Invalid or missing memberId" });
    }
    if (!reviewId || isNaN(parseInt(reviewId))) {
        return res.status(400).json({ error: "Invalid or missing reviewId" });
    }

    reviewsModel.deleteReview(
        parseInt(memberId),
        parseInt(reviewId)
    )
        .then(message => res.status(200).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};