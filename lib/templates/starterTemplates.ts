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
    description: 'Responsive header navigation, bold headline text, CTA button cluster, and mockup visual container.',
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
              textContent: 'DrawLayout Studio', styleProps: { fontSize: 16, fontWeight: 'bold', color: '#388BFD' },
            },
            {
              id: crypto.randomUUID(),
              type: 'button',
              name: 'Sign In CTA',
              layoutProps: { display: 'flex', direction: 'row', width: 90, height: 32 },
              textContent: 'Sign In', styleProps: { backgroundColor: '#388BFD', color: '#FFFFFF', borderRadius: 4, fontWeight: 'semibold' },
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
            padding: 48,
          },
          children: [
            {
              id: crypto.randomUUID(),
              type: 'text',
              name: 'Hero Headline',
              layoutProps: { display: 'block', width: 'auto', height: 'auto' },
              textContent: 'Design fast. Ship production code.', styleProps: { fontSize: 32, fontWeight: 'bold', color: '#F0F3F6', textAlign: 'center' },
            },
            {
              id: crypto.randomUUID(),
              type: 'text',
              name: 'Hero Subtitle',
              layoutProps: { display: 'block', width: 'auto', height: 'auto' },
              textContent: 'The deterministic CAD canvas that translates layouts directly to React, Vue, and Flutter.', styleProps: { fontSize: 14, color: '#7D8B99', textAlign: 'center' },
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
                  textContent: 'Start Building', styleProps: { backgroundColor: '#388BFD', color: '#FFFFFF', borderRadius: 4, fontWeight: 'bold' },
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
          },
          children,
        },
      };
    },
  },
  {
    id: 'dashboard-grid',
    name: 'Analytics Dashboard',
    description: 'Executive KPI metric cards with single inverted hero card paired with a primary telemetry chart.',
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
                { id: crypto.randomUUID(), type: 'text', name: 'Label', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'TOTAL REVENUE', styleProps: { fontSize: 11, color: '#388BFD', fontWeight: 'semibold' } },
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
                { id: crypto.randomUUID(), type: 'text', name: 'Label', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'ACTIVE USERS', styleProps: { fontSize: 11, color: '#7D8B99' } },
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
                { id: crypto.randomUUID(), type: 'text', name: 'Label', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'CONVERSION RATE', styleProps: { fontSize: 11, color: '#7D8B99' } },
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
            { id: crypto.randomUUID(), type: 'text', name: 'Chart Header', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'Weekly Telemetry Trend', styleProps: { fontSize: 14, fontWeight: 'semibold', color: '#F0F3F6' } },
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
            { id: crypto.randomUUID(), type: 'text', name: 'Brand Title', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'DrawLayout Studio', styleProps: { fontSize: 24, fontWeight: 'bold', color: '#388BFD' } },
            { id: crypto.randomUUID(), type: 'text', name: 'Brand Tagline', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'Deterministic CAD to Production Code Synthesis.', styleProps: { fontSize: 13, color: '#7D8B99', textAlign: 'center' } },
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
          },
          children: [
            { id: crypto.randomUUID(), type: 'text', name: 'Form Heading', layoutProps: { display: 'block', width: 'auto', height: 'auto' }, textContent: 'Welcome back', styleProps: { fontSize: 18, fontWeight: 'bold', color: '#F0F3F6' } },
            { id: crypto.randomUUID(), type: 'input', name: 'Email Input', layoutProps: { display: 'block', width: 260, height: 36 }, styleProps: { placeholder: 'name@work.com', borderRadius: 4 } },
            { id: crypto.randomUUID(), type: 'input', name: 'Password Input', layoutProps: { display: 'block', width: 260, height: 36 }, styleProps: { placeholder: '••••••••', inputType: 'password', borderRadius: 4 } },
            { id: crypto.randomUUID(), type: 'button', name: 'Submit Button', layoutProps: { display: 'flex', direction: 'row', width: 260, height: 36 }, textContent: 'Sign In', styleProps: { backgroundColor: '#388BFD', color: '#FFFFFF', borderRadius: 4, fontWeight: 'bold' } },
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
          },
          children,
        },
      };
    },
  },
];
