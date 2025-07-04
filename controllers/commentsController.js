const { EMPTY_RESULT_ERROR } = require('../errors');
const commentsModel = require('../models/commentsModel');

// Create a comment (can be root or reply)
module.exports.createComment = function createComment(req, res) {
    const memberId = req.user?.memberId;  // Ensure memberId exists from authenticated user
    const { reviewId, commentText, parentCommentId } = req.body;

    // Check if memberId exists
    if (!memberId) {
        return res.status(401).json({ error: "Unauthorized: Missing member ID" });
    }

    // Validate reviewId
    const parsedReviewId = parseInt(reviewId);
    if (isNaN(parsedReviewId) || parsedReviewId <= 0) {
        return res.status(400).json({ error: "Invalid or missing reviewId" });
    }

    // Validate commentText
    if (typeof commentText !== 'string' || commentText.trim() === '') {
        return res.status(400).json({ error: "Comment text cannot be empty" });
    }

    // Validate parentCommentId if provided
    let parsedParentId = null;
    if (parentCommentId !== undefined && parentCommentId !== null) {
        parsedParentId = parseInt(parentCommentId);
        if (isNaN(parsedParentId) || parsedParentId <= 0) {
            return res.status(400).json({ error: "Invalid parentCommentId" });
        }
    }

    // Call the model to insert the comment
    commentsModel.createComment(
        parseInt(memberId),
        parsedReviewId,
        commentText.trim(),
        parsedParentId
    )
        .then(message => res.status(201).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};


// Retrieve all comments for a specific review
module.exports.getComments = function getComments(req, res) {
    const { reviewId } = req.params;

    // Validate reviewId
    const parsedReviewId = parseInt(reviewId);
    if (isNaN(parsedReviewId) || parsedReviewId <= 0) {
        return res.status(400).json({ error: "Invalid reviewId" });
    }

    commentsModel.getComments(parsedReviewId)
        .then(comments => res.status(200).json(comments))
        .catch(err => {
            if (err.message === EMPTY_RESULT_ERROR) {
                res.status(404).json({ message: 'No comments found.' });
            } else {
                res.status(500).json({ error: err.message });
            }
        });
};


// Delete a comment (only by the user who made it)
module.exports.deleteComment = function deleteComment(req, res) {
    const memberId = req.user?.memberId;
    const { commentId } = req.body;

    // Check authentication
    if (!memberId) {
        return res.status(401).json({ error: "Unauthorized: Missing member ID" });
    }

    // Validate commentId
    const parsedCommentId = parseInt(commentId);
    if (isNaN(parsedCommentId) || parsedCommentId <= 0) {
        return res.status(400).json({ error: "Invalid commentId" });
    }

    // Call the model to delete the comment
    commentsModel.deleteComment(parseInt(memberId), parsedCommentId)
        .then(message => res.status(200).json({ message }))
        .catch(err => res.status(400).json({ error: err.message }));
};