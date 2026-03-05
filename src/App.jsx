import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { addToCart, checkoutCart, updateQuantity } from "./store/slices/cartSlice";
import { fetchProducts } from "./store/slices/productsSlice";
import {
  addUserMessage,
  clearChat,
  closeCart,
  closeChatbot,
  openCart,
  openChatbot,
  sendChatMessage,
  setCategory,
  setQuery,
  setSortBy
} from "./store/slices/uiSlice";

export default function App() {
  const dispatch = useDispatch();
  // Read all UI/business state from Redux so components stay stateless.
  const { items: products, loading, error } = useSelector((state) => state.products);
  const cart = useSelector((state) => state.cart.items);
  const checkoutStatus = useSelector((state) => state.cart.checkoutStatus);
  const checkoutMessage = useSelector((state) => state.cart.checkoutMessage);
  const { selectedCategory, query, sortBy, cartOpen, chatbotOpen, chatMessages, chatStatus } =
    useSelector((state) => state.ui);
  const [chatInput, setChatInput] = useState("");
  const messagesRef = useRef(null);

  // Fetch catalog once on initial render.
  useEffect(() => {
    dispatch(fetchProducts());
  }, [dispatch]);

  // Build category pills dynamically from backend data.
  const categories = useMemo(
    () => ["All", ...new Set(products.map((product) => product.category))],
    [products]
  );

  // Apply category filter, text search, then sort order.
  const filteredProducts = useMemo(() => {
    const byCategory =
      selectedCategory === "All"
        ? products
        : products.filter((item) => item.category === selectedCategory);

    const byQuery = byCategory.filter((item) =>
      item.name.toLowerCase().includes(query.trim().toLowerCase())
    );

    const sorted = [...byQuery];
    if (sortBy === "low") sorted.sort((a, b) => a.price - b.price);
    if (sortBy === "high") sorted.sort((a, b) => b.price - a.price);
    if (sortBy === "rating") sorted.sort((a, b) => b.rating - a.rating);
    return sorted;
  }, [products, selectedCategory, query, sortBy]);

  // Fast lookup map used when deriving cart display data.
  const productsById = useMemo(() => {
    const map = {};
    products.forEach((product) => {
      map[product.id] = product;
    });
    return map;
  }, [products]);

  // Join cart quantities with product metadata.
  const cartItems = Object.entries(cart)
    .map(([id, qty]) => {
      const product = productsById[id];
      if (!product) return null;
      return {
        ...product,
        qty,
        subtotal: qty * product.price
      };
    })
    .filter(Boolean);

  // Compute cart badge and total.
  const cartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0);

  useEffect(() => {
    if (chatbotOpen && messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [chatbotOpen, chatMessages]);

  const handleSendMessage = () => {
    const message = chatInput.trim();
    if (!message || chatStatus === "loading") {
      return;
    }

    dispatch(addUserMessage(message));
    dispatch(
      sendChatMessage({
        message,
        context: {
          cartCount,
          cartTotal,
          selectedCategory,
          products: filteredProducts.slice(0, 8).map((product) => ({
            name: product.name,
            category: product.category,
            price: product.price,
            rating: product.rating
          }))
        }
      })
    );
    setChatInput("");
  };

  return (
    <div className="app">
      <header className="topbar">
        <h1>ShopSphere</h1>
        <button className="cart-btn" onClick={() => dispatch(openCart())}>
          Cart <span>{cartCount}</span>
        </button>
      </header>

      <section className="hero">
        <div>
          <p className="kicker">Spring Deals Live</p>
          <h2>Fresh picks. Bold colors. Better prices.</h2>
          <p>Now powered by Redux + Node backend APIs.</p>
        </div>
      </section>

      <section className="controls">
        <input
          type="text"
          placeholder="Search products..."
          value={query}
          onChange={(e) => dispatch(setQuery(e.target.value))}
        />
        <select value={sortBy} onChange={(e) => dispatch(setSortBy(e.target.value))}>
          <option value="popular">Sort: Popular</option>
          <option value="rating">Sort: Rating</option>
          <option value="low">Price: Low to High</option>
          <option value="high">Price: High to Low</option>
        </select>
      </section>

      <section className="chips">
        {categories.map((cat) => (
          <button
            key={cat}
            className={cat === selectedCategory ? "active" : ""}
            onClick={() => dispatch(setCategory(cat))}
          >
            {cat}
          </button>
        ))}
      </section>

      {loading && <p className="status">Loading products...</p>}
      {error && <p className="status error">{error}</p>}

      <section className="grid">
        {filteredProducts.map((product) => (
          <article key={product.id} className="card" style={{ "--accent": product.color }}>
            <div className="thumb" />
            <h3>{product.name}</h3>
            <p>{product.category}</p>
            <div className="meta">
              <strong>${product.price}</strong>
              <span>{product.rating} star</span>
            </div>
            <button onClick={() => dispatch(addToCart(product.id))}>Add to Cart</button>
          </article>
        ))}
      </section>

      <aside className={`cart-drawer ${cartOpen ? "open" : ""}`}>
        <div className="cart-head">
          <h3>Your Cart</h3>
          <button onClick={() => dispatch(closeCart())}>Close</button>
        </div>

        {cartItems.length === 0 ? (
          <p className="empty">Your cart is empty.</p>
        ) : (
          <div className="cart-items">
            {cartItems.map((item) => (
              <div key={item.id} className="cart-item">
                <div>
                  <strong>{item.name}</strong>
                  <p>${item.subtotal}</p>
                </div>
                <div className="qty">
                  <button onClick={() => dispatch(updateQuantity({ id: item.id, amount: -1 }))}>-</button>
                  <span>{item.qty}</span>
                  <button onClick={() => dispatch(updateQuantity({ id: item.id, amount: 1 }))}>+</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="cart-foot">
          <p>Total: ${cartTotal}</p>
          <button
            disabled={!cartItems.length || checkoutStatus === "loading"}
            onClick={() => dispatch(checkoutCart({ productsById, cartItems }))}
          >
            {checkoutStatus === "loading" ? "Processing..." : "Checkout"}
          </button>
          {checkoutMessage && (
            <p className={checkoutStatus === "failed" ? "status error" : "status success"}>
              {checkoutMessage}
            </p>
          )}
        </div>
      </aside>

      {cartOpen && <div className="backdrop" onClick={() => dispatch(closeCart())} />}

      {!chatbotOpen && (
        <button className="chat-launcher" onClick={() => dispatch(openChatbot())}>
          Chat Assistant
        </button>
      )}

      {chatbotOpen && (
        <aside className="chatbot-panel">
          <div className="chatbot-head">
            <h3>Shop Assistant</h3>
            <div className="chatbot-actions">
              <button onClick={() => dispatch(clearChat())}>Reset</button>
              <button onClick={() => dispatch(closeChatbot())}>Close</button>
            </div>
          </div>

          <div className="chatbot-messages" ref={messagesRef}>
            {chatMessages.map((message) => (
              <div
                key={message.id}
                className={`chat-msg ${message.role === "user" ? "user" : "assistant"}`}
              >
                {message.text}
              </div>
            ))}
            {chatStatus === "loading" && <p className="chat-typing">Assistant is typing...</p>}
          </div>

          <div className="chatbot-input">
            <input
              type="text"
              placeholder="Ask for recommendations, deals, or cart help..."
              value={chatInput}
              onChange={(event) => setChatInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  handleSendMessage();
                }
              }}
            />
            <button onClick={handleSendMessage} disabled={chatStatus === "loading"}>
              Send
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
