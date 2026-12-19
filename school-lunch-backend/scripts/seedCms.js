import 'dotenv/config';
import mongoose from 'mongoose';
import {
  SitePage,
  CmsService,
  BlogPost,
  JobOpening,
  ClientPartner,
  Testimonial,
  FaqItem,
} from '../src/modules/cms/cms.models.js';

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;

async function seedCms() {
  if (!MONGO_URI) {
    throw new Error('Missing MONGO_URI / MONGODB_URI in environment.');
  }

  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB for CMS seeding...');

  // 1. Static / Section-based pages (Home, About, Contact, Privacy & Terms)
  const pages = [
    {
      slug: 'home',
      title: 'Home',
      heroHeading: 'Smarter, Healthier K-12 School Lunch Management',
      heroSubheading:
        'Unify nutrition compliance, waste analytics, and predictive inventory in one platform built for modern school kitchens.',
      heroMediaUrl: '',
      sections: [
        {
          heading: 'Our Vision',
          body: 'To help every school serve nutritious, compliant meals while eliminating avoidable food waste and manual inventory headaches.',
          order: 1,
        },
        {
          heading: 'Why NutriKitchen?',
          body: 'AI-powered meal planning, live stockout forecasting, automated Purchase Orders, and built-in nutrition guideline tracking—all in one dashboard.',
          order: 2,
        },
      ],
      seoTitle: 'NutriKitchen — K-12 School Lunch Management',
      seoDescription: 'AI-assisted school lunch, nutrition, waste tracking, and inventory platform.',
    },
    {
      slug: 'about',
      title: 'About Us',
      heroHeading: 'Built for School Kitchens, Dietitians & Operations Teams',
      heroSubheading:
        'NutriKitchen replaces spreadsheets with intelligent workflows designed specifically for K-12 food service.',
      sections: [
        {
          heading: 'Our Mission',
          body: 'Empower schools to deliver balanced meals on budget with real-time visibility into ingredients, vendors, and daily plate waste.',
          order: 1,
        },
        {
          heading: 'Our Journey',
          body: 'Started as a focused kitchen-ops platform, NutriKitchen now combines predictive inventory, vendor price comparison, and AI assistance.',
          order: 2,
        },
        {
          heading: 'Key Achievements',
          body: 'End-to-end automated PO drafting, live waste analytics, and unit-converted vendor comparisons helping teams save time and cost every week.',
          order: 3,
        },
      ],
      seoTitle: 'About Us — NutriKitchen',
    },
    {
      slug: 'contact',
      title: 'Contact Us',
      heroHeading: 'Get in Touch with NutriKitchen',
      heroSubheading:
        'Questions about onboarding, pricing, or a live demo for your school? Reach out to our team.',
      meta: {
        email: 'support@nutrikitchen.cv',
        phone: '+91 90000 00000',
        address: 'Amaravati, Andhra Pradesh, India',
        supportHours: 'Mon – Sat, 9:00 AM – 6:00 PM IST',
      },
      sections: [],
      seoTitle: 'Contact Us — NutriKitchen',
    },
    {
      slug: 'privacy-terms',
      title: 'Privacy Policy & Terms of Service',
      heroHeading: 'Privacy Policy & Terms of Service',
      heroSubheading: 'Last updated: December 2026',
      sections: [
        {
          heading: 'Privacy Policy',
          body: 'We collect only the information required to operate school lunch accounts, respond to enquiries, and review job applications. We never sell personal data to third parties.',
          order: 1,
        },
        {
          heading: 'Data Security',
          body: 'All API traffic is encrypted over HTTPS. Role-based access controls ensure sensitive operational and admin data stays restricted to authorised staff.',
          order: 2,
        },
        {
          heading: 'Terms of Service',
          body: 'By using NutriKitchen, schools and visitors agree to provide accurate information, keep login credentials secure, and use the platform solely for lawful food-service operations.',
          order: 3,
        },
      ],
      seoTitle: 'Privacy Policy & Terms — NutriKitchen',
    },
  ];

  for (const page of pages) {
    await SitePage.findOneAndUpdate({ slug: page.slug }, page, {
      upsert: true,
      new: true,
    });
  }

  // 2. Services / Products
  await CmsService.deleteMany({});
  await CmsService.insertMany([
    {
      name: 'Predictive Inventory & Smart POs',
      summary: 'Forecast stockouts from real consumption and compare vendor quotes instantly.',
      description: 'Automatically tracks daily burn rates, open purchase orders, and unit-converted vendor pricing so you reorder the right quantity at the best cost.',
      features: ['Daily burn rate tracking', 'Stockout risk alerts', 'One-click Draft POs'],
      pricingLabel: 'Included in Standard',
      order: 1,
    },
    {
      name: 'Food Waste Analytics',
      summary: 'Track prepared vs. served vs. wasted meals with financial loss insights.',
      description: 'Identify top waste drivers across meals and dates using interactive Recharts dashboards.',
      features: ['Daily waste trends', 'Meal-wise breakdown', 'Cost loss calculation'],
      pricingLabel: 'Included in Standard',
      order: 2,
    },
    {
      name: 'NutriKitchen AI Assistant',
      summary: 'Ask natural-language questions against your live kitchen and nutrition data.',
      description: 'Powered by Gemini with read-only tools for checking guidelines, stock, waste, and menus in seconds.',
      features: ['Live data queries', 'Nutrition guideline checks', 'Fast operational summaries'],
      pricingLabel: 'Pro Add-on',
      order: 3,
    },
  ]);

  // 3. Blog / Insights
  await BlogPost.deleteMany({});
  await BlogPost.insertMany([
    {
      title: 'How Predictive Inventory Cuts School Kitchen Food Waste',
      slug: 'predictive-inventory-cuts-school-food-waste',
      excerpt: 'Moving from manual estimates to daily burn-rate forecasting keeps shelves stocked without over-ordering.',
      content: 'Over-ordering perishable ingredients is one of the biggest hidden costs in K-12 food service. By linking OUT stock movements with open purchase orders, NutriKitchen calculates exact days of cover and flags critical items before menus are disrupted.',
      category: 'Operations',
      tags: ['inventory', 'food-waste', 'automation'],
      status: 'published',
      publishedAt: new Date(),
    },
    {
      title: 'Designing Balanced K-12 Menus Within Budget',
      slug: 'designing-balanced-k12-menus-within-budget',
      excerpt: 'Practical tips for meeting student nutrition guidelines while controlling per-meal ingredient costs.',
      content: 'Balancing calories, protein, and micronutrients gets much simpler when nutrition rules and vendor quotes live in the same workspace. Comparing unit-converted vendor prices ensures schools never overpay for staples.',
      category: 'Nutrition',
      tags: ['nutrition', 'menus', 'procurement'],
      status: 'published',
      publishedAt: new Date(),
    },
  ]);

  // 4. Careers
  await JobOpening.deleteMany({});
  await JobOpening.insertMany([
    {
      title: 'Full-Stack Developer Intern',
      department: 'Engineering',
      location: 'Remote / Amaravati',
      employmentType: 'Internship',
      description: 'Work on Next.js, Node.js/Express, and MongoDB features for school food-service operations.',
      requirements: ['Comfort with React / Next.js', 'Basic Node.js & REST APIs', 'MongoDB familiarity'],
      isActive: true,
    },
    {
      title: 'School Nutrition Onboarding Specialist',
      department: 'Operations',
      location: 'Hybrid',
      employmentType: 'Full-time',
      description: 'Help partner schools migrate menus, nutrition guidelines, and vendor catalogs onto NutriKitchen.',
      requirements: ['Strong communication skills', 'Interest in K-12 nutrition or SaaS onboarding'],
      isActive: true,
    },
  ]);

  // 5. Clients / Partners
  await ClientPartner.deleteMany({});
  await ClientPartner.insertMany([
    { name: 'Greenfield Public School', type: 'client', description: 'Pilot K-12 campus running daily lunch ops.', order: 1 },
    { name: 'Sunrise Academy', type: 'client', description: 'Uses waste analytics and automated PO workflows.', order: 2 },
    { name: 'FreshHarvest Foods', type: 'partner', description: 'Regional produce & staple supplier partner.', order: 3 },
  ]);

  // 6. Testimonials
  await Testimonial.deleteMany({});
  await Testimonial.insertMany([
    {
      authorName: 'Ananya Rao',
      role: 'Kitchen Operations Manager',
      organization: 'Greenfield Public School',
      quote: 'Predictive inventory alone saved our team hours every week—no more last-minute ingredient shortages.',
      rating: 5,
    },
    {
      authorName: 'Prakash Nair',
      role: 'School Administrator',
      organization: 'Sunrise Academy',
      quote: 'The food waste dashboard made it crystal clear which meals students loved and where we were losing budget.',
      rating: 5,
    },
  ]);

  // 7. FAQs
  await FaqItem.deleteMany({});
  await FaqItem.insertMany([
    {
      question: 'Can our admin team edit website pages without a developer?',
      answer: 'Yes. All 10 public pages are connected to the Admin CMS panel so authorised staff can update text, services, blogs, careers, clients, testimonials, and FAQs directly.',
      category: 'CMS & Admin',
      order: 1,
    },
    {
      question: 'How does predictive inventory calculate reorder quantities?',
      answer: 'It looks at recent OUT stock consumption, calculates daily burn rate, subtracts current stock and open Purchase Orders, and recommends a reorder amount based on your target cover days.',
      category: 'Inventory',
      order: 2,
    },
    {
      question: 'Is role-based access supported?',
      answer: 'Yes. CMS management endpoints require an authenticated Admin or Content Manager role.',
      category: 'Security',
      order: 3,
    },
  ]);

  console.log('CMS seed completed successfully.');
  await mongoose.disconnect();
}

seedCms().catch((err) => {
  console.error('CMS seed failed:', err);
  process.exit(1);
});
