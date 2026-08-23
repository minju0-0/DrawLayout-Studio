import { STARTER_TEMPLATES } from './lib/templates/starterTemplates';
import { parseLayoutASTDocumentOrThrow } from './lib/validations/ast';

for (const tmpl of STARTER_TEMPLATES) {
  try {
    const doc = tmpl.createDocument();
    parseLayoutASTDocumentOrThrow(doc);
    console.log(`Template ${tmpl.id} is VALID.`);
  } catch (err) {
    console.error(`Template ${tmpl.id} is INVALID:`, err);
  }
}
