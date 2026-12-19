import mongoose from 'mongoose';

const sectionSchema = new mongoose.Schema(
  {
    heading: { type: String, trim: true, required: true },
    body: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    ctaLabel: { type: String, default: '' },
    ctaHref: { type: String, default: '' },
    order: { type: Number, default: 0 },
  },
  { _id: true }
);

const sitePageSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      enum: ['home', 'about', 'contact', 'privacy-terms'],
    },
    title: { type: String, required: true, trim: true },
    heroHeading: { type: String, default: '' },
    heroSubheading: { type: String, default: '' },
    heroMediaUrl: { type: String, default: '' },
    sections: { type: [sectionSchema], default: [] },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} }, // e.g., address, phone, email, hours for Contact
    seoTitle: { type: String, default: '' },
    seoDescription: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

const cmsServiceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    summary: { type: String, default: '' },
    description: { type: String, default: '' },
    features: { type: [String], default: [] },
    pricingLabel: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const blogPostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    excerpt: { type: String, default: '' },
    content: { type: String, default: '' },
    coverImageUrl: { type: String, default: '' },
    category: { type: String, default: 'Insights' },
    tags: { type: [String], default: [] },
    author: { type: String, default: 'NutriKitchen Team' },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const jobOpeningSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    department: { type: String, default: 'General' },
    location: { type: String, default: 'Remote / Hybrid' },
    employmentType: {
      type: String,
      enum: ['Full-time', 'Part-time', 'Internship', 'Contract'],
      default: 'Full-time',
    },
    description: { type: String, default: '' },
    requirements: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const jobApplicationSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobOpening', required: true },
    applicantName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' },
    resumeUrl: { type: String, trim: true, default: '' },
    coverNote: { type: String, default: '' },
    status: {
      type: String,
      enum: ['new', 'shortlisted', 'interview', 'rejected', 'hired'],
      default: 'new',
    },
  },
  { timestamps: true }
);

const clientPartnerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['client', 'partner'], default: 'client' },
    logoUrl: { type: String, default: '' },
    websiteUrl: { type: String, default: '' },
    description: { type: String, default: '' },
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const testimonialSchema = new mongoose.Schema(
  {
    authorName: { type: String, required: true, trim: true },
    role: { type: String, default: '' },
    organization: { type: String, default: '' },
    quote: { type: String, required: true },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    avatarUrl: { type: String, default: '' },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const faqItemSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true },
    category: { type: String, default: 'General' },
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const contactEnquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' },
    subject: { type: String, trim: true, default: 'General Enquiry' },
    message: { type: String, required: true },
    status: { type: String, enum: ['new', 'reviewed', 'resolved'], default: 'new' },
  },
  { timestamps: true }
);

export const SitePage = mongoose.model('SitePage', sitePageSchema);
export const CmsService = mongoose.model('CmsService', cmsServiceSchema);
export const BlogPost = mongoose.model('BlogPost', blogPostSchema);
export const JobOpening = mongoose.model('JobOpening', jobOpeningSchema);
export const JobApplication = mongoose.model('JobApplication', jobApplicationSchema);
export const ClientPartner = mongoose.model('ClientPartner', clientPartnerSchema);
export const Testimonial = mongoose.model('Testimonial', testimonialSchema);
export const FaqItem = mongoose.model('FaqItem', faqItemSchema);
export const ContactEnquiry = mongoose.model('ContactEnquiry', contactEnquirySchema);
