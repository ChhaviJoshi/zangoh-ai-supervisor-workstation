const express = require("express");
const router = express.Router();
const Conversation = require("../models/conversation");
const { simulateDelay } = require("../utils/helpers");

const buildSummary = async () => {
  const [
    totalConversations,
    resolvedConversations,
    activeConversations,
    metricsAgg,
  ] = await Promise.all([
    Conversation.countDocuments(),
    Conversation.countDocuments({ status: "resolved" }),
    Conversation.countDocuments({ status: "active" }),
    Conversation.aggregate([
      {
        $match: {
          $or: [
            { "metrics.responseTime": { $type: "number" } },
            { "metrics.sentiment": { $type: "number" } },
          ],
        },
      },
      {
        $group: {
          _id: null,
          avgResponseTime: { $avg: "$metrics.responseTime" },
          satisfactionScore: { $avg: "$metrics.sentiment" },
        },
      },
    ]),
  ]);

  const avgResponseTime = metricsAgg[0]?.avgResponseTime || 0;
  const satisfactionScore = metricsAgg[0]?.satisfactionScore || 0;
  const resolutionRate = totalConversations
    ? resolvedConversations / totalConversations
    : 0;

  return {
    totalConversations,
    resolvedConversations,
    activeConversations,
    resolutionRate,
    avgResponseTime,
    satisfactionScore,
  };
};

// Simple placeholder – return empty metrics structure
router.get("/", async (_req, res, next) => {
  try {
    res.json({ conversations: [], agents: [], daily: [] });
  } catch (error) {
    next(error);
  }
});

// GET /api/analytics/summary
router.get("/summary", async (_req, res, next) => {
  try {
    const summary = await buildSummary();

    await simulateDelay(200);

    res.json(summary);
  } catch (error) {
    next(error);
  }
});

// GET /api/analytics/stream
router.get("/stream", async (req, res, next) => {
  try {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    if (typeof res.flushHeaders === "function") {
      res.flushHeaders();
    }

    let intervalId;

    const sendUpdate = async () => {
      try {
        const summary = await buildSummary();
        res.write(
          `data: ${JSON.stringify({ ...summary, timestamp: new Date() })}\n\n`,
        );
      } catch (error) {
        if (intervalId) {
          clearInterval(intervalId);
        }
        next(error);
      }
    };

    await sendUpdate();
    intervalId = setInterval(sendUpdate, 2000);

    req.on("close", () => {
      clearInterval(intervalId);
      res.end();
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
