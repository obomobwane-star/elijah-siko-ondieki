import { handleSignedReadUrl } from '../_lib/handlers.js';
export default function handler(req, res) {
  return handleSignedReadUrl(req, res);
}
