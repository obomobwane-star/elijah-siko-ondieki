import { handlePresignUpload } from '../_lib/handlers.js';
export default function handler(req, res) {
  return handlePresignUpload(req, res);
}
