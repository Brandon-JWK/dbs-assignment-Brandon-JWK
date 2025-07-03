const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR, DUPLICATE_TABLE_ERROR } = require('../errors');
const reviewsModel = require('../models/reviewsModel');

module.exports.createReview = function createReview(req, res) {
    const { memberId, productId, rating, reviewText } = req.body;

    reviewsModel.createReview(
        parseInt(memberId),
        parseInt(productId),
        parseInt(rating),
        reviewText
    )
        .then(message => res.status(201).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};



module.exports.getReviews = function getReviews(req, res) {
    const { memberId } = req.params;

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

module.exports.getReviewsByProduct = function (req, res) {
    const { productId } = req.params;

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

module.exports.updateReview = function updateReview(req, res) {
    const { memberId, reviewId, rating, reviewText } = req.body;

    reviewsModel.updateReview(
        parseInt(memberId),
        parseInt(reviewId),
        parseInt(rating),
        reviewText
    )
        .then(message => res.status(200).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};

module.exports.deleteReview = function deleteReview(req, res) {
    const { memberId, reviewId } = req.body;

    reviewsModel.deleteReview(
        parseInt(memberId),
        parseInt(reviewId)
    )
        .then(message => res.status(200).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};