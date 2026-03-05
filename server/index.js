import express from "express";
import cors from "cors";

const app = express();
const PORT = 5000;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

// Mock catalog data; replace with DB queries when persistence is added.
const products = [
  { id: 1, name: "Aurora Sneaker", category: "Footwear", price: 89, rating: 4.7, color: "#ff6b6b" },
  { id: 2, name: "Metro Backpack", category: "Bags", price: 64, rating: 4.5, color: "#4ecdc4" },
  { id: 3, name: "Pulse Smartwatch", category: "Electronics", price: 129, rating: 4.8, color: "#1a535c" },
  { id: 4, name: "Luma Hoodie", category: "Clothing", price: 58, rating: 4.4, color: "#f7b267" },
  { id: 5, name: "Cloud Earbuds", category: "Electronics", price: 79, rating: 4.6, color: "#7f5af0" },
  { id: 6, name: "Solis T-Shirt", category: "Clothing", price: 34, rating: 4.3, color: "#2ec4b6" },
  { id: 7, name: "Nomad Sling", category: "Bags", price: 42, rating: 4.2, color: "#3a86ff" },
  { id: 8, name: "Drift Sandal", category: "Footwear", price: 49, rating: 4.1, color: "#ff9f1c" }
];

app.use(cors());
app.use(express.json());

const buildRuleBasedReply = ({ message, context }) => {
  const lowerMessage = message.toLowerCase();
  const cartTotal = Number(context.cartTotal || 0);
  const cartCount = Number(context.cartCount || 0);
  const productPool = Array.isArray(context.products) && context.products.length ? context.products : products;
  const topRated = [...productPool].sort((a, b) => b.rating - a.rating).slice(0, 3);

  const budgetMatch = lowerMessage.match(/under\s*\$?(\d+)/);
  if (budgetMatch) {
    const budget = Number(budgetMatch[1]);
    const picks = productPool.filter((item) => Number(item.price) <= budget).slice(0, 3);
    if (picks.length) {
      return `Great budget. Try ${picks.map((item) => `${item.name} ($${item.price})`).join(", ")}.`;
    }
    return `I could not find items under $${budget} in this view. Try raising the limit or changing the category.`;
  }

  if (lowerMessage.includes("cart") || lowerMessage.includes("checkout")) {
    if (cartCount > 0) {
      return `You have ${cartCount} item(s) in cart worth $${cartTotal.toFixed(
        2
      )}. You can checkout from the cart drawer.`;
    }
    return "Your cart is empty right now. I can suggest top-rated products if you want.";
  }

  if (
    lowerMessage.includes("recommend") ||
    lowerMessage.includes("best") ||
    lowerMessage.includes("top")
  ) {
    return `Top picks right now: ${topRated.map((item) => `${item.name} (${item.rating}*)`).join(", ")}.`;
  }

  if (lowerMessage.includes("hello") || lowerMessage.includes("hi")) {
    return "Hi. Ask me for recommendations, budget picks like 'under $80', or cart help.";
  }

  return `I can help with recommendations, budget filters, and cart guidance. Current best-rated choice is ${
    topRated[0]?.name || "our featured product"
  }.`;
};

const generateOpenAiReply = async ({ message, context }) => {
  if (!OPENAI_API_KEY) {
    return null;
  }

  const systemPrompt = [
    "You are ShopSphere assistant for an ecommerce UI.",
    "Give concise shopping help, under 70 words.",
    "Use only provided catalog/cart context.",
    "If user asks for unavailable info, say that briefly and suggest a useful next step."
  ].join(" ");

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: [
        { role: "system", content: [{ type: "input_text", text: systemPrompt }] },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `User message: ${message}\nContext: ${JSON.stringify(context)}`
            }
          ]
        }
      ]
    })
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`OpenAI request failed (${response.status}): ${errorBody}`);
  }

  const data = await response.json();
  const reply = data?.output_text?.trim();
  if (!reply) {
    throw new Error("OpenAI returned an empty response.");
  }
  return reply;
};

// Health endpoint for uptime checks and local verification.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "ecommerce-backend" });
});

// Product listing API consumed by the React frontend.
app.get("/api/products", (_req, res) => {
  res.json(products);
});

// Basic checkout simulation with payload validation.
app.post("/api/checkout", (req, res) => {
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Cart is empty." });
  }

  const total = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0);

  if (total <= 0) {
    return res.status(400).json({ message: "Invalid checkout payload." });
  }

  const orderId = `ORD-${Date.now()}`;
  return res.json({
    success: true,
    orderId,
    total,
    message: `Order ${orderId} placed successfully.`
  });
});

app.post("/api/chat", async (req, res) => {
  const message = String(req.body?.message || "").trim();
  const context = req.body?.context || {};

  if (!message) {
    return res.status(400).json({ message: "Message is required." });
  }

  try {
    const openAiReply = await generateOpenAiReply({ message, context });
    if (openAiReply) {
      return res.json({ reply: openAiReply, source: "openai" });
    }
  } catch (error) {
    console.error("OpenAI chat failed, using fallback:", error.message);
  }

  return res.json({ reply: buildRuleBasedReply({ message, context }), source: "fallback" });
});

app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});
