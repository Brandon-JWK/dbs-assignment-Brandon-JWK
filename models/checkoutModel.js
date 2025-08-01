const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

// Get checkout summary with discounts and shipping
module.exports.getCheckoutSummary = async function (memberId) {
    if (!Number.isInteger(memberId) || memberId <= 0) {
        throw new Error("Invalid memberId");
    }

    try {
        const cartItems = await prisma.cart_item.findMany({
            where: { cart: { memberId } },
            include: { product: true }
        });

        if (cartItems.length === 0) {
            throw new EMPTY_RESULT_ERROR(`Cart is empty for member ${memberId}`);
        }

        // Calculate subtotal
        let subtotal = 0;
        cartItems.forEach(item => {
            subtotal += item.quantity * parseFloat(item.product.unitPrice);
        });

        // Apply product discounts
        let productDiscountTotal = 0;
        for (const item of cartItems) {
            const discounts = await prisma.discount.findMany({
                where: {
                    type: 'PRODUCT',
                    OR: [
                        { minQuantity: { lte: item.quantity } },
                        { minAmount: { lte: subtotal } }
                    ]
                }
            });
            for (const d of discounts) {
                productDiscountTotal += (item.quantity * parseFloat(item.product.unitPrice)) * d.discountValue;
            }
        }

        // Apply shipping discount
        let shippingCost = 5;
        const shippingDiscount = await prisma.discount.findFirst({
            where: { type: 'SHIPPING', minAmount: { lte: subtotal } }
        });
        if (shippingDiscount) shippingCost = 0;

        const finalTotal = subtotal - productDiscountTotal + shippingCost;

        return {
            subtotal,
            productDiscountTotal,
            shippingCost,
            finalTotal
        };

    } catch (err) {
        if (err instanceof EMPTY_RESULT_ERROR) throw err;
        throw new Error(`Checkout calculation failed: ${err.message}`);
    }
};

// Place order using stored procedure
module.exports.placeOrder = async function (memberId) {
    if (!Number.isInteger(memberId) || memberId <= 0) {
        throw new Error("Invalid memberId");
    }

    try {
        await prisma.$executeRawUnsafe(`CALL place_orders(${memberId});`);
        return `Order placed successfully for member ${memberId}`;
    } catch (err) {
        if (err.code === SQL_ERROR_CODE) throw new Error("SQL execution failed");
        throw new Error(`Failed to place order: ${err.message}`);
    }
};