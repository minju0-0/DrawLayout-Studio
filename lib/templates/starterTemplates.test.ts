import { describe, it, expect } from 'vitest';
import { parseLayoutASTDocumentOrThrow } from '@/lib/validations/ast';
import { STARTER_TEMPLATES } from './starterTemplates';

describe('Starter templates', () => {
  it.each(STARTER_TEMPLATES)('validates $id against the document schema', ({ createDocument }) => {
    const document = createDocument();
    expect(parseLayoutASTDocumentOrThrow(document)).toEqual(document);
  });
});
