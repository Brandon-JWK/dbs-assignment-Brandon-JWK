// See https://expressjs.com/en/guide/routing.html for routing

const express = require('express');
const reviewsController = require('../controllers/reviewsController');
const jwtMiddleware = require('../middleware/jwtMiddleware');

const router = express.Router();

// All routes in this file will use the jwtMiddleware to verify the token
// Here the jwtMiddleware is applied at the router level to apply to all routes in this file eg. router.use(...)

router.use(jwtMiddleware.verifyToken);

router.post('/create', reviewsController.createReview);
router.get('/retrieve/all/:memberId', reviewsController.getReviews);
router.get('/retrieve/by-product/:productId', reviewsController.getReviewsByProduct);
router.put('/update', reviewsController.updateReview);
router.delete('/delete', reviewsController.deleteReview);

module.exports = router;