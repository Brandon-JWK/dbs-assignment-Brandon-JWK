// you can modify the code below to suit your needs
const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR } = require('../errors');
const cartModel = require('../models/cartsModel');

// Add a new item to the cart
module.exports.addCartItem = function addCartItem(req, res) {
    const memberId = req.user?.memberId;  
    const { productId, quantity } = req.body;

    if (!Number.isInteger(memberId) || memberId <= 0) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({ error: "Missing/invalid fields: productId and quantity are required." });
    }

    cartModel.createCartItem(memberId, productId, quantity)
        .then(result => res.status(201).json({ message: "Item added to cart", result }))
        .catch(err => {
            if (err instanceof UNIQUE_VIOLATION_ERROR) {
                return res.status(409).json({ error: "Item already exists in cart." });
            }
            res.status(400).json({ error: err.message });
        });
};

// Retrieve all cart items for a specific member
module.exports.getCartItems = function getCartItems(req, res) {
    const memberId = req.user?.memberId; 
    const paramMemberId = parseInt(req.params.memberId, 10);
    if (!Number.isInteger(memberId) || memberId <= 0) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    if (paramMemberId !== memberId) {
        return res.status(403).json({ error: "Forbidden: mismatched memberId" });
    }

    cartModel.getCartItems(memberId)
        .then(items => res.json({ cartItems: items }))
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: `No items found for member ${memberId}.` });
            }
            res.status(400).json({ error: err.message });
        });
};

// Update the quantity of a specific cart item
module.exports.updateCartItem = async function updateCartItem(req, res) {
    const memberId = req.user?.memberId;
    const cartItemId = parseInt(req.params.id, 10);
    const { quantity } = req.body;

    if (!Number.isInteger(memberId) || memberId <= 0) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    if (!Number.isInteger(cartItemId) || !Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({ error: "Quantity must be a positive integer." });
    }
    
    try {
        await cartModel.assertCartItemOwnership(cartItemId, memberId); // <— NEW
        const result = await cartModel.updateCartItem(cartItemId, quantity);
        return res.json({ message: "Cart item updated", result });
    } catch (err) {
        if (err.message === 'Forbidden') {
        return res.status(403).json({ error: "You do not own this cart item." });
        }
        if (err.name === 'EMPTY_RESULT_ERROR' || err instanceof EMPTY_RESULT_ERROR) {
        return res.status(404).json({ error: `Cart item ${cartItemId} not found.` });
        }
        return res.status(400).json({ error: err.message });
    }
};

// Delete a specific cart item
module.exports.deleteCartItem = async function deleteCartItem(req, res) {
  const memberId = req.user?.memberId;
  const cartItemId = parseInt(req.params.id, 10);

  if (!Number.isInteger(memberId) || memberId <= 0) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!Number.isInteger(cartItemId)) {
    return res.status(400).json({ error: "Invalid cartItemId." });
  }

  try {
    await cartModel.assertCartItemOwnership(cartItemId, memberId); // <— NEW
    await cartModel.deleteCartItem(cartItemId);
    return res.json({ message: "Cart item removed" });
  } catch (err) {
    if (err.message === 'Forbidden') {
      return res.status(403).json({ error: "You do not own this cart item." });
    }
    if (err.name === 'EMPTY_RESULT_ERROR' || err instanceof EMPTY_RESULT_ERROR) {
      return res.status(404).json({ error: `Cart item ${cartItemId} not found.` });
    }
    return res.status(400).json({ error: err.message });
  }
};

// Get a summary of the cart (subtotal, discounts, final total)
module.exports.getCartSummary = function getCartSummary(req, res) {
    const memberId = req.user?.memberId;
    if (!Number.isInteger(memberId) || memberId <= 0) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    cartModel.getCartSummary(memberId)
        .then(summary => res.json({ cartSummary: summary }))
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: `Cart is empty for member ${memberId}.` });
            }
            res.status(400).json({ error: err.message });
        });
};