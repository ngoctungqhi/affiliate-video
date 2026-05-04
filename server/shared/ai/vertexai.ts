import { GoogleGenAI } from "@google/genai";

export function initVertexAI(): { ai: GoogleGenAI; project: string; location: string } {
  const project = process.env.GOOGLE_CLOUD_PROJECT || '';
  const location = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';

  const options: any = { vertexai: true, project, location };

  if (process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
    options.googleAuthOptions = {
      credentials: {
        client_email: process.env.GOOGLE_CLIENT_EMAIL,
        private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }
    };
  }

  const ai = new GoogleGenAI(options);
  return { ai, project, location };
}
