import type { LayoutASTDocument } from '@/types/ast';

export interface CompilerFixture {
  name: string;
  document: LayoutASTDocument;
}

function baseMetadata(title: string): LayoutASTDocument['metadata'] {
  return {
    title,
    targetFramework: 'react-tailwind',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

const simpleFlexRow: LayoutASTDocument = {
  version: '1.0.0',
  metadata: baseMetadata('Simple Flex Row'),
  tokens: [],
  components: [],
  root: {
    id: 'root',
    type: 'container',
    name: 'Toolbar',
    layoutProps: { display: 'flex', direction: 'row', alignment: 'between', crossAlignment: 'center', gap: 12, padding: 16, width: 'full' },
    children: [
      { id: 'label', type: 'text', name: 'Label', layoutProps: { display: 'block' }, textContent: 'Untitled layout' },
      { id: 'save-btn', type: 'button', name: 'SaveButton', layoutProps: { display: 'block' }, textContent: 'Save' },
    ],
  },
};

const nestedContainers: LayoutASTDocument = {
  version: '1.0.0',
  metadata: baseMetadata('Nested Containers'),
  tokens: [],
  components: [],
  root: {
    id: 'root',
    type: 'container',
    name: 'Page',
    layoutProps: { display: 'flex', direction: 'column', gap: 24, width: 'full', height: 'full' },
    children: [
      {
        id: 'header-row',
        type: 'flex',
        name: 'HeaderRow',
        layoutProps: { display: 'flex', direction: 'row', alignment: 'between', gap: 8 },
        children: [
          {
            id: 'title-card',
            type: 'card',
            name: 'TitleCard',
            layoutProps: { display: 'flex', direction: 'column', padding: 16, crossAlignment: 'start' },
            children: [
              { id: 'title-text', type: 'text', name: 'TitleText', layoutProps: { display: 'block' }, textContent: 'Dashboard' },
            ],
          },
        ],
      },
    ],
  },
};

const gridWithTokens: LayoutASTDocument = {
  version: '1.0.0',
  metadata: baseMetadata('Grid With Tokens'),
  tokens: [
    { id: 'tok-color-primary', category: 'color', key: 'primary', value: '#3b82f6' },
    { id: 'tok-spacing-md', category: 'spacing', key: 'md', value: '16px' },
    { id: 'tok-typography-body', category: 'typography', key: 'body', value: '14px/1.5 Inter, sans-serif' },
  ],
  components: [],
  root: {
    id: 'root',
    type: 'grid',
    name: 'CardGrid',
    layoutProps: { display: 'grid', gridCols: 3, gap: 16, padding: 24, width: 'full' },
    children: [
      { id: 'card-1', type: 'card', name: 'Card', layoutProps: { display: 'flex', direction: 'column', padding: 12 }, children: [{ id: 'card-1-text', type: 'text', name: 'CardText', layoutProps: { display: 'block' }, textContent: 'One' }] },
      { id: 'card-2', type: 'card', name: 'Card', layoutProps: { display: 'flex', direction: 'column', padding: 12 }, children: [{ id: 'card-2-text', type: 'text', name: 'CardText', layoutProps: { display: 'block' }, textContent: 'Two' }] },
      { id: 'card-3', type: 'card', name: 'Card', layoutProps: { display: 'flex', direction: 'column', padding: 12 }, children: [{ id: 'card-3-text', type: 'text', name: 'CardText', layoutProps: { display: 'block' }, textContent: 'Three' }] },
    ],
  },
};

function deepNestingLevel(depth: number): LayoutASTDocument['root'] {
  if (depth === 0) {
    return { id: 'leaf', type: 'text', name: 'Leaf', layoutProps: { display: 'block' }, textContent: 'Deep leaf' };
  }
  return {
    id: `level-${depth}`,
    type: 'container',
    name: `Level${depth}`,
    layoutProps: { display: 'flex', direction: depth % 2 === 0 ? 'row' : 'column', padding: 4 },
    children: [deepNestingLevel(depth - 1)],
  };
}

const deepNesting: LayoutASTDocument = {
  version: '1.0.0',
  metadata: baseMetadata('Deep Nesting'),
  tokens: [],
  components: [],
  root: deepNestingLevel(5),
};

const freehandOverlay: LayoutASTDocument = {
  version: '1.0.0',
  metadata: baseMetadata('Freehand Overlay'),
  tokens: [],
  components: [],
  root: {
    id: 'root',
    type: 'container',
    name: 'AnnotatedBoard',
    layoutProps: { display: 'flex', direction: 'column', width: 'full', height: 'full' },
    children: [
      {
        id: 'card',
        type: 'card',
        name: 'AnnotatedCard',
        layoutProps: { display: 'flex', direction: 'column', width: 200, height: 120, padding: 12 },
        children: [{ id: 'card-text', type: 'text', name: 'CardText', layoutProps: { display: 'block' }, textContent: 'Review this' }],
      },
      {
        id: 'ink',
        type: 'freehand',
        name: 'Ink',
        layoutProps: { display: 'block' },
        isOverlay: true,
        position: { x: 40, y: 10, width: 80, height: 30 },
        strokeData: [
          { points: [0, 0, 40, 20, 80, 0], color: '#f97316', strokeWidth: 3, tool: 'pen' },
          { points: [0, 25, 80, 25], color: '#facc15', strokeWidth: 10, opacity: 0.4, tool: 'highlighter' },
        ],
      },
    ],
  },
};

const mixedLeafTypes: LayoutASTDocument = {
  version: '1.0.0',
  metadata: baseMetadata('Mixed Leaf Types'),
  tokens: [],
  components: [],
  root: {
    id: 'root',
    type: 'flex',
    name: 'ProfileForm',
    layoutProps: { display: 'flex', direction: 'row', gap: 12, alignment: 'start', crossAlignment: 'center', padding: 16 },
    children: [
      { id: 'avatar', type: 'image', name: 'Avatar', layoutProps: { display: 'block', width: 48, height: 48 }, styleProps: { alt: 'User avatar', src: '/avatar.png' } },
      { id: 'name-input', type: 'input', name: 'NameInput', layoutProps: { display: 'block', width: 200 }, styleProps: { placeholder: 'Full name' } },
      { id: 'helper-text', type: 'text', name: 'HelperText', layoutProps: { display: 'block' }, textContent: 'This is shown on your profile.' },
      { id: 'submit-btn', type: 'button', name: 'SubmitButton', layoutProps: { display: 'block' }, textContent: 'Update' },
    ],
  },
};
// Step 13.6: exercises responsive overrides on a plain node AND the two-level
// (ComponentDefinition.root vs. component-instance) precedence rule — instance
// wins over definition for a key both specify at the same breakpoint.
const responsiveComponentInstances: LayoutASTDocument = {
  version: '1.0.0',
  metadata: baseMetadata('Responsive Component Instances'),
  tokens: [],
  components: [
    {
      id: 'badge-def',
      name: 'Badge',
      exposedProps: [{ key: 'label', type: 'text', defaultValue: 'New' }],
      root: {
        id: 'badge-root',
        type: 'card',
        name: 'BadgeRoot',
        layoutProps: { display: 'flex', direction: 'row', gap: 4, padding: 8, crossAlignment: 'center' },
        // Definition declares its own sm behavior: stack + tighten padding.
        responsive: { sm: { direction: 'column', padding: 4 } },
        children: [
          { id: 'badge-label', type: 'text', name: 'BadgeLabel', layoutProps: { display: 'block' }, textContent: '{{label}}' },
        ],
      },
    },
  ],
  root: {
    id: 'root',
    type: 'container',
    name: 'ResponsiveShowcase',
    layoutProps: { display: 'flex', direction: 'column', gap: 24, width: 'full' },
    children: [
      // Instance A: no responsive of its own — at sm, the definition's own
      // override (direction: column, padding: 4) must be the effective result.
      {
        id: 'badge-instance-a',
        type: 'component-instance',
        name: 'BadgeInstanceA',
        layoutProps: { display: 'block' },
        instanceOf: 'badge-def',
        propOverrides: { label: 'Definition wins at sm' },
      },
      // Instance B: overrides "padding" at sm too — same key the definition's
      // root also overrides at sm. Instance value (20) must win over the
      // definition's value (4); "direction: column" (a key the instance does
      // NOT touch) must still come through from the definition.
      {
        id: 'badge-instance-b',
        type: 'component-instance',
        name: 'BadgeInstanceB',
        layoutProps: { display: 'block', padding: 12 },
        responsive: { sm: { padding: 20 } },
        instanceOf: 'badge-def',
        propOverrides: { label: 'Instance wins at sm' },
      },
      // Plain (non-component) node with its own multi-breakpoint overrides —
      // exercises the ordinary effectiveLayoutProps path outside any instance.
      {
        id: 'responsive-panel',
        type: 'container',
        name: 'ResponsivePanel',
        layoutProps: { display: 'flex', direction: 'column', gap: 8, padding: 16, width: 'full' },
        responsive: {
          md: { direction: 'row', gap: 16 },
          lg: { padding: 32 },
        },
        children: [
          { id: 'panel-text', type: 'text', name: 'PanelText', layoutProps: { display: 'block' }, textContent: 'Resize me' },
        ],
      },
    ],
  },
};


export const COMPILER_FIXTURES: CompilerFixture[] = [
  { name: 'simple-flex-row', document: simpleFlexRow },
  { name: 'nested-containers', document: nestedContainers },
  { name: 'grid-with-tokens', document: gridWithTokens },
  { name: 'deep-nesting', document: deepNesting },
  { name: 'freehand-overlay', document: freehandOverlay },
  { name: 'mixed-leaf-types', document: mixedLeafTypes },
  { name: 'responsive-component-instances', document: responsiveComponentInstances },
];
