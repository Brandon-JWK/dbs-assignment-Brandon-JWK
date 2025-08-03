const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Add item to cart
module.exports.createCartItem = async function createCartItem(memberId, productId, quantity) {
    if (!Number.isInteger(memberId) || !Number.isInteger(productId) || quantity <= 0) {
        return Promise.reject(new Error("Invalid input values"));
    }

    // Ensure cart exists for this member
    let cart = await prisma.cart.findUnique({ where: { memberId } });
    if (!cart) {
        cart = await prisma.cart.create({ data: { memberId } });
    }

    return prisma.cart_item.create({
        data: {
            quantity,
            cartId: cart.id, 
            productId: productId
        }
    });
};

// Get all cart items for a member
module.exports.getCartItems = function getCartItems(memberId) {
    if (!Number.isInteger(memberId)) throw new Error("Invalid memberId");
    return prisma.cart_item.findMany({
        where: { cart: { memberId } },
        include: { product: true }
    });
};

// Update cart item quantity
module.exports.updateCartItem = function updateCartItem(cartItemId, quantity) {
    return prisma.cart_item.update({
        where: { id: cartItemId },
        data: { quantity }
    });
};

// Delete cart item
module.exports.deleteCartItem = function deleteCartItem(cartItemId) {
    return prisma.cart_item.delete({ where: { id: cartItemId } });
};

// Get cart summary (total items & total price)
module.exports.getCartSummary = async function getCartSummary(memberId) {
    const items = await prisma.cart_item.findMany({
        where: { cart: { memberId } },
        include: { product: true }
    });
    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = items.reduce((sum, item) => sum + (item.quantity * parseFloat(item.product.unitPrice)), 0);
    return { totalItems, totalPrice };
};