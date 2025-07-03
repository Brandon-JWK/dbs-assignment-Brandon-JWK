const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

module.exports.createComment = function createComment(memberId, reviewId, commentText, parentCommentId) {
    const sql = `SELECT create_comment($1, $2, $3, $4) AS message;`;

    const parentId = (typeof parentCommentId === 'number' && !isNaN(parentCommentId))
        ? parentCommentId
        : null;

    return query(sql, [memberId, reviewId, commentText, parentId]).then(result => {
        const message = result.rows[0].message;
        if (message !== 'Comment created successfully.') {
            throw new Error(message);
        }
        return message;
    });
};

module.exports.getComments = function getComments(reviewId) {
    const sql = `SELECT * FROM get_comments($1);`;
    return query(sql, [reviewId]).then(result => {
        const rows = result.rows;
        if (rows.length === 0) {
            throw new Error(EMPTY_RESULT_ERROR);
        }
        return rows;
    });
};

module.exports.deleteComment = function deleteComment(memberId, commentId) {
    const sql = `SELECT delete_comment($1, $2) AS message;`;
    return query(sql, [memberId, commentId]).then(result => {
        const message = result.rows[0].message;
        if (message !== 'Comment deleted successfully.') {
            throw new Error(message);
        }
        return message;
    });
};