const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const PlanEvent = require('../models/PlanEvent');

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
  'notes'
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
        updates[field] = req.body[field];
      }
    }

    const plan = await PlanEvent.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      updates,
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
