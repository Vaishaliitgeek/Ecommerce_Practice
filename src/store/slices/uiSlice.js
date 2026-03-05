import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

export const sendChatMessage = createAsyncThunk(
  "ui/sendChatMessage",
  async ({ message, context }, { rejectWithValue }) => {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, context })
    });

    const data = await response.json();
    if (!response.ok) {
      return rejectWithValue(data.message || "Chat service is unavailable right now.");
    }
    return data;
  }
);

const createMessage = (role, text) => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  role,
  text
});

const uiSlice = createSlice({
  name: "ui",
  // UI-only state (filters and cart drawer visibility).
  initialState: {
    selectedCategory: "All",
    query: "",
    sortBy: "popular",
    cartOpen: false,
    chatbotOpen: false,
    chatMessages: [createMessage("assistant", "Hi, I can help you find products or review your cart.")],
    chatStatus: "idle",
    chatError: null
  },
  reducers: {
    setCategory: (state, action) => {
      state.selectedCategory = action.payload;
    },
    setQuery: (state, action) => {
      state.query = action.payload;
    },
    setSortBy: (state, action) => {
      state.sortBy = action.payload;
    },
    openCart: (state) => {
      state.cartOpen = true;
    },
    closeCart: (state) => {
      state.cartOpen = false;
    },
    openChatbot: (state) => {
      state.chatbotOpen = true;
    },
    closeChatbot: (state) => {
      state.chatbotOpen = false;
    },
    addUserMessage: {
      reducer: (state, action) => {
        state.chatMessages.push(action.payload);
        state.chatError = null;
      },
      prepare: (text) => ({
        payload: createMessage("user", text)
      })
    },
    clearChat: (state) => {
      state.chatMessages = [createMessage("assistant", "Chat reset. Ask me for product suggestions anytime.")];
      state.chatStatus = "idle";
      state.chatError = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendChatMessage.pending, (state) => {
        state.chatStatus = "loading";
        state.chatError = null;
      })
      .addCase(sendChatMessage.fulfilled, (state, action) => {
        state.chatStatus = "succeeded";
        state.chatMessages.push(createMessage("assistant", action.payload.reply));
      })
      .addCase(sendChatMessage.rejected, (state, action) => {
        state.chatStatus = "failed";
        state.chatError = action.payload || action.error.message;
        state.chatMessages.push(
          createMessage("assistant", "I could not process that. Please try again in a moment.")
        );
      });
  }
});

export const {
  setCategory,
  setQuery,
  setSortBy,
  openCart,
  closeCart,
  openChatbot,
  closeChatbot,
  addUserMessage,
  clearChat
} = uiSlice.actions;
export default uiSlice.reducer;
