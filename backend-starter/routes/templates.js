const express = require("express");
const router = express.Router();
const ResponseTemplate = require("../models/responseTemplate");
const { generateId } = require("../utils/helpers");

// GET /api/templates?shared=true
router.get("/", async (req, res, next) => {
  try {
    const { shared } = req.query;
    const filter = {};

    if (typeof shared !== "undefined") {
      filter.isShared = shared === true || shared === "true";
    }

    const templates = await ResponseTemplate.find(filter).sort({
      createdAt: -1,
    });

    res.json(templates);
  } catch (error) {
    next(error);
  }
});

// POST /api/templates
router.post("/", async (req, res, next) => {
  try {
    const { name, category, content, variables, isShared, createdBy } =
      req.body;

    if (!name || !category || !content) {
      return res
        .status(400)
        .json({ message: "Name, category, and content are required" });
    }

    const templateData = {
      id: req.body.id || generateId("tpl"),
      name,
      category,
      content,
      isShared: isShared === true || isShared === "true",
    };

    if (Array.isArray(variables)) {
      templateData.variables = variables;
    }

    if (createdBy) {
      templateData.createdBy = createdBy;
    }

    const template = await ResponseTemplate.create(templateData);
    res.status(201).json(template);
  } catch (error) {
    next(error);
  }
});

// GET /api/templates/:id
router.get("/:id", async (req, res, next) => {
  try {
    const template = await ResponseTemplate.findOne({ id: req.params.id });

    if (!template) {
      return res.status(404).json({ message: "Template not found" });
    }

    res.json(template);
  } catch (error) {
    next(error);
  }
});

// PATCH /api/templates/:id
router.patch("/:id", async (req, res, next) => {
  try {
    const { name, category, content, variables, isShared, createdBy } =
      req.body;
    const updates = {};

    if (name) updates.name = name;
    if (category) updates.category = category;
    if (content) updates.content = content;
    if (Array.isArray(variables)) updates.variables = variables;
    if (createdBy) updates.createdBy = createdBy;
    if (typeof isShared !== "undefined") {
      updates.isShared = isShared === true || isShared === "true";
    }

    const template = await ResponseTemplate.findOneAndUpdate(
      { id: req.params.id },
      updates,
      { new: true },
    );

    if (!template) {
      return res.status(404).json({ message: "Template not found" });
    }

    res.json(template);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/templates/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const template = await ResponseTemplate.findOneAndDelete({
      id: req.params.id,
    });

    if (!template) {
      return res.status(404).json({ message: "Template not found" });
    }

    res.json({ message: "Template deleted" });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
