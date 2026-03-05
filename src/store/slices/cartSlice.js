import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

// Sends cart payload to backend and returns order confirmation.
export const checkoutCart = createAsyncThunk(
  "cart/checkoutCart",
  async ({ productsById, cartItems }, { rejectWithValue }) => {
    const payload = cartItems
      .filter((item) => productsById[item.id])
      .map((item) => ({
        id: item.id,
        qty: item.qty,
        price: productsById[item.id].price
      }));

    const response = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: payload })
    });

    const data = await response.json();
    if (!response.ok) {
      return rejectWithValue(data.message || "Checkout failed");
    }
    return data;
  }
);

const cartSlice = createSlice({
  name: "cart",
  // items is a quantity map: { [productId]: qty }.
  initialState: {
    items: {},
    checkoutStatus: "idle",
    checkoutMessage: ""
  },
  reducers: {
    addToCart: (state, action) => {
      const id = action.payload;
      state.items[id] = (state.items[id] || 0) + 1;
      state.checkoutStatus = "idle";
      state.checkoutMessage = "";
    },
    updateQuantity: (state, action) => {
      // Prevent negative quantities and remove zero-count rows.
      const { id, amount } = action.payload;
      const nextQty = Math.max((state.items[id] || 0) + amount, 0);
      if (nextQty === 0) {
        delete state.items[id];
      } else {
        state.items[id] = nextQty;
      }
      state.checkoutStatus = "idle";
      state.checkoutMessage = "";
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(checkoutCart.pending, (state) => {
        state.checkoutStatus = "loading";
        state.checkoutMessage = "Processing order...";
      })
      .addCase(checkoutCart.fulfilled, (state, action) => {
        state.checkoutStatus = "succeeded";
        state.checkoutMessage = action.payload.message;
        state.items = {};
      })
      .addCase(checkoutCart.rejected, (state, action) => {
        state.checkoutStatus = "failed";
        state.checkoutMessage = action.payload || "Checkout failed";
      });
  }
});

export const { addToCart, updateQuantity } = cartSlice.actions;
export default cartSlice.reducer;
