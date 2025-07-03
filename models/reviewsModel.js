const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

module.exports.createReview = function createReview(memberId, productId, rating, reviewText) {
    const sql = `SELECT create_review($1, $2, $3, $4) AS message;`;
    return query(sql, [memberId, productId, rating, reviewText]).then(function (result) {
        const message = result.rows[0].message;
        if (message !== 'Review created successfully.') {
            throw new Error(message);
        }
        return message;
    });
};

module.exports.getReviews = function getReviews(memberId) {
    const sql = `SELECT * FROM get_reviews($1);`;
    return query(sql, [memberId]).then(function (result) {
        return result.rows;
    });
};

module.exports.getReviewsByProduct = function getReviewsByProduct(productId) {
    const sql = `SELECT * FROM get_reviews_by_product($1);`; // or your actual SQL/stored function
    return query(sql, [productId]).then(result => {
        const rows = result.rows;
        if (rows.length === 0) {
            throw new Error(EMPTY_RESULT_ERROR); 
        }
        return rows;
    });
};

module.exports.updateReview = function updateReview(memberId, reviewId, newRating, newText) {
    const sql = `SELECT update_review($1, $2, $3, $4) AS message;`;
    return query(sql, [memberId, reviewId, newRating, newText]).then(function (result) {
        const message = result.rows[0].message;
        if (message !== 'Review updated successfully.') {
            throw new Error(message);
        }
        return message;
    });
};

module.exports.deleteReview = function deleteReview(memberId, reviewId) {
    const sql = `SELECT delete_review($1, $2) AS message;`;
    return query(sql, [memberId, reviewId]).then(function (result) {
        const message = result.rows[0].message;
        if (message !== 'Review deleted successfully.') {
            throw new Error(message);
        }
        return message;
    });
};