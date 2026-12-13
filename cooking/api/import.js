// Vercel serverless function: GET /api/import?url=...
import { importRecipe } from '../importer.js';

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x').searchParams.get('url') || '';
  const [status, body] = await importRecipe(url);
  res.setHeader('content-type', 'application/json');
  res.statusCode = status;
  res.end(JSON.stringify(body));
}
