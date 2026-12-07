import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema(
  {
    id: { type: String },
    kind: { type: String, enum: ['image', 'document'], default: 'document' },
    category: { type: String, default: 'text' },
    name: { type: String },
    mimeType: { type: String },
    size: { type: Number },
    summary: { type: String },
    dataUrl: { type: String },
    extractedText: { type: String },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, default: '' },
    reasoning: { type: String, default: '' },
    provider: { type: String, default: '' },
    providerLabel: { type: String, default: '' },
    model: { type: String, default: '' },
    image: {
      name: { type: String },
      mimeType: { type: String },
      dataUrl: { type: String },
    },
    attachments: { type: [attachmentSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    title: { type: String, default: 'New Conversation', trim: true, maxlength: 140 },
    selectedProvider: { type: String, default: 'openai' },
    selectedModel: { type: String, default: '' },
    pinned: { type: Boolean, default: false },
    projectId: { type: String, default: null },
    messages: { type: [messageSchema], default: [] },
  },
  {
    timestamps: true,
  }
);

export const Conversation = mongoose.model('Conversation', conversationSchema);
