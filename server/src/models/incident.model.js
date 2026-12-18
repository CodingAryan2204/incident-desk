import mongoose from 'mongoose';

export const SEVERITIES = ['critical', 'high', 'medium', 'low'];
export const STATUSES = ['open', 'investigating', 'resolved'];

const timelineEntrySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['created', 'status', 'note'], required: true },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    service: { type: String, required: true, trim: true, maxlength: 60 },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: STATUSES, default: 'open' },
    assignee: { type: String, trim: true, maxlength: 60, default: '' },
    resolvedAt: { type: Date, default: null },
    timeline: { type: [timelineEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

// Supports the main list query: filter by status, newest first.
incidentSchema.index({ status: 1, createdAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
