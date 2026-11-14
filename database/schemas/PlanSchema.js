'use strict'
const { Schema, model } = require('mongoose')

const PlanSchema = new Schema({
  guildId: { type: String, required: true, unique: true },
  tier: { type: String, enum: ['free', 'pro', 'vip'], default: 'free' },
  licenseKey: { type: String, default: null },
  activatedBy: { type: String, default: null },
  activatedAt: { type: Date, default: null },
  expiresAt: { type: Date, default: null },
  notes: { type: String, default: '' },
}, { timestamps: true })

module.exports = model('Plan', PlanSchema)
