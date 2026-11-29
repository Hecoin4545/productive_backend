const mongoose = require('mongoose');

const schedulePhaseSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  date: {
    type: String,
    default: ''
  },
  startTime: {
    type: String,
    default: '09:00'
  },
  endTime: {
    type: String,
    default: '10:00'
  },
  type: {
    type: String,
    enum: [
      'opening',
      'hacking',
      'checkpoint',
      'contest_window',
      'submission',
      'pitch',
      'upsolve',
      'break',
      'other'
    ],
    default: 'hacking'
  },
  notes: {
    type: String,
    default: ''
  },
  completed: {
    type: Boolean,
    default: false
  }
}, { _id: true });

const teamMemberSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  role: {
    type: String,
    default: ''
  },
  handle: {
    type: String,
    default: ''
  }
}, { _id: true });

const prepItemSchema = new mongoose.Schema({
  label: {
    type: String,
    required: true,
    trim: true
  },
  done: {
    type: Boolean,
    default: false
  }
}, { _id: true });

const linkSchema = new mongoose.Schema({
  label: {
    type: String,
    required: true,
    trim: true
  },
  url: {
    type: String,
    required: true,
    trim: true
  }
}, { _id: true });

const reminderConfigSchema = new mongoose.Schema({
  enabled: {
    type: Boolean,
    default: true
  },
  intervalMinutes: {
    type: Number,
    default: 60,
    min: 5,
    max: 1440
  },
  leadMinutes: {
    type: Number,
    default: 30,
    min: 5,
    max: 1440
  },
  notifyDesktop: {
    type: Boolean,
    default: true
  },
  notifySound: {
    type: Boolean,
    default: true
  },
  notifyEmail: {
    type: Boolean,
    default: false
  },
  lastRemindedAt: {
    type: Date,
    default: null
  },
  lastEmailSentAt: {
    type: Date,
    default: null
  },
  snoozedUntil: {
    type: Date,
    default: null
  }
}, { _id: false });

const planEventSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    enum: ['hackathon', 'dsa', 'cp', 'other'],
    default: 'hackathon'
  },
  platformOrVenue: {
    type: String,
    default: '',
    trim: true
  },
  mode: {
    type: String,
    enum: ['online', 'in-person', 'hybrid'],
    default: 'online'
  },
  eventUrl: {
    type: String,
    default: '',
    trim: true
  },
  startDate: {
    type: Date,
    required: true
  },
  startTime: {
    type: String,
    default: '09:00'
  },
  endDate: {
    type: Date,
    required: true
  },
  endTime: {
    type: String,
    default: '21:00'
  },
  status: {
    type: String,
    enum: ['planned', 'registered', 'in_progress', 'completed', 'archived'],
    default: 'planned'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'high'
  },
  participationType: {
    type: String,
    enum: ['solo', 'team'],
    default: 'solo'
  },
  teamName: {
    type: String,
    default: '',
    trim: true
  },
  teamMembers: [teamMemberSchema],
  registrationStatus: {
    type: String,
    enum: ['not_registered', 'registered', 'waitlisted', 'qualified'],
    default: 'registered'
  },
  problemTrackOrTheme: {
    type: String,
    default: '',
    trim: true
  },
  techStackOrLanguages: [{
    type: String,
    trim: true
  }],
  targetGoal: {
    type: String,
    default: '',
    trim: true
  },
  prizeOrRatingTarget: {
    type: String,
    default: '',
    trim: true
  },
  schedule: [schedulePhaseSchema],
  prepChecklist: [prepItemSchema],
  links: [linkSchema],
  notes: {
    type: String,
    default: ''
  },
  reminderConfig: {
    type: reminderConfigSchema,
    default: () => ({})
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

planEventSchema.pre('save', function () {
  this.updatedAt = Date.now();
});

module.exports = mongoose.model('PlanEvent', planEventSchema);
