import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

// Async thunk to load catalog data from backend API.
export const fetchProducts = createAsyncThunk("products/fetchProducts", async () => {
  const response = await fetch("/api/products");
  if (!response.ok) {
    throw new Error("Unable to load products");
  }
  return response.json();
});

const productsSlice = createSlice({
  name: "products",
  // loading/error flags drive request UI states in components.
  initialState: {
    items: [],
    loading: false,
    error: null
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  }
});

export default productsSlice.reducer;
