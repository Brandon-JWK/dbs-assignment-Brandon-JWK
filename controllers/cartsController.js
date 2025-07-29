// you can modify the code below to suit your needs
const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR } = require('../errors');
const cartsModel = require('../models/cartsModel');

// Add item to cart
module.exports.createCartItems = function (req, res) {
    const { cart_id, product_id, quantity } = req.body;

    if (!cart_id || !product_id || !quantity) {
        return res.status(400).json({ error: 'cart_id, product_id and quantity are required' });
    }

    cartsModel.create(cart_id, product_id, quantity)
        .then(item => {
            res.json({ success: true, message: 'Item added to cart', data: item });
        })
        .catch(err => {
            if (err.code === 'P2002') { // Prisma unique constraint violation
                return res.status(409).json({ error: 'Duplicate cart item entry' });
            }
            res.status(500).json({ error: err.message });
        });
};

// Update item quantity in cart
module.exports.updateCartItems = function (req, res) {
    const { id } = req.params;
    const { quantity } = req.body;

    if (!quantity) {
        return res.status(400).json({ error: 'Quantity is required' });
    }

    cartsModel.update(parseInt(id), quantity)
        .then(item => {
            res.json({ success: true, message: 'Cart item updated', data: item });
        })
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: err.message });
            }
            res.status(500).json({ error: err.message });
        });
};

// Retrieve all items in the cart
module.exports.retrieveCartItems = function (req, res) {
    const { cart_id } = req.params;

    cartsModel.retrieveAll(parseInt(cart_id))
        .then(items => {
            res.json({ success: true, data: items });
        })
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: err.message });
            }
            res.status(500).json({ error: err.message });
        });
};

// Delete a single item from cart
module.exports.deleteCartItems = function (req, res) {
    const { id } = req.params;

    cartsModel.delete(parseInt(id))
        .then(() => {
            res.json({ success: true, message: 'Cart item deleted' });
        })
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: err.message });
            }
            res.status(500).json({ error: err.message });
        });
};

// Get cart summary (total items, total quantity, total price)
module.exports.getCartSummary = function (req, res) {
    const { cart_id } = req.params;

    cartsModel.getSummary(parseInt(cart_id))
        .then(summary => {
            res.json({ success: true, summary });
        })
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: err.message });
            }
            res.status(500).json({ error: err.message });
        });
};