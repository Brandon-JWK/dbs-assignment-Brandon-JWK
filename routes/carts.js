const express = require('express');
const cartController = require('../controllers/cartsController');
const jwtMiddleware = require('../middleware/jwtMiddleware');

const router = express.Router();

// All routes in this file will use the jwtMiddleware to verify the token
// Here the jwtMiddleware is applied at the router level to apply to all routes in this file eg. router.use(...)

// Add item to cart
router.post('/create', cartsController.createCartItems);

// Update cart item
router.put('/update/:id', cartsController.updateCartItems);

// Retrieve all cart items
router.get('/retrieve/:cart_id', cartsController.retrieveCartItems);

// Delete a cart item
router.delete('/delete/:id', cartsController.deleteCartItems);

// Get cart summary
router.get('/summary/:cart_id', cartsController.getCartSummary);

router.use(jwtMiddleware.verifyToken);

module.exports = router;