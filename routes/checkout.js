const express = require('express');
const router = express.Router();
const checkoutController = require('../controllers/checkoutController');

// Get checkout summary
router.get('/:memberId', checkoutController.getCheckoutSummary);

// Place order
router.post('/place-order/:memberId', checkoutController.placeOrder);

module.exports = router;