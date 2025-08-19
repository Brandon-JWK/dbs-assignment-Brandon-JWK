const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Ensure a cart item belongs to the given member
module.exports.assertCartItemOwnership = async function assertCartItemOwnership(cartItemId, memberId) {
  const item = await prisma.cartItem.findUnique({
    where: { id: cartItemId },
    include: { cart: { select: { memberId: true } } }
  });
  if (!item) {
    throw new EMPTY_RESULT_ERROR(`Cart item ${cartItemId} not found.`);
  }
  if (item.cart.memberId !== memberId) {
    throw new Error('Forbidden');
  }
};

// Add item to cart
module.exports.createCartItem = async function createCartItem(memberId, productId, quantity) {
  if (!Number.isInteger(memberId) || memberId <= 0 ||
      !Number.isInteger(productId) || productId <= 0 ||
      !Number.isInteger(quantity) || quantity <= 0) {
    return Promise.reject(new Error("Invalid input values"));
  }

  try {
    // Check if the cart exists; create if it doesn't
    let cart = await prisma.cart.findUnique({ where: { memberId } });
    if (!cart) {
      cart = await prisma.cart.create({ data: { memberId } });
    }

    // Check if this product is already in the cart
    const existing = await prisma.cartItem.findFirst({
      where: { cartId: cart.id, productId }
    });

    if (existing) {
      return Promise.reject(new UNIQUE_VIOLATION_ERROR("Item already exists in cart. Update quantity instead."));
    }

    return await prisma.cartItem.create({
      data: {
        quantity,
        cartId: cart.id,
        productId
      }
    });
  } catch (err) {
    // Handle unique violation (e.g., if DB has @@unique([cart_id, product_id]))
    if (err.code === SQL_ERROR_CODE.UNIQUE_CONSTRAINT) {
      return Promise.reject(new UNIQUE_VIOLATION_ERROR("Item already exists in cart."));
    }
    return Promise.reject(err);
  }
};

// Get all cart items for a member
module.exports.getCartItems = async function getCartItems(memberId) {
    if (!Number.isInteger(memberId) || memberId <= 0) {
        throw new Error("Invalid memberId");
    }

    const items = await prisma.cartItem.findMany({
        where: { cart: { memberId } },
        include: { product: true },
        orderBy: {
          product: {
            name: "asc"   // ascending alphabetical order
          }
        }
    });

    if (items.length === 0) {
        throw new EMPTY_RESULT_ERROR(`No items found in the cart for member ${memberId}.`);
    }

    return items;
};

// Update cart item quantity
module.exports.updateCartItem = async function updateCartItem(cartItemId, quantity) {
  if (!Number.isInteger(cartItemId) || cartItemId <= 0 ||
      !Number.isInteger(quantity) || quantity <= 0) {
    throw new Error("Invalid input values");
  }

  try {
    return await prisma.cartItem.update({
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
  if (!Number.isInteger(cartItemId) || cartItemId <= 0) {
    throw new Error("Invalid cartItemId");
  }

  try {
    return await prisma.cartItem.delete({ where: { id: cartItemId } });
  } catch (err) {
    if (err.code === SQL_ERROR_CODE.RECORD_NOT_FOUND) {
      throw new EMPTY_RESULT_ERROR(`Cart item ${cartItemId} not found.`);
    }
    throw err;
  }
};

// Get cart summary (total items & total price)
module.exports.getCartSummary = async function getCartSummary(memberId) {
  if (!Number.isInteger(memberId) || memberId <= 0) {
    throw new Error("Invalid memberId");
  }

  const items = await prisma.cartItem.findMany({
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