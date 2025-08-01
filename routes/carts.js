const express = require('express');
const cartController = require('../controllers/cartsController');
const jwtMiddleware = require('../middleware/jwtMiddleware');

const router = express.Router();

// All routes in this file will use the jwtMiddleware to verify the token
// Here the jwtMiddleware is applied at the router level to apply to all routes in this file eg. router.use(...)

router.use(jwtMiddleware.verifyToken);

router.post('/add', cartController.addCartItem);
router.get('/:memberId', cartController.getCartItems);
router.put('/update/:id', cartController.updateCartItem);
router.delete('/delete/:id', cartController.deleteCartItem);
router.get('/summary/:memberId', cartController.getCartSummary);

module.exports = router;