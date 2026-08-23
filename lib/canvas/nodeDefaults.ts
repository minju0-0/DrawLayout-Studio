// lib/canvas/nodeDefaults.ts
//
// Default dimensions and authoring configurations for all AST nodes.
// Ensures newly created components always spawn with sensible, usable sizes
// and real component configurations rather than empty placeholders.

import type { ASTNodeType, LayoutASTNode, LayoutProps } from '@/types/ast';

export interface DefaultDimensions {
  width: number;
  height: number;
}

export const NODE_DEFAULT_DIMENSIONS: Record<string, DefaultDimensions> = {
  button: { width: 120, height: 40 },
  text: { width: 150, height: 30 },
  input: { width: 240, height: 40 },
  image: { width: 200, height: 150 },
  card: { width: 300, height: 180 },
  container: { width: 400, height: 250 },
  flex: { width: 400, height: 200 },
  grid: { width: 400, height: 250 },
  frame: { width: 1440, height: 900 },
  freehand: { width: 100, height: 100 },
  'component-instance': { width: 200, height: 120 },
};

export function getDefaultDimensions(type: string): DefaultDimensions {
  return NODE_DEFAULT_DIMENSIONS[type] ?? { width: 160, height: 60 };
}

export function createDefaultNode(
  type: ASTNodeType,
  pos?: { x: number; y: number; width?: number; height?: number },
  nameOverride?: string
): LayoutASTNode {
  const defaults = getDefaultDimensions(type);
  const width = pos?.width && pos.width >= 10 ? pos.width : defaults.width;
  const height = pos?.height && pos.height >= 10 ? pos.height : defaults.height;
  const x = pos?.x ?? 80;
  const y = pos?.y ?? 80;

  const baseLayout: LayoutProps = {
    display: type === 'grid' ? 'grid' : type === 'flex' ? 'flex' : type === 'card' ? 'flex' : 'block',
    width,
    height,
  };

  if (type === 'flex' || type === 'card') {
    baseLayout.direction = (nameOverride?.includes('Row') || type === 'flex') ? 'row' : 'column';
    baseLayout.gap = 12;
    baseLayout.padding = type === 'card' ? 16 : 8;
  }

  if (type === 'grid') {
    baseLayout.gridCols = 2;
    baseLayout.gap = 12;
    baseLayout.padding = 12;
  }

  const node: LayoutASTNode = {
    id: crypto.randomUUID(),
    type,
    name: nameOverride || (type.charAt(0).toUpperCase() + type.slice(1)),
    x,
    y,
    width,
    height,
    layoutProps: baseLayout,
    children: ['container', 'flex', 'grid', 'card', 'frame'].includes(type) ? [] : undefined,
  };

  if (type === 'button') {
    node.textContent = 'Button';
    node.styleProps = {
      backgroundColor: '#388BFD',
      borderRadius: 4,
      color: '#ffffff',
      fontWeight: '600',
      actionType: 'none',
      actionUrl: '',
      actionMessage: '',
    };
  } else if (type === 'text') {
    node.textContent = 'Enter text here';
    node.styleProps = {
      fontSize: 14,
      fontWeight: '400',
      color: '#0B0F14',
      textAlign: 'left',
    };
  } else if (type === 'input') {
    node.textContent = '';
    node.styleProps = {
      backgroundColor: '#ffffff',
      borderColor: '#D1D8E0',
      borderRadius: 4,
      placeholder: 'Type something...',
      inputType: 'text',
      required: false,
      disabled: false,
    };
  } else if (type === 'image') {
    node.styleProps = {
      src: '',
      alt: 'Image',
      objectFit: 'cover',
      borderRadius: 8,
      backgroundColor: '#f1f5f9',
    };
  } else if (type === 'card') {
    node.styleProps = {
      backgroundColor: '#ffffff',
      borderColor: '#e2e8f0',
      borderRadius: 12,
      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
    };
  } else if (type === 'frame') {
    node.autoLayout = false;
    node.clipContent = true;
    node.styleProps = {
      backgroundColor: '#ffffff',
      borderColor: '#cbd5e1',
      borderRadius: 0,
    };
  }

  return node;
}
