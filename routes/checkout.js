const express = require('express');
const router = express.Router();
const checkoutController = require('../controllers/checkoutController');

// Get checkout summary
router.get('/summary/:cart_id', checkoutController.getCheckoutSummary);

// Place order (will integrate stored procedure)
router.post('/place-order/:cart_id', checkoutController.placeOrder);

module.exports = router;