const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Add item to cart
module.exports.createCartItem = async function createCartItem(memberId, productId, quantity) {
    if (!Number.isInteger(memberId) || !Number.isInteger(productId) || quantity <= 0) {
        return Promise.reject(new Error("Invalid input values"));
    }

    try {
        // Check if the cart exists; create if it doesn't
        let cart = await prisma.cart.findUnique({ where: { memberId } });
        if (!cart) {
            cart = await prisma.cart.create({ data: { memberId } });
        }

        // Add the product to the cart
        return await prisma.cart_item.create({
            data: {
                quantity,
                cartId: cart.id,
                productId
            }
        });
    } catch (err) {
        // Handle unique violation (e.g., if item already exists)
        if (err.code === SQL_ERROR_CODE.UNIQUE_CONSTRAINT) {
            return Promise.reject(new UNIQUE_VIOLATION_ERROR("Item already exists in cart."));
        }
        return Promise.reject(err);
    }
};

// Get all cart items for a member
module.exports.getCartItems = async function getCartItems(memberId) {
    if (!Number.isInteger(memberId)) {
        throw new Error("Invalid memberId");
    }

    const items = await prisma.cart_item.findMany({
        where: { cart: { memberId } },
        include: { product: true }
    });

    if (items.length === 0) {
        throw new EMPTY_RESULT_ERROR(`No items found in the cart for member ${memberId}.`);
    }

    return items;
};

// Update cart item quantity
module.exports.updateCartItem = async function updateCartItem(cartItemId, quantity) {
    try {
        return await prisma.cart_item.update({
            where: { id: cartItemId },
            data: { quantity }
        });
    } catch (err) {
        if (err.code === SQL_ERROR_CODE.RECORD_NOT_FOUND) {
            throw new EMPTY_RESULT_ERROR(`Cart item ${cartItemId} not found.`);
        }
        throw err;
    }
};

// Delete cart item
module.exports.deleteCartItem = async function deleteCartItem(cartItemId) {
    try {
        return await prisma.cart_item.delete({ where: { id: cartItemId } });
    } catch (err) {
        if (err.code === SQL_ERROR_CODE.RECORD_NOT_FOUND) {
            throw new EMPTY_RESULT_ERROR(`Cart item ${cartItemId} not found.`);
        }
        throw err;
    }
};
// Get cart summary (total items & total price)
module.exports.getCartSummary = async function getCartSummary(memberId) {
    const items = await prisma.cart_item.findMany({
        where: { cart: { memberId } },
        include: { product: true }
    });

    if (items.length === 0) {
        throw new EMPTY_RESULT_ERROR(`Cart is empty for member ${memberId}.`);
    }

    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = items.reduce(
        (sum, item) => sum + (item.quantity * parseFloat(item.product.unitPrice)),
        0
    );

    return { totalItems, totalPrice };
};