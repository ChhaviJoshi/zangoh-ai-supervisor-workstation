// routes/conversations.js
const express = require("express");
const router = express.Router();
const Conversation = require("../models/conversation");
const { simulateDelay } = require("../utils/helpers");
const socketHandler = require("../websocket/socketHandler");

const ALLOWED_STATUS = new Set(["active", "waiting", "resolved", "escalated"]);

const emitSocketEvent = (payload) => {
  if (typeof socketHandler.broadcast === "function") {
    socketHandler.broadcast(payload);
  }
};

// Get all conversations with pagination and filtering
router.get("/", async (req, res, next) => {
  try {
    // Extract query parameters
    const { page = 1, limit = 10, status, alertLevel, agentId } = req.query;
    const pageNumber = Math.max(1, parseInt(page, 10) || 1);
    const limitNumber = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNumber - 1) * limitNumber;

    // Build filter object
    const filter = {};
    if (status) filter.status = status;
    if (alertLevel) filter.alertLevel = alertLevel;
    if (agentId) filter["agent.id"] = agentId;

    // Get conversations
    const [conversations, total] = await Promise.all([
      Conversation.find(filter)
        .sort({ startTime: -1 })
        .skip(skip)
        .limit(limitNumber),
      Conversation.countDocuments(filter),
    ]);

    await simulateDelay(300); // Simulate network delay

    res.json({
      data: conversations,
      pagination: {
        total,
        page: pageNumber,
        pages: Math.ceil(total / limitNumber),
        limit: limitNumber,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get a specific conversation by ID
router.get("/:id", async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({ id: req.params.id });

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    await simulateDelay(200); // Simulate network delay

    res.json(conversation);
  } catch (error) {
    next(error);
  }
});

// Add a message to a conversation
router.post("/:id/messages", async (req, res, next) => {
  try {
    const { sender, text } = req.body;

    if (!sender || !text) {
      return res.status(400).json({ message: "Sender and text are required" });
    }

    const conversation = await Conversation.findOne({ id: req.params.id });

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    const newMessage = {
      sender,
      text,
      timestamp: new Date(),
    };

    conversation.messages.push(newMessage);

    // Update metrics based on new message
    conversation.metrics = conversation.metrics || {};

    if (sender === "customer") {
      // Simulate sentiment analysis
      const currentSentiment =
        typeof conversation.metrics.sentiment === "number"
          ? conversation.metrics.sentiment
          : 0.7;
      conversation.metrics.sentiment = Math.max(
        0.1,
        Math.min(1.0, currentSentiment - 0.1 + Math.random() * 0.2),
      );
    }

    await conversation.save();

    emitSocketEvent({
      type: "message_update",
      conversationId: conversation.id,
      message: newMessage,
      timestamp: new Date(),
    });

    if (conversation.metrics) {
      emitSocketEvent({
        type: "metrics_update",
        conversationId: conversation.id,
        metrics: conversation.metrics,
        timestamp: new Date(),
      });
    }

    res.status(201).json(newMessage);
  } catch (error) {
    next(error);
  }
});

// Update conversation status
router.patch("/:id/status", async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ message: "Status is required" });
    }

    if (!ALLOWED_STATUS.has(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const conversation = await Conversation.findOne({ id: req.params.id });

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    conversation.status = status;

    // If resolved, set end time
    if (status === "resolved") {
      conversation.endTime = new Date();
    } else {
      conversation.endTime = undefined;
    }

    await conversation.save();

    emitSocketEvent({
      type: "status_update",
      conversationId: conversation.id,
      status: conversation.status,
      timestamp: new Date(),
    });

    res.json({ message: "Status updated", status });
  } catch (error) {
    next(error);
  }
});

// Add tags to a conversation
router.post("/:id/tags", async (req, res, next) => {
  try {
    const { tags } = req.body;

    if (!tags || !Array.isArray(tags)) {
      return res.status(400).json({ message: "Tags array is required" });
    }

    const conversation = await Conversation.findOne({ id: req.params.id });

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found" });
    }

    // Add new tags (avoid duplicates)
    const uniqueTags = [...new Set([...conversation.tags, ...tags])];
    conversation.tags = uniqueTags;

    await conversation.save();

    res.json({ message: "Tags added", tags: conversation.tags });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
