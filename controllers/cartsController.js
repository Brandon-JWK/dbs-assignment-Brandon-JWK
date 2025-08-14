// you can modify the code below to suit your needs
const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR } = require('../errors');
const cartModel = require('../models/cartsModel');

// Add a new item to the cart
module.exports.addCartItem = function addCartItem(req, res) {
    const { memberId, productId, quantity } = req.body;

    // Validate required fields
    if (!memberId || !productId || !quantity) {
        return res.status(400).json({ error: "Missing fields: memberId, productId, and quantity are required." });
    }

    // Call model function to create cart item
    cartModel.createCartItem(parseInt(memberId), parseInt(productId), parseInt(quantity))
        .then(result => res.status(201).json({ message: "Item added to cart", result }))
        .catch(err => {
            // Handle specific errors
            if (err instanceof UNIQUE_VIOLATION_ERROR) {
                return res.status(409).json({ error: "Item already exists in cart." });
            }
            res.status(400).json({ error: err.message });
        });
};

// Retrieve all cart items for a specific member
module.exports.getCartItems = function getCartItems(req, res) {
    const memberIdFromToken = req.user?.memberId; 
    if (!Number.isInteger(memberIdFromToken) || memberIdFromToken <= 0) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    cartModel.getCartItems(memberIdFromToken)
        .then(items => res.json({ cartItems: items }))
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: `No items found for member ${memberIdFromToken}.` });
            }
            res.status(400).json({ error: err.message });
        });
};

// Update the quantity of a specific cart item
module.exports.updateCartItem = function updateCartItem(req, res) {
    const cartItemId = parseInt(req.params.id);
    const { quantity } = req.body;

    if (!quantity || quantity <= 0) {
        return res.status(400).json({ error: "Quantity must be a positive integer." });
    }

    cartModel.updateCartItem(cartItemId, parseInt(quantity))
        .then(result => res.json({ message: "Cart item updated", result }))
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: `Cart item ${cartItemId} not found.` });
            }
            res.status(400).json({ error: err.message });
        });
};

// Delete a specific cart item
module.exports.deleteCartItem = function deleteCartItem(req, res) {
    const cartItemId = parseInt(req.params.id);

    cartModel.deleteCartItem(cartItemId)
        .then(() => res.json({ message: "Cart item removed" }))
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: `Cart item ${cartItemId} not found.` });
            }
            res.status(400).json({ error: err.message });
        });
};

// Get a summary of the cart (subtotal, discounts, shipping cost, final total)
module.exports.getCartSummary = function getCartSummary(req, res) {
    const memberId = parseInt(req.params.memberId);

    cartModel.getCartSummary(memberId)
        .then(summary => res.json({ cartSummary: summary }))
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: `Cart is empty for member ${memberId}.` });
            }
            res.status(400).json({ error: err.message });
        });
};