const checkoutModel = require('../models/checkoutModel');
const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR, DUPLICATE_TABLE_ERROR } = require('../errors');

// Get checkout summary
module.exports.getCheckoutSummary = function (req, res) {
    const memberId = req.user?.memberId;
    if (!Number.isInteger(memberId) || memberId <= 0) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    checkoutModel.getCheckoutSummary(memberId)
        .then(summary => res.json({ checkoutSummary: summary }))
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: err.message });
            } else if (err instanceof UNIQUE_VIOLATION_ERROR) {
                return res.status(409).json({ error: "Duplicate entry detected" });
            } else if (err instanceof DUPLICATE_TABLE_ERROR) {
                return res.status(500).json({ error: "Database schema conflict" });
            }
            return res.status(400).json({ error: err.message });
        });
};

// Place order
module.exports.placeOrder = function (req, res) {
    const memberId = req.user?.memberId;
    if (!Number.isInteger(memberId) || memberId <= 0) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    checkoutModel.placeOrder(memberId)
        .then(outcome => {
            if (outcome.orderedLines === 0) {
                return res.status(409).json({
                    ...outcome,
                    code: 'NO_ITEMS_ORDERED',
                    error: 'No items were ordered. Your items are still in your cart.'
                });
            }
            const message = outcome.skippedLines
                ? `Order #${outcome.orderId} placed. Some items are still in your cart.`
                : `Order #${outcome.orderId} placed.`;
            return res.json({ ...outcome, message });
        })
        .catch(err => {
            if (err instanceof EMPTY_RESULT_ERROR) {
                return res.status(400).json({ error: err.message, code: "EMPTY_CART" });
            }
            if (err.code === 'P2002' || err instanceof UNIQUE_VIOLATION_ERROR) {
                return res.status(409).json({ error: "Duplicate entry detected" });
            }
            if (err instanceof DUPLICATE_TABLE_ERROR) {
                return res.status(500).json({ error: "Database schema conflict" });
            }
            console.error("placeOrder failed:", err);
            return res.status(500).json({ error: "Internal server error" });
        });
};
