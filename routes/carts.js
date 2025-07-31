const express = require('express');
const cartController = require('../controllers/cartsController');
const jwtMiddleware = require('../middleware/jwtMiddleware');

const router = express.Router();

// All routes in this file will use the jwtMiddleware to verify the token
// Here the jwtMiddleware is applied at the router level to apply to all routes in this file eg. router.use(...)

router.use(jwtMiddleware.verifyToken);

router.post('/cart/add', cartController.addCartItem);
router.get('/cart/:memberId', cartController.getCartItems);
router.put('/cart/update/:id', cartController.updateCartItem);
router.delete('/cart/delete/:id', cartController.deleteCartItem);
router.get('/cart/summary/:memberId', cartController.getCartSummary);

module.exports = router;