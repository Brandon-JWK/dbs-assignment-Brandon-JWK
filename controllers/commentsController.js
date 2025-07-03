const { EMPTY_RESULT_ERROR } = require('../errors');
const commentsModel = require('../models/commentsModel');

module.exports.createComment = function createComment(req, res) {
    const memberId = req.user.memberId; 
    const { reviewId, commentText, parentCommentId } = req.body;

    const parsedReviewId = parseInt(reviewId);
    if (isNaN(parsedReviewId)) {
        return res.status(400).json({ error: "Invalid or missing reviewId" });
    }

    let parsedParentId = null;
    if (parentCommentId !== undefined && parentCommentId !== null) {
        parsedParentId = parseInt(parentCommentId);
        if (isNaN(parsedParentId)) {
            return res.status(400).json({ error: "Invalid parentCommentId" });
        }
    }

    commentsModel.createComment(
        parseInt(memberId),
        parsedReviewId,
        commentText,
        parsedParentId
    )
        .then(message => res.status(201).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};

module.exports.getComments = function getComments(req, res) {
    const { reviewId } = req.params;

    commentsModel.getComments(parseInt(reviewId))
        .then(comments => res.status(200).json(comments))
        .catch(err => {
            if (err.message === EMPTY_RESULT_ERROR) {
                res.status(404).json({ message: 'No comments found.' });
            } else {
                res.status(500).json({ error: err.message });
            }
        });
};

module.exports.deleteComment = function deleteComment(req, res) {
    const memberId = req.user.memberId;  // FIXED HERE
    const { commentId } = req.body;

    commentsModel.deleteComment(
        parseInt(memberId),
        parseInt(commentId)
    )
        .then(message => res.status(200).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};