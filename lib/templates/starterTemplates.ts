// lib/templates/starterTemplates.ts
import type { LayoutASTDocument, LayoutASTNode } from '@/types/ast';

export interface StarterTemplate {
  id: string;
  name: string;
  description: string;
  category: 'Landing' | 'Dashboard' | 'Forms' | 'Blank';
  thumbnailIcon: string;
  createDocument: () => LayoutASTDocument;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'blank',
    name: 'Blank Canvas',
    description: 'Start with a clean slate for freeform vector drawing and layout composition.',
    category: 'Blank',
    thumbnailIcon: '📐',
    createDocument: () => {
      const now = new Date().toISOString();
      return {
        version: '1.0.0',
        metadata: {
          title: 'Untitled Layout',
          targetFramework: 'react-tailwind',
          createdAt: now,
          updatedAt: now,
        },
        tokens: [
          { id: 'tok-primary', category: 'color', key: 'color-primary', value: '#388BFD' },
          { id: 'tok-bg', category: 'color', key: 'color-bg', value: '#0B0F14' },
        ],
        components: [],
        root: {
          id: crypto.randomUUID(),
          type: 'container',
          name: 'Root Container',
          layoutProps: {
            display: 'flex',
            direction: 'column',
            gap: 16,
            width: 'full',
            height: 'auto',
          },
          children: [],
        },
      };
    },
  },
  {
    id: 'saas-hero',
    name: 'SaaS Landing Hero',
    description: 'Landing page with navigation, a headline and two calls to action.',
    category: 'Landing',
    thumbnailIcon: '🚀',
    createDocument: () => {
      const now = new Date().toISOString();
      const rootId = crypto.randomUUID();
      const navId = crypto.randomUUID();
      const heroId = crypto.randomUUID();
      const ctaRowId = crypto.randomUUID();

      const children: LayoutASTNode[] = [
        {
          id: navId,
          type: 'flex',
          name: 'Navigation Bar',
          layoutProps: {
            display: 'flex',
            direction: 'row',
            alignment: 'between',
            crossAlignment: 'center',
            width: 'full',
            height: 52,
            padding: 16,
          },
          styleProps: {
            backgroundColor: '#121820',
            borderRadius: 4,
            borderColor: '#202D3D',
          },
          children: [
            {
              id: crypto.randomUUID(),
              type: 'text',
              name: 'Brand Logo',
              layoutProps: { display: 'block', width: 'auto', height: 'auto' },
              textContent: 'DrawLayout Studio', styleProps: { fontSize: 16, fontWeight: 'bold', color: '#74baff' },
            },
            {
              id: crypto.randomUUID(),
              type: 'button',
              name: 'Sign In CTA',
              layoutProps: { display: 'flex', direction: 'row', width: 90, height: 32 },
              textContent: 'Sign In', styleProps: { backgroundColor: '#2362c3', color: '#FFFFFF', borderRadius: 4, fontWeight: 'semibold' },
            },
          ],
        },
        {
          id: heroId,
          type: 'container',
          name: 'Hero Section',
          layoutProps: {
            display: 'flex',
            direction: 'column',
            alignment: 'center',
            crossAlignment: 'center',
            gap: 16,
            width: 'full',
            height: 'auto',
            padding: 24,
          },
          children: [
            {
              id: crypto.randomUUID(),
              type: 'text',
              name: 'Hero Headline',
              layoutProps: { display: 'block', width: 'auto', height: 'auto' },
              textContent: 'One layout. Five exports.', styleProps: { fontSize: 32, fontWeight: 'bold', color: '#F0F3F6', textAlign: 'center' },
            },
            {
              id: crypto.randomUUID(),
              type: 'text',
              name: 'Hero Subtitle',
              layoutProps: { display: 'block', width: 'auto', height: 'auto' },
              textContent: 'Start with a wireframe, then take the code into your project.', styleProps: { fontSize: 14, color: '#a9b8ce', textAlign: 'center' },
            },
            {
              id: ctaRowId,
              type: 'flex',
              name: 'CTA Button Row',
              layoutProps: {
                display: 'flex',
                direction: 'row',
                gap: 12,
                alignment: 'center',
                crossAlignment: 'center',
                width: 'auto',
                height: 'auto',
              },
              children: [
                {
                  id: crypto.randomUUID(),
                  type: 'button',
                  name: 'Primary CTA',
                  layoutProps: { display: 'flex', direction: 'row', width: 140, height: 40 },
                  textContent: 'Start Building', styleProps: { backgroundColor: '#2362c3', color: '#FFFFFF', borderRadius: 4, fontWeight: 'bold' },
                },
                {
                  id: crypto.randomUUID(),
                  type: 'button',
                  name: 'Secondary CTA',
                  layoutProps: { display: 'flex', direction: 'row', width: 120, height: 40 },
                  textContent: 'Live Demo', styleProps: { backgroundColor: '#121820', color: '#F0F3F6', borderRadius: 4, fontWeight: 'medium', borderColor: '#202D3D' },
                },
              ],
            },
          ],
        },
      ];

      return {
        version: '1.0.0',
        metadata: {
          title: 'SaaS Landing Page',
          targetFramework: 'react-tailwind',
          createdAt: now,
          updatedAt: now,
        },
        tokens: [
          { id: 'tok-brand', category: 'color', key: 'color-brand', value: '#388BFD' },
          { id: 'tok-dark', category: 'color', key: 'color-dark', value: '#0B0F14' },
        ],
        components: [],
        root: {
          id: rootId,
          type: 'container',
          name: 'Page Wrapper',
          layoutProps: {
            display: 'flex',
            direction: 'column',
            gap: 24,
            width: 'full',
            height: 'auto',
            padding: 24,
          },
          styleProps: {
            backgroundColor: '#0B0F14',
            minHeight: '100vh',
          },
          children,
        },
      };
    },
  },
  {
    id: 'dashboard-grid',
    name: 'Analytics Dashboard',
    description: 'Three summary metrics and seven days of sample signups.',
    category: 'Dashboard',
    thumbnailIcon: '📊',
    createDocument: () => {
      const now = new Date().toISOString();
      const rootId = crypto.randomUUID();
      const metricsGridId = crypto.randomUUID();
      const mainCardId = crypto.randomUUID();

      const children: LayoutASTNode[] = [
        {
          id: crypto.randomUUID(),
          type: 'text',
          name: 'Dashboard Title',
          layoutProps: { display: 'block', width: 'auto', height: 'auto' },
          textContent: 'Platform Telemetry', styleProps: { fontSize: 20, fontWeight: 'bold', color: '#F0F3F6' },
        },
        {
          id: metricsGridId,
          type: 'grid',
          name: 'Metrics Grid (3-Col)',
          layoutProps: {
            display: 'grid',
            gridCols: 3,
            gap: 12,
            width: 'full',
            height: 'auto',
          },
          children: [
            {
              id: crypto.randomUUID(),
              type: 'card',
              name: 'Inverted Hero Revenue Card',
              layoutProps: { display: 'flex', direction: 'column', gap: 6, padding: 16, width: 'full', height: 'auto' },
              styleProps: { backgroundColor: '#18222D', borderRadius: 4, borderColor: '#388BFD' },
              children: [
                { id: crypto.randomUUID(), type: 'text', name: 'Label', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'TOTAL REVENUE', styleProps: { fontSize: 11, color: '#74baff', fontWeight: 'semibold' } },
                { id: crypto.randomUUID(), type: 'text', name: 'Value', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: '$84,230', styleProps: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF' } },
              ],
            },
            {
              id: crypto.randomUUID(),
              type: 'card',
              name: 'Active Users Card',
              layoutProps: { display: 'flex', direction: 'column', gap: 6, padding: 16, width: 'full', height: 'auto' },
              styleProps: { backgroundColor: '#121820', borderRadius: 4, borderColor: '#202D3D' },
              children: [
                { id: crypto.randomUUID(), type: 'text', name: 'Label', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'ACTIVE USERS', styleProps: { fontSize: 11, color: '#a9b8ce' } },
                { id: crypto.randomUUID(), type: 'text', name: 'Value', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: '12,450', styleProps: { fontSize: 24, fontWeight: 'bold', color: '#D29922' } },
              ],
            },
            {
              id: crypto.randomUUID(),
              type: 'card',
              name: 'Conversion Card',
              layoutProps: { display: 'flex', direction: 'column', gap: 6, padding: 16, width: 'full', height: 'auto' },
              styleProps: { backgroundColor: '#121820', borderRadius: 4, borderColor: '#202D3D' },
              children: [
                { id: crypto.randomUUID(), type: 'text', name: 'Label', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'CONVERSION RATE', styleProps: { fontSize: 11, color: '#a9b8ce' } },
                { id: crypto.randomUUID(), type: 'text', name: 'Value', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: '4.8%', styleProps: { fontSize: 24, fontWeight: 'bold', color: '#3FB950' } },
              ],
            },
          ],
        },
        {
          id: mainCardId,
          type: 'card',
          name: 'Primary Chart Panel',
          layoutProps: { display: 'flex', direction: 'column', gap: 12, padding: 16, width: 'full', height: 260 },
          styleProps: { backgroundColor: '#121820', borderRadius: 4, borderColor: '#202D3D' },
          children: [
            { id: crypto.randomUUID(), type: 'text', name: 'Chart Header', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'New accounts this week', styleProps: { fontSize: 14, fontWeight: 'semibold', color: '#F0F3F6' } },
            {
              id: crypto.randomUUID(), type: 'flex', name: 'Daily signups',
              layoutProps: { display: 'flex', direction: 'row', width: 'full', height: 184, gap: 6, crossAlignment: 'end', alignment: 'around' },
              children: [28, 43, 37, 52, 64, 48, 59].map((count, i): LayoutASTNode => {
                const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i];
                return {
                  id: crypto.randomUUID(), type: 'flex', name: day + ' signups',
                  layoutProps: { display: 'flex', direction: 'column', gap: 4, crossAlignment: 'center' },
                  children: [
                    {
                      id: crypto.randomUUID(), type: 'text', name: day + ' value', textContent: String(count),
                      layoutProps: { display: 'block' }, styleProps: { color: '#d8e7fa', fontSize: 13 },
                    },
                    {
                      id: crypto.randomUUID(), type: 'container', name: day + ' bar',
                      layoutProps: { display: 'block', width: 24, height: count * 2 },
                      styleProps: { backgroundColor: '#74baff', borderRadius: 3 }, children: [],
                    },
                    {
                      id: crypto.randomUUID(), type: 'text', name: day + ' label', textContent: day,
                      layoutProps: { display: 'block' }, styleProps: { color: '#a9b8ce', fontSize: 12 },
                    },
                  ],
                };
              }),
            },
          ],
        },
      ];

      return {
        version: '1.0.0',
        metadata: {
          title: 'Analytics Dashboard',
          targetFramework: 'react-tailwind',
          createdAt: now,
          updatedAt: now,
        },
        tokens: [
          { id: 'tok-cobalt', category: 'color', key: 'color-cobalt', value: '#388BFD' },
          { id: 'tok-ochre', category: 'color', key: 'color-ochre', value: '#D29922' },
        ],
        components: [],
        root: {
          id: rootId,
          type: 'container',
          name: 'Dashboard Container',
          layoutProps: {
            display: 'flex',
            direction: 'column',
            gap: 16,
            width: 'full',
            height: 'auto',
            padding: 20,
          },
          styleProps: {
            backgroundColor: '#0B0F14',
            minHeight: '100vh',
          },
          children,
        },
      };
    },
  },
  {
    id: 'split-auth',
    name: 'Split Auth Form',
    description: 'Split screen layout featuring brand visual on the left and login/registration form fields on the right.',
    category: 'Forms',
    thumbnailIcon: '🔐',
    createDocument: () => {
      const now = new Date().toISOString();
      const rootId = crypto.randomUUID();
      const formContainerId = crypto.randomUUID();
      const brandHeroId = crypto.randomUUID();

      const children: LayoutASTNode[] = [
        {
          id: brandHeroId,
          type: 'container',
          name: 'Left Brand Panel',
          layoutProps: {
            display: 'flex',
            direction: 'column',
            alignment: 'center',
            crossAlignment: 'center',
            gap: 16,
            width: 'full',
            height: 'full',
            padding: 32,
          },
          styleProps: {
            backgroundColor: '#121820',
          },
          children: [
            { id: crypto.randomUUID(), type: 'text', name: 'Brand Title', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'DrawLayout Studio', styleProps: { fontSize: 24, fontWeight: 'bold', color: '#74baff' } },
            { id: crypto.randomUUID(), type: 'text', name: 'Brand Tagline', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'Save your layouts and pick up where you left off.', styleProps: { fontSize: 13, color: '#a9b8ce', textAlign: 'center' } },
          ],
        },
        {
          id: formContainerId,
          type: 'container',
          name: 'Right Form Container',
          layoutProps: {
            display: 'flex',
            direction: 'column',
            alignment: 'center',
            crossAlignment: 'center',
            gap: 14,
            width: 'full',
            height: 'full',
            padding: 32,
          },
          styleProps: {
            backgroundColor: '#0B0F14',
            minHeight: '100vh',
          },
          children: [
            { id: crypto.randomUUID(), type: 'text', name: 'Form Heading', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'Welcome back', styleProps: { fontSize: 18, fontWeight: 'bold', color: '#F0F3F6' } },
            { id: crypto.randomUUID(), type: 'input', name: 'Email Input', layoutProps: { display: 'block', width: 260, height: 36 }, styleProps: { placeholder: 'name@work.com', borderRadius: 4 } },
            { id: crypto.randomUUID(), type: 'input', name: 'Password Input', layoutProps: { display: 'block', width: 260, height: 36 }, styleProps: { placeholder: '••••••••', inputType: 'password', borderRadius: 4 } },
            { id: crypto.randomUUID(), type: 'button', name: 'Submit Button', layoutProps: { display: 'flex', direction: 'row', width: 260, height: 36 }, textContent: 'Sign In', styleProps: { backgroundColor: '#2362c3', color: '#FFFFFF', borderRadius: 4, fontWeight: 'bold' } },
          ],
        },
      ];

      return {
        version: '1.0.0',
        metadata: {
          title: 'Authentication Page',
          targetFramework: 'react-tailwind',
          createdAt: now,
          updatedAt: now,
        },
        tokens: [],
        components: [],
        root: {
          id: rootId,
          type: 'flex',
          name: 'Split Auth Wrapper',
          layoutProps: {
            display: 'flex',
            direction: 'row',
            gap: 0,
            width: 'full',
            height: 'full',
          },
          styleProps: {
            backgroundColor: '#0B0F14',
            minHeight: '100vh',
          },
          children,
        },
      };
    },
  },
];
