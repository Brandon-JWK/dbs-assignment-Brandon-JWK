const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

// Creates a comment (either top-level or nested) for a review.
// Validates input and calls the Postgres stored function `create_comment`.
module.exports.createComment = function createComment(memberId, reviewId, commentText, parentCommentId) {
    // Validate memberId and reviewId
    if (!Number.isInteger(memberId) || memberId <= 0) {
        throw new Error("Invalid memberId");
    }
    if (!Number.isInteger(reviewId) || reviewId <= 0) {
        throw new Error("Invalid reviewId");
    }

    // Validate commentText
    if (typeof commentText !== 'string' || commentText.trim() === '') {
        throw new Error("Comment text must be a non-empty string");
    }

    // Validate parentCommentId (optional)
    const parentId = (typeof parentCommentId === 'number' && !isNaN(parentCommentId) && parentCommentId > 0)
        ? parentCommentId
        : null;

    const sql = `SELECT create_comment($1, $2, $3, $4) AS message;`;
    return query(sql, [memberId, reviewId, commentText.trim(), parentId]).then(result => {
        const message = result.rows[0]?.message;
        if (message !== 'Comment created successfully.') {
            throw new Error(message || "Unknown error while creating comment");
        }
        return message;
    });
};

// Retrieves all comments (including nested) for a specific review.
// Uses Postgres function `get_comments`.
module.exports.getComments = function getComments(reviewId) {
    // Validate reviewId
    if (!Number.isInteger(reviewId) || reviewId <= 0) {
        throw new Error("Invalid reviewId");
    }

    const sql = `SELECT * FROM get_comments($1);`;
    return query(sql, [reviewId]).then(result => {
        const rows = result.rows;
        if (rows.length === 0) {
            throw new Error(EMPTY_RESULT_ERROR);
        }
        return rows;
    });
};

// Deletes a comment belonging to a member.
// Calls Postgres function `delete_comment(member_id, comment_id)`.
module.exports.deleteComment = function deleteComment(memberId, commentId) {
    // Validate memberId and commentId
    if (!Number.isInteger(memberId) || memberId <= 0) {
        throw new Error("Invalid memberId");
    }
    if (!Number.isInteger(commentId) || commentId <= 0) {
        throw new Error("Invalid commentId");
    }

    const sql = `SELECT delete_comment($1, $2) AS message;`;
    return query(sql, [memberId, commentId]).then(result => {
        const message = result.rows[0]?.message;
        if (message !== 'Comment deleted successfully.') {
            throw new Error(message || "Unknown error while deleting comment");
        }
        return message;
    });
};