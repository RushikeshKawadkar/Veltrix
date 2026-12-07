import { Router } from 'express';
import { isDbConnected } from '../config/db.js';
import { Conversation } from '../models/Conversation.js';

const router = Router();

function requireDatabase(req, res, next) {
  if (!isDbConnected()) {
    return res.status(503).json({
      error: {
        code: 'DB_UNAVAILABLE',
        message: 'MongoDB is not configured or connected. Using local browser storage fallback.',
        persistence: 'local',
      },
    });
  }
  return next();
}

router.use(requireDatabase);

router.get('/', async (_req, res, next) => {
  try {
    const conversations = await Conversation.find()
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { title, selectedProvider, selectedModel, pinned, projectId, messages } = req.body || {};
    const conversation = await Conversation.create({
      title: title || 'New Conversation',
      selectedProvider: selectedProvider || 'openai',
      selectedModel: selectedModel || '',
      pinned: Boolean(pinned),
      projectId: projectId || null,
      messages: Array.isArray(messages) ? messages : [],
    });
    res.status(201).json({ conversation });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { title, selectedProvider, selectedModel, pinned, projectId, messages } = req.body || {};
    const updates = {};
    if (typeof title === 'string') updates.title = title;
    if (typeof selectedProvider === 'string') updates.selectedProvider = selectedProvider;
    if (typeof selectedModel === 'string') updates.selectedModel = selectedModel;
    if (typeof pinned === 'boolean') updates.pinned = pinned;
    if (projectId !== undefined) updates.projectId = projectId || null;
    if (Array.isArray(messages)) updates.messages = messages;

    const conversation = await Conversation.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!conversation) {
      return res.status(404).json({
        error: { code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found.' },
      });
    }

    return res.json({ conversation });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Conversation.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return res.status(404).json({
        error: { code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found.' },
      });
    }
    return res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    return next(err);
  }
});

router.delete('/', async (_req, res, next) => {
  try {
    await Conversation.deleteMany({});
    res.json({ cleared: true });
  } catch (err) {
    next(err);
  }
});

export default router;
