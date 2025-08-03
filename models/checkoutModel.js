const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

// Get checkout summary with discounts and shipping
module.exports.getCheckoutSummary = async function (memberId) {
    if (!Number.isInteger(memberId) || memberId <= 0) {
        throw new Error("Invalid memberId");
    }

    try {
        // 1. Fetch cart items
        const cartItems = await prisma.cart_item.findMany({
            where: { cart: { memberId } },
            include: { product: true }
        });
        if (cartItems.length === 0) {
            throw new EMPTY_RESULT_ERROR(`Cart is empty for member ${memberId}`);
        }

        // 2. Calculate subtotal
        const subtotal = cartItems.reduce(
            (sum, item) => sum + item.quantity * parseFloat(item.product.unitPrice),
            0
        );

        // 3. Fetch active discounts (all types)
        const discounts = await prisma.discount.findMany({
            where: {
                startDate: { lte: new Date() },
                endDate: { gte: new Date() }
            }
        });

        let productDiscountTotal = 0;
        const appliedDiscounts = [];

        // 4. Apply quantity-based discounts per product (best tier)
        for (const item of cartItems) {
            const itemTotal = item.quantity * parseFloat(item.product.unitPrice);
            const qtyDiscounts = discounts.filter(d =>
                d.type === 'PRODUCT' && d.minQuantity && item.quantity >= d.minQuantity
            );
            if (qtyDiscounts.length > 0) {
                const bestQtyDiscount = qtyDiscounts.reduce((prev, curr) =>
                    prev.discountValue > curr.discountValue ? prev : curr
                );
                productDiscountTotal += itemTotal * bestQtyDiscount.discountValue;
                appliedDiscounts.push(`Buy ${bestQtyDiscount.minQuantity} Get ${(bestQtyDiscount.discountValue * 100).toFixed(0)}% Off`);
            }
        }

        // 5. Apply cart amount-based discounts (best tier only)
        const cartDiscounts = discounts.filter(d =>
            d.type === 'PRODUCT' && d.minAmount && subtotal >= d.minAmount
        );
        if (cartDiscounts.length > 0) {
            const bestCartDiscount = cartDiscounts.reduce((prev, curr) =>
                prev.discountValue > curr.discountValue ? prev : curr
            );
            productDiscountTotal += subtotal * bestCartDiscount.discountValue;
            appliedDiscounts.push(`Spend $${bestCartDiscount.minAmount} Get ${(bestCartDiscount.discountValue * 100).toFixed(0)}% Off`);
        }

        // 6. Shipping discount logic
        let shippingCost = 10; // default shipping
        const shippingDiscounts = discounts.filter(d =>
            d.type === 'SHIPPING' && d.minAmount && subtotal >= d.minAmount
        );
        if (shippingDiscounts.length > 0) {
            // Pick the best (lowest cost)
            const bestShippingDiscount = shippingDiscounts.reduce((prev, curr) =>
                prev.minAmount > curr.minAmount ? prev : curr
            );
            shippingCost = bestShippingDiscount.discountValue === 0 ? 0 : shippingCost * (1 - bestShippingDiscount.discountValue);
            if (bestShippingDiscount.discountValue === 0) {
                appliedDiscounts.push(`Free Shipping Over $${bestShippingDiscount.minAmount}`);
            } else {
                appliedDiscounts.push(`${(bestShippingDiscount.discountValue * 100).toFixed(0)}% Off Shipping Over $${bestShippingDiscount.minAmount}`);
            }
        }

        // 7. Calculate final total
        const finalTotal = subtotal - productDiscountTotal + shippingCost;

        return {
            subtotal: subtotal.toFixed(2),
            productDiscountTotal: productDiscountTotal.toFixed(2),
            shippingCost: shippingCost.toFixed(2),
            finalTotal: finalTotal.toFixed(2),
            appliedDiscounts: [...new Set(appliedDiscounts)] // remove duplicates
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