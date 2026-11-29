const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const PlanEvent = require('../models/PlanEvent');
const User = require('../models/User');
const { sendPlanReminderEmail } = require('../utils/emailService');

const UPDATABLE_FIELDS = [
  'title',
  'category',
  'platformOrVenue',
  'mode',
  'eventUrl',
  'startDate',
  'startTime',
  'endDate',
  'endTime',
  'status',
  'priority',
  'participationType',
  'teamName',
  'teamMembers',
  'registrationStatus',
  'problemTrackOrTheme',
  'techStackOrLanguages',
  'targetGoal',
  'prizeOrRatingTarget',
  'schedule',
  'prepChecklist',
  'links',
  'notes',
  'reminderConfig'
];

// Get all plan events for user
router.get('/', auth, async (req, res) => {
  try {
    const { category, status, search } = req.query;
    const filter = { userId: req.userId };

    if (category && category !== 'all') {
      filter.category = category;
    }
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: regex },
        { platformOrVenue: regex },
        { problemTrackOrTheme: regex },
        { teamName: regex }
      ];
    }

    const plans = await PlanEvent.find(filter).sort({ startDate: 1, createdAt: -1 });
    res.json({ success: true, data: plans });
  } catch (error) {
    console.error('Get plans error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get single plan event
router.get('/:id', auth, async (req, res) => {
  try {
    const plan = await PlanEvent.findOne({ _id: req.params.id, userId: req.userId });
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Plan event not found' });
    }
    res.json({ success: true, data: plan });
  } catch (error) {
    console.error('Get plan error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Create plan event
router.post('/', auth, async (req, res) => {
  try {
    const { title, startDate, endDate } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Event title is required' });
    }
    if (!startDate) {
      return res.status(400).json({ success: false, message: 'Start date is required' });
    }

    const payload = { userId: req.userId };
    for (const field of UPDATABLE_FIELDS) {
      if (req.body[field] !== undefined) {
        payload[field] = req.body[field];
      }
    }
    payload.title = title.trim();
    payload.endDate = endDate || startDate;

    const plan = await PlanEvent.create(payload);
    res.status(201).json({ success: true, data: plan });
  } catch (error) {
    console.error('Create plan error:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
});

// Update plan event
router.put('/:id', auth, async (req, res) => {
  try {
    const updates = { updatedAt: Date.now() };
    for (const field of UPDATABLE_FIELDS) {
      if (req.body[field] !== undefined) {
        if (field === 'reminderConfig' && req.body.reminderConfig && typeof req.body.reminderConfig === 'object') {
          for (const [k, v] of Object.entries(req.body.reminderConfig)) {
            if (v !== undefined) {
              updates[`reminderConfig.${k}`] = v;
            }
          }
        } else {
          updates[field] = req.body[field];
        }
      }
    }

    const plan = await PlanEvent.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!plan) {
      return res.status(404).json({ success: false, message: 'Plan event not found' });
    }

    res.json({ success: true, data: plan });
  } catch (error) {
    console.error('Update plan error:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
});

// Send reminder email for a plan event (respects interval throttle unless force=true)
router.post('/:id/send-reminder-email', auth, async (req, res) => {
  try {
    const plan = await PlanEvent.findOne({ _id: req.params.id, userId: req.userId });
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Plan event not found' });
    }

    const force = Boolean(req.body?.force);
    const intervalMs = Math.max(5, plan.reminderConfig?.intervalMinutes || 60) * 60 * 1000;
    const lastSent = plan.reminderConfig?.lastEmailSentAt ? new Date(plan.reminderConfig.lastEmailSentAt).getTime() : 0;

    if (!force && lastSent && (Date.now() - lastSent) < intervalMs * 0.9) {
      return res.json({ success: true, skipped: true, reason: 'Already sent within current interval' });
    }

    const user = await User.findById(req.userId).select('name email');
    if (!user?.email) {
      return res.status(400).json({ success: false, message: 'User email not found' });
    }

    const pendingPrep = (plan.prepChecklist || []).filter(i => !i.done);
    const pendingPhases = (plan.schedule || []).filter(p => !p.completed);
    const result = await sendPlanReminderEmail(user.email, user.name, plan, {
      countdownText: req.body?.countdownText || 'Scheduled Check-in',
      pendingPrep,
      pendingPhases
    });

    if (result.success) {
      plan.reminderConfig = {
        ...(plan.reminderConfig?.toObject ? plan.reminderConfig.toObject() : (plan.reminderConfig || {})),
        lastEmailSentAt: new Date()
      };
      await plan.save();
    }

    res.json({
      success: result.success,
      skipped: Boolean(result.skipped),
      message: result.skipped ? result.reason : 'Reminder email dispatched',
      data: plan
    });
  } catch (error) {
    console.error('Send plan reminder email error:', error);
    res.status(500).json({ success: false, message: error.message || 'Could not send reminder email' });
  }
});

// Delete plan event
router.delete('/:id', auth, async (req, res) => {
  try {
    const plan = await PlanEvent.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Plan event not found' });
    }
    res.json({ success: true, message: 'Plan event deleted' });
  } catch (error) {
    console.error('Delete plan error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
