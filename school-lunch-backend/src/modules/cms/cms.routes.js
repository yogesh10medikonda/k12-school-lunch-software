import express from 'express';
import { authenticate } from '../../middleware/auth.js';
import {
  SitePage,
  CmsService,
  BlogPost,
  JobOpening,
  JobApplication,
  ClientPartner,
  Testimonial,
  FaqItem,
  ContactEnquiry,
} from './cms.models.js';

const router = express.Router();

// Optional role guard — adapts cleanly to your req.user shape
const requireCmsAdmin = (req, res, next) => {
  const role = (req.user?.role || '').toLowerCase();
  const allowed = ['admin', 'super_admin', 'content_manager', 'manager'];
  if (!req.user || (role && !allowed.includes(role))) {
    return res.status(403).json({
      success: false,
      message: 'Admin or Content Manager access required.',
    });
  }
  return next();
};

// Reusable CRUD helper for admin endpoints
function registerCrud(path, Model, defaultSort = { order: 1, createdAt: -1 }) {
  router.get(`/admin/${path}`, authenticate, requireCmsAdmin, async (_req, res, next) => {
    try {
      const items = await Model.find().sort(defaultSort);
      res.json({ success: true, data: items });
    } catch (err) {
      next(err);
    }
  });

  router.post(`/admin/${path}`, authenticate, requireCmsAdmin, async (req, res, next) => {
    try {
      const item = await Model.create(req.body);
      res.status(201).json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  });

  router.put(`/admin/${path}/:id`, authenticate, requireCmsAdmin, async (req, res, next) => {
    try {
      const item = await Model.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
      });
      if (!item) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      res.json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  });

  router.delete(`/admin/${path}/:id`, authenticate, requireCmsAdmin, async (req, res, next) => {
    try {
      const item = await Model.findByIdAndDelete(req.params.id);
      if (!item) {
        return res.status(404).json({ success: false, message: 'Item not found.' });
      }
      res.json({ success: true, message: 'Deleted successfully.' });
    } catch (err) {
      next(err);
    }
  });
}

// ==========================================
// PUBLIC ROUTES (no auth required)
// ==========================================

router.get('/public/pages/:slug', async (req, res, next) => {
  try {
    const page = await SitePage.findOne({ slug: req.params.slug.toLowerCase() });
    if (!page) {
      return res.status(404).json({ success: false, message: 'Page not found.' });
    }
    res.json({ success: true, data: page });
  } catch (err) {
    next(err);
  }
});

router.get('/public/services', async (_req, res, next) => {
  try {
    const data = await CmsService.find({ isPublished: true }).sort({ order: 1, createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/public/blogs', async (_req, res, next) => {
  try {
    const data = await BlogPost.find({ status: 'published' }).sort({ publishedAt: -1, createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/public/blogs/:slug', async (req, res, next) => {
  try {
    const post = await BlogPost.findOne({
      slug: req.params.slug.toLowerCase(),
      status: 'published',
    });
    if (!post) {
      return res.status(404).json({ success: false, message: 'Article not found.' });
    }
    res.json({ success: true, data: post });
  } catch (err) {
    next(err);
  }
});

router.get('/public/careers', async (_req, res, next) => {
  try {
    const data = await JobOpening.find({ isActive: true }).sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/public/careers/:jobId/apply', async (req, res, next) => {
  try {
    const job = await JobOpening.findById(req.params.jobId);
    if (!job || !job.isActive) {
      return res.status(404).json({ success: false, message: 'Job opening not found or closed.' });
    }
    const { applicantName, email, phone, resumeUrl, coverNote } = req.body;
    if (!applicantName || !email) {
      return res.status(400).json({ success: false, message: 'Name and email are required.' });
    }
    const application = await JobApplication.create({
      jobId: job._id,
      applicantName,
      email,
      phone,
      resumeUrl,
      coverNote,
    });
    res.status(201).json({ success: true, data: application, message: 'Application submitted!' });
  } catch (err) {
    next(err);
  }
});

router.get('/public/clients', async (_req, res, next) => {
  try {
    const data = await ClientPartner.find({ isPublished: true }).sort({ order: 1, createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/public/testimonials', async (_req, res, next) => {
  try {
    const data = await Testimonial.find({ isPublished: true }).sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/public/faqs', async (_req, res, next) => {
  try {
    const data = await FaqItem.find({ isPublished: true }).sort({ order: 1, createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/public/contact', async (req, res, next) => {
  try {
    const { name, email, phone, subject, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and message are required.',
      });
    }
    const enquiry = await ContactEnquiry.create({ name, email, phone, subject, message });
    res.status(201).json({ success: true, data: enquiry, message: 'Enquiry received!' });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// ADMIN ROUTES (protected)
// ==========================================

router.get('/admin/pages', authenticate, requireCmsAdmin, async (_req, res, next) => {
  try {
    const pages = await SitePage.find().sort({ slug: 1 });
    res.json({ success: true, data: pages });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/pages/:slug', authenticate, requireCmsAdmin, async (req, res, next) => {
  try {
    const slug = req.params.slug.toLowerCase();
    const page = await SitePage.findOneAndUpdate(
      { slug },
      { ...req.body, slug, updatedBy: req.user?.email || req.user?.name || 'admin' },
      { new: true, upsert: true, runValidators: true }
    );
    res.json({ success: true, data: page });
  } catch (err) {
    next(err);
  }
});

registerCrud('services', CmsService);
registerCrud('blogs', BlogPost, { createdAt: -1 });
registerCrud('careers', JobOpening, { createdAt: -1 });
registerCrud('clients', ClientPartner);
registerCrud('testimonials', Testimonial, { createdAt: -1 });
registerCrud('faqs', FaqItem);
registerCrud('enquiries', ContactEnquiry, { createdAt: -1 });

router.get('/admin/applications', authenticate, requireCmsAdmin, async (_req, res, next) => {
  try {
    const apps = await JobApplication.find().populate('jobId', 'title department').sort({ createdAt: -1 });
    res.json({ success: true, data: apps });
  } catch (err) {
    next(err);
  }
});

router.put('/admin/applications/:id', authenticate, requireCmsAdmin, async (req, res, next) => {
  try {
    const app = await JobApplication.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true, runValidators: true }
    );
    if (!app) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }
    res.json({ success: true, data: app });
  } catch (err) {
    next(err);
  }
});

export default router;
